// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../../core/common/common.js';
import * as Host from '../../../../core/host/host.js';
import * as Platform from '../../../../core/platform/platform.js';
import * as SDK from '../../../../core/sdk/sdk.js';
import * as Protocol from '../../../../generated/protocol.js';
import * as Bindings from '../../../../models/bindings/bindings.js';
import * as Breakpoints from '../../../../models/breakpoints/breakpoints.js';
import * as Workspace from '../../../../models/workspace/workspace.js';
import {findMenuItemWithLabel} from '../../../../testing/ContextMenuHelpers.js';
import {renderElementIntoDOM} from '../../../../testing/DOMHelpers.js';
import {createTarget} from '../../../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../../../testing/MockCDPConnection.js';
import {dispatchEvent} from '../../../../testing/MockConnection.js';
import {MockDebuggerBackend} from '../../../../testing/MockScopeChain.js';
import {
  createResource,
  FRAME_URL,
  getMainFrame,
  LOADER_ID,
  MAIN_FRAME_ID,
} from '../../../../testing/ResourceHelpers.js';
import {
  addChildFrame,
  getInitializedResourceTreeModel,
  navigate,
} from '../../../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../../../testing/RuntimeHelpers.js';
import {stubFrame} from '../../../../testing/StackTraceHelpers.js';
import {beforeEachWithTeardown} from '../../../../testing/TestTeardown.js';
import {TestUniverse} from '../../../../testing/TestUniverse.js';
import {render} from '../../../lit/lit.js';
import * as UI from '../../legacy.js';

import * as Components from './utils.js';

const {urlString} = Platform.DevToolsPath;
const scriptId1 = '1' as Protocol.Runtime.ScriptId;
const scriptId2 = '2' as Protocol.Runtime.ScriptId;
const executionContextId = 1234 as Protocol.Runtime.ExecutionContextId;

/**
 * Has the target of `frame` report a request for `url` that the document identified by `loaderId` in `frame` made,
 * and returns it.
 */
function createRequestOfFrame(frame: SDK.ResourceTreeModel.ResourceTreeFrame, url: Platform.DevToolsPath.UrlString,
                              loaderId: Protocol.Network.LoaderId = LOADER_ID): SDK.NetworkRequest.NetworkRequest {
  const target = frame.resourceTreeModel().target();
  const requestId = `REQUEST_ID_${loaderId}` as Protocol.Network.RequestId;
  dispatchEvent(target, 'Network.requestWillBeSent', {
    requestId,
    loaderId,
    documentURL: frame.url,
    request: {
      url,
      method: 'GET',
      headers: {},
      initialPriority: Protocol.Network.ResourcePriority.Medium,
      referrerPolicy: Protocol.Network.RequestReferrerPolicy.NoReferrer,
    },
    timestamp: 1,
    wallTime: 1,
    initiator: {type: Protocol.Network.InitiatorType.Other},
    redirectHasExtraInfo: false,
    frameId: frame.id,
  });
  const request = target.model(SDK.NetworkManager.NetworkManager)?.requestForId(requestId);
  assert.exists(request);
  return request;
}

const simpleScriptContent = `
function foo(x) {
  const y = x + 3;
  return y;
}
`;

describe('Linkifier', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  function setUpEnvironment() {
    const backend = new MockDebuggerBackend();
    const target = backend.createTarget();
    const linkifier = new Components.Linkifier.Linkifier(100, false);
    linkifier.targetAdded(target);
    sinon.stub(Workspace.IgnoreListManager.IgnoreListManager, 'instance').returns(backend.universe.ignoreListManager);
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(backend.universe.debuggerWorkspaceBinding);
    sinon.stub(Breakpoints.BreakpointManager.BreakpointManager, 'instance').returns(backend.universe.breakpointManager);
    return {target, linkifier, backend};
  }

  describe('Linkifier.linkifyURL', () => {
    it('prefers text over the URL if it is present', async () => {
      const url = urlString`http://www.example.com`;
      const link = Components.Linkifier.Linkifier.linkifyURL(url, {
        text: 'foo',
        showColumnNumber: false,
      });
      assert.strictEqual(link.innerText, 'foo');
    });

    it('falls back to the URL if given an empty text value', async () => {
      const url = urlString`http://www.example.com`;
      const link = Components.Linkifier.Linkifier.linkifyURL(url, {
        text: '',
        showColumnNumber: false,
      });
      assert.strictEqual(link.innerText, 'www.example.com');
    });

    it('falls back to unknown if the URL and text are empty', async () => {
      const url = urlString``;
      const link = Components.Linkifier.Linkifier.linkifyURL(url, {
        text: '',
        showColumnNumber: false,
      });
      assert.strictEqual(link.innerText, '(unknown)');
    });

    it('omits line number and renders column number as hex if omitLineAndRenderColumnAsHex is true', async () => {
      const url = urlString`http://www.example.com/script.js`;
      const link = Components.Linkifier.Linkifier.linkifyURL(url, {
        lineNumber: 10,
        columnNumber: 33,
        omitLineAndRenderColumnAsHex: true,
      });
      assert.strictEqual(link.innerText, 'www.example.com/script.js:0x21');
    });

    it('throws an error if omitLineAndRenderColumnAsHex is true and showColumnNumber is explicitly false', async () => {
      const url = urlString`http://www.example.com/script.js`;
      assert.throws(() => {
        Components.Linkifier.Linkifier.linkifyURL(url, {
          lineNumber: 10,
          columnNumber: 33,
          omitLineAndRenderColumnAsHex: true,
          showColumnNumber: false,
        });
      }, 'omitLineAndRenderColumnAsHex requires showColumnNumber to not be explicitly false');
    });

    it('renders privileged URLs as plain span by default', async () => {
      const url = urlString`chrome://settings`;
      const link = Components.Linkifier.Linkifier.linkifyURL(url);
      assert.strictEqual(link.tagName, 'SPAN');
      assert.isFalse(link.classList.contains('devtools-link'));
    });

    it('renders privileged URLs as interactive links if allowPrivileged is true', async () => {
      const url = urlString`chrome://settings`;
      const link = Components.Linkifier.Linkifier.linkifyURL(url, {allowPrivileged: true});
      assert.isTrue(link.classList.contains('devtools-link'));
      const info = Components.Linkifier.Linkifier.linkInfo(link);
      assert.exists(info);
      const actions = Components.Linkifier.Linkifier.linkActions(info);
      assert.isTrue(actions.some(a => a.jslogContext === 'open-in-new-tab'));
    });

    it('omits open-in-new-tab and does not trigger clipboard copy on invokeFirstAction for privileged URLs without allowPrivileged',
       () => {
         const privilegedUrls = [
           urlString`chrome://settings`,
           urlString`chrome-error://chromewebdata/`,
           urlString`chrome-search://local-ntp/local-ntp.html`,
           urlString`chrome-untrusted://new-tab-page/foo`,
         ];
         for (const url of privilegedUrls) {
           const info = {url};
           const actions = Components.Linkifier.Linkifier.linkActions(info);
           assert.isFalse(actions.some(a => a.jslogContext === 'open-in-new-tab'), url);
           assert.isTrue(actions.some(a => a.jslogContext === 'copy-link-address'), url);
           assert.isFalse(Components.Linkifier.Linkifier.invokeFirstAction(info), url);
         }
       });

    it('renders file URLs as plain span by default', async () => {
      const url = urlString`file:///etc/passwd`;
      const link = Components.Linkifier.Linkifier.linkifyURL(url);
      assert.strictEqual(link.tagName, 'SPAN');
      assert.isFalse(link.classList.contains('devtools-link'));
    });

    it('renders non-web-safe URLs as plain span by default', () => {
      const privilegedUrls = [
        urlString`chrome-error://chromewebdata/`,
        urlString`chrome-extension://abcdefghijklmnop/options.html`,
        urlString`chrome-search://local-ntp/local-ntp.html`,
        urlString`chrome-untrusted://terminal/html/terminal.html`,
        urlString`isolated-app://abcdefghijklmnop/index.html`,
        urlString`blob:chrome-extension://abcdefghijklmnop/550e8400-e29b-41d4-a716-446655440000`,
      ];
      for (const url of privilegedUrls) {
        const link = Components.Linkifier.Linkifier.linkifyURL(url);
        assert.strictEqual(link.tagName, 'SPAN');
        assert.isFalse(link.classList.contains('devtools-link'));

        const allowedLink = Components.Linkifier.Linkifier.linkifyURL(url, {allowPrivileged: true});
        assert.isTrue(allowedLink.classList.contains('devtools-link'));
      }
    });
  });

  it('creates an empty placeholder anchor if the debugger is disabled and no url exists', () => {
    const {target, linkifier} = setUpEnvironment();

    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(debuggerModel);
    void debuggerModel.suspendModel();

    const lineNumber = 4;
    const url = Platform.DevToolsPath.EmptyUrlString;
    const anchor = linkifier.maybeLinkifyScriptLocation(target, scriptId1, url, lineNumber);
    assert.exists(anchor);
    assert.strictEqual(anchor.textContent, '');

    const info = Components.Linkifier.Linkifier.linkInfo(anchor);
    assert.exists(info);
    assert.isUndefined(info.uiLocation);
  });

  it('resolves url and updates link as soon as debugger is enabled', done => {
    const {target, linkifier} = setUpEnvironment();

    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(debuggerModel);
    void debuggerModel.suspendModel();

    const lineNumber = 4;
    // Explicitly set url to empty string and let it resolve through the live location.
    const url = Platform.DevToolsPath.EmptyUrlString;
    const anchor = linkifier.maybeLinkifyScriptLocation(target, scriptId1, url, lineNumber);
    assert.exists(anchor);
    assert.strictEqual(anchor.textContent, '');

    void debuggerModel.resumeModel();
    const scriptParsedEvent: Protocol.Debugger.ScriptParsedEvent = {
      scriptId: scriptId1,
      url: 'https://www.google.com/script.js',
      startLine: 0,
      startColumn: 0,
      endLine: 10,
      endColumn: 10,
      executionContextId,
      hash: '',
      buildId: '',
      sourceMapURL: undefined,
      hasSourceURL: false,
      length: 10,
    };
    dispatchEvent(target, 'Debugger.scriptParsed', scriptParsedEvent);

    const callback: MutationCallback = function(mutations: MutationRecord[]) {
      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          const info = Components.Linkifier.Linkifier.linkInfo(anchor);
          assert.exists(info);
          assert.exists(info.uiLocation);
          assert.strictEqual(anchor.textContent, `script.js:${lineNumber + 1}`);
          observer.disconnect();
          done();
        }
      }
    };
    const observer = new MutationObserver(callback);
    observer.observe(anchor, {childList: true});
  });

  it('always favors script ID over url', async () => {
    const {target, linkifier} = setUpEnvironment();
    const lineNumber = 4;
    const url = 'https://www.google.com/script.js';

    const scriptParsedEvent1: Protocol.Debugger.ScriptParsedEvent = {
      scriptId: scriptId1,
      url,
      startLine: 0,
      startColumn: 0,
      endLine: 10,
      endColumn: 10,
      executionContextId,
      hash: '',
      buildId: '',
      sourceMapURL: undefined,
      hasSourceURL: false,
      length: 10,
    };
    dispatchEvent(target, 'Debugger.scriptParsed', scriptParsedEvent1);

    // Ask for a link to a script that has not been registered yet, but has the same url.
    const anchor = linkifier.maybeLinkifyScriptLocation(target, scriptId2, urlString`${url}`, lineNumber);
    assert.exists(anchor);

    // This link should not pick up the first script with the same url, since there's no
    // warranty that the first script has anything to do with this one (other than having
    // the same url).
    const info = Components.Linkifier.Linkifier.linkInfo(anchor);
    assert.exists(info);
    assert.isUndefined(info.uiLocation);

    const scriptParsedEvent2: Protocol.Debugger.ScriptParsedEvent = {
      scriptId: scriptId2,
      url,
      startLine: 0,
      startColumn: 0,
      endLine: 10,
      endColumn: 10,
      executionContextId,
      hash: '',
      buildId: '',
      sourceMapURL: undefined,
      hasSourceURL: false,
      length: 10,
    };
    dispatchEvent(target, 'Debugger.scriptParsed', scriptParsedEvent2);

    await new Promise<void>(resolve => {
      const callback: MutationCallback = function(mutations: MutationRecord[]) {
        for (const mutation of mutations) {
          if (mutation.type === 'childList') {
            const info = Components.Linkifier.Linkifier.linkInfo(anchor);
            assert.exists(info);
            assert.exists(info.uiLocation);

            // Make sure that a uiSourceCode is linked to that anchor.
            assert.exists(info.uiLocation.uiSourceCode);
            observer.disconnect();
            resolve();
          }
        }
      };
      const observer = new MutationObserver(callback);
      observer.observe(anchor, {childList: true});
    });
  });

  it('optionally shows column numbers in the link text', done => {
    const {target, linkifier} = setUpEnvironment();

    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(debuggerModel);
    void debuggerModel.suspendModel();

    const lineNumber = 4;
    const options = {columnNumber: 8, showColumnNumber: true};
    // Explicitly set url to empty string and let it resolve through the live location.
    const url = Platform.DevToolsPath.EmptyUrlString;
    const anchor = linkifier.maybeLinkifyScriptLocation(target, scriptId1, url, lineNumber, options);
    assert.exists(anchor);
    assert.strictEqual(anchor.textContent, '');

    void debuggerModel.resumeModel();
    const scriptParsedEvent: Protocol.Debugger.ScriptParsedEvent = {
      scriptId: scriptId1,
      url: 'https://www.google.com/script.js',
      startLine: 0,
      startColumn: 0,
      endLine: 10,
      endColumn: 10,
      executionContextId,
      hash: '',
      buildId: '',
      sourceMapURL: undefined,
      hasSourceURL: false,
      length: 10,
    };
    dispatchEvent(target, 'Debugger.scriptParsed', scriptParsedEvent);

    const callback: MutationCallback = function(mutations: MutationRecord[]) {
      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          const info = Components.Linkifier.Linkifier.linkInfo(anchor);
          assert.exists(info);
          assert.exists(info.uiLocation);
          assert.strictEqual(anchor.textContent, `script.js:${lineNumber + 1}:${options.columnNumber + 1}`);
          observer.disconnect();
          done();
        }
      }
    };
    const observer = new MutationObserver(callback);
    observer.observe(anchor, {childList: true});
  });

  it('linkifyStackTraceTopFrame without a target returns an initiator link', () => {
    const lineNumber = 165;
    const {linkifier} = setUpEnvironment();

    const anchor = linkifier.linkifyStackTraceTopFrame(null, {
      callFrames: [{
        url: 'https://w.com/a.js',
        functionName: 'wow',
        scriptId: '1' as Protocol.Runtime.ScriptId,
        lineNumber,
        columnNumber: 15,
      }],
    });

    assert.exists(anchor);
    assert.strictEqual(anchor.textContent, `w.com/a.js:${lineNumber + 1}`);
  });

  describe('linkifyStackTraceFrame', () => {
    it('applies ignore-list-link class to fallback anchor if URL is ignore-listed and manager is provided', () => {
      const universe = new TestUniverse();
      const ignoreListManager = universe.ignoreListManager;
      const url = Platform.DevToolsPath.urlString`http://example.com/script.js`;
      ignoreListManager.ignoreListURL(url);

      const frame = stubFrame({
        url,
        line: 1,
        column: 1,
      });

      const anchor = Components.Linkifier.Linkifier.linkifyStackTraceFrame(frame, {ignoreListManager});

      assert.exists(anchor);
      assert.isTrue(anchor.classList.contains('ignore-list-link'));
    });
  });

  describe('linkifyUILocation', () => {
    it('creates a link from a UILocation', async () => {
      const {target, backend} = setUpEnvironment();
      const debuggerWorkspaceBinding = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
      const url = Platform.DevToolsPath.urlString`https://www.google.com/script.js`;
      const script = await backend.addScript(target, {content: simpleScriptContent, url}, null);
      const uiSourceCode = debuggerWorkspaceBinding.uiSourceCodeForScript(script);
      assert.exists(uiSourceCode);

      const uiLocation = new Workspace.UISourceCode.UILocation(uiSourceCode, 1, 2);
      const anchor = Components.Linkifier.Linkifier.linkifyUILocation(uiLocation);

      assert.exists(anchor);
      assert.include(anchor.textContent, 'script.js');
      assert.include(anchor.textContent, '2');
    });

    it('applies ignore-list-link class to fallback anchor if URL is ignore-listed and manager is provided',
       async () => {
         const {target, backend} = setUpEnvironment();
         const debuggerWorkspaceBinding = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
         const url = Platform.DevToolsPath.urlString`https://www.google.com/script.js`;
         const script = await backend.addScript(target, {content: simpleScriptContent, url}, null);
         const uiSourceCode = debuggerWorkspaceBinding.uiSourceCodeForScript(script);
         assert.exists(uiSourceCode);

         const ignoreListManager = Workspace.IgnoreListManager.IgnoreListManager.instance();
         ignoreListManager.ignoreListURL(url);

         const uiLocation = new Workspace.UISourceCode.UILocation(uiSourceCode, 1, 2);
         const anchor = Components.Linkifier.Linkifier.linkifyUILocation(uiLocation, {ignoreListManager});

         assert.exists(anchor);
         const info = Components.Linkifier.Linkifier.linkInfo(anchor);
         assert.exists(info);
         assert.exists(info.fallback);
         assert.isTrue(info.fallback.classList.contains('ignore-list-link'));
       });
  });

  describe('maybeLinkifyScriptLocation', () => {
    it('uses the BreakLocation as a revealable if the option is provided and a breakpoint is at the given location',
       async () => {
         const {target, linkifier, backend} = setUpEnvironment();
         const breakpointManager = backend.universe.breakpointManager;
         const debuggerWorkspaceBinding = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
         const lineNumber = 1;
         const columnNumber = 0;
         const url = urlString`https://www.google.com/script.js`;

         const script = await backend.addScript(target, {content: simpleScriptContent, url}, null);
         const uiSourceCode = debuggerWorkspaceBinding.uiSourceCodeForScript(script);
         assert.exists(uiSourceCode);

         const responder = backend.responderToBreakpointByUrlRequest(url, lineNumber);
         void responder({
           result: {
             breakpointId: 'BREAK_ID' as Protocol.Debugger.BreakpointId,
             locations: [
               {
                 scriptId: script.scriptId,
                 lineNumber,
                 columnNumber,
               },
             ],
           },
         });
         const breakpoint = await breakpointManager.setBreakpoint(
             uiSourceCode, lineNumber, columnNumber, 'x' as Breakpoints.BreakpointManager.UserCondition,
             /* enabled */ true, /* isLogpoint */ true, Breakpoints.BreakpointManager.BreakpointOrigin.USER_ACTION);
         assert.exists(breakpoint);

         // Create a link that matches exactly the breakpoint location.
         const anchor =
             linkifier.maybeLinkifyScriptLocation(target, script.scriptId, url, lineNumber, {revealBreakpoint: true});
         assert.exists(anchor);

         await debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();

         // Assert that the linkinfo has the `BreakLocation` as its revealable.
         // When clicking the link, `revealables` have predecence over e.g. the
         // UILocation or url.
         const linkInfo = Components.Linkifier.Linkifier.linkInfo(anchor);
         assert.exists(linkInfo);
         assert.propertyVal(linkInfo.revealable, 'breakpoint', breakpoint);
       });

    it('fires the LiveLocationUpdate event for each LiveLocation update', async () => {
      const {target, linkifier, backend} = setUpEnvironment();
      const eventCallback = sinon.stub();
      linkifier.addEventListener(Components.Linkifier.Events.LIVE_LOCATION_UPDATED, eventCallback);
      const debuggerWorkspaceBinding = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
      const lineNumber = 1;
      const url = urlString`https://www.google.com/script.js`;
      const sourceMapContent = JSON.stringify({
        version: 3,
        names: ['adder', 'param1', 'param2', 'result'],
        sources: ['/original-script.js'],
        sourcesContent:
            ['function adder(param1, param2) {\n  const result = param1 + param2;\n  return result;\n}\n\n'],
        mappings: 'AAAA,SAASA,MAAMC,EAAQC,GACrB,MAAMC,EAASF,EAASC,EACxB,OAAOC,CACT',
      });

      const script = await backend.addScript(target, {content: 'function adder(n,r){const t=n+r;return t}', url}, {
        url: 'https://www.google.com/script.js.map',
        content: sourceMapContent,
      });

      linkifier.maybeLinkifyScriptLocation(target, script.scriptId, url, lineNumber);

      await debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
      sinon.assert.calledOnce(eventCallback);

      // Detach the source map and check we get the update event.
      const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
      assert.exists(debuggerModel);
      await debuggerModel.sourceMapManager().waitForSourceMapsProcessedForTest();
      debuggerModel.sourceMapManager().detachSourceMap(script);

      await debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
      // We currently receive more than one event after detaching the source map.
      // This is also valid but might constitute unnecessary work.
      assert.isTrue(eventCallback.callCount >= 2);
    });
  });

  describe('linkActions', () => {
    const registrations: Components.Linkifier.LinkHandlerRegistration[] = [];

    afterEach(() => {
      for (const registration of registrations) {
        Components.Linkifier.Linkifier.unregisterLinkHandler(registration);
      }
      registrations.length = 0;
    });

    function registerHandler(registration: Components.Linkifier.LinkHandlerRegistration): void {
      Components.Linkifier.Linkifier.registerLinkHandler(registration);
      registrations.push(registration);
    }

    it('returns no actions when no link handlers are registered', () => {
      const url = urlString`foo-extension://node/1`;
      const actions = Components.Linkifier.Linkifier.linkActions({url});
      const openUsingActions = actions.filter(action => action.title.startsWith('Open using'));
      assert.isEmpty(openUsingActions);
    });

    it('returns an action for a registered scheme-specific link handler', async () => {
      const handler = sinon.spy();

      registerHandler({
        title: 'Handler for foo-extension',
        origin: urlString`foo-extension:abcdefghijklmnop`,
        scheme: urlString`foo-extension:`,
        handler,
        shouldHandleOpenResource: (url, schemes) =>
            Components.Linkifier.Linkifier.shouldHandleOpenResource(urlString`foo-extension:`, url, schemes),
      });

      const url = urlString`foo-extension://node/1`;
      const actions = Components.Linkifier.Linkifier.linkActions({url});
      const openUsingAction = actions.find(action => action.title === 'Open using Handler for foo-extension');
      assert.exists(openUsingAction);
      await openUsingAction?.handler();
      sinon.assert.called(handler);
    });

    it('returns the right action for multiple link handler', async () => {
      // Register a (global) handler for the global: origin.
      registerHandler({
        title: 'Global Handler',
        origin: urlString`global:abcdefghijklmnop`,
        scheme: undefined,
        handler: () => {},
        shouldHandleOpenResource: (url, schemes) =>
            Components.Linkifier.Linkifier.shouldHandleOpenResource(null, url, schemes),
      });

      // Register a scheme-specific handler for the foo-extension: origin.
      registerHandler({
        title: 'Handler for foo-extension',
        origin: urlString`foo-extension:abcdefghijklmnop`,
        scheme: urlString`foo-extension:`,
        handler: () => {},
        shouldHandleOpenResource: (url, schemes) =>
            Components.Linkifier.Linkifier.shouldHandleOpenResource(urlString`foo-extension:`, url, schemes),
      });

      {
        // Ensure that the foo-extension is the main handler for foo-extension links, and that the
        // global handler doesn't take precedent.
        const url = urlString`foo-extension://node/1`;
        const actions = Components.Linkifier.Linkifier.linkActions({url});
        assert.lengthOf(actions, 3);  // Two fallback actions are always added.

        const openUsingAction = actions.find(action => action.title === 'Open using Handler for foo-extension');
        assert.exists(openUsingAction);
      }

      {
        // Ensure that the Global handler handles its own links.
        const url = urlString`global://node/1`;
        const actions = Components.Linkifier.Linkifier.linkActions({url});
        assert.lengthOf(actions, 3);  // One for our handler + 'Open in New Tab' and 'Copy link'.

        const openUsingAction = actions.find(action => action.title === 'Open using Global Handler');
        assert.exists(openUsingAction);
      }

      {
        // Ensure that the Global handler handles all other links.
        const url = urlString`http://www.example.com`;
        const actions = Components.Linkifier.Linkifier.linkActions({url});
        assert.lengthOf(actions, 3);  // One for our handler + 'Open in New Tab' and 'Copy link'.

        const openUsingAction = actions.find(action => action.title === 'Open using Global Handler');
        assert.exists(openUsingAction);
      }
    });
  });

  describe('openInNewTabInitiatorId', () => {
    const {openInNewTabInitiatorId} = Components.Linkifier;
    const frameId = 'FRAME_ID' as Protocol.Page.FrameId;
    const workerId = 'WORKER_ID' as Protocol.Target.TargetID;
    const url = urlString`https://www.example.com/`;

    function createRequest(frameId: Protocol.Page.FrameId|null): SDK.NetworkRequest.NetworkRequest {
      return SDK.NetworkRequest.NetworkRequest.create('REQUEST_ID' as Protocol.Network.RequestId, url, url, frameId,
                                                      null, null);
    }

    /** Adds a resource of the document identified by `loaderId` to `frame`. */
    function createResourceOfFrame(frame: SDK.ResourceTreeModel.ResourceTreeFrame,
                                   loaderId: Protocol.Network.LoaderId): SDK.Resource.Resource {
      const resource = new SDK.Resource.Resource(frame.resourceTreeModel(), null, url, frame.url, frame.id, loaderId,
                                                 Common.ResourceType.resourceTypes.Image, 'image/png', null, null);
      frame.addResource(resource);
      return resource;
    }

    function createExecutionContext(target: SDK.Target.Target,
                                    frameId?: Protocol.Page.FrameId): SDK.RuntimeModel.ExecutionContext {
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      return new SDK.RuntimeModel.ExecutionContext(runtimeModel, executionContextId, 'UNIQUE_ID', 'name', url,
                                                   /* isDefault= */ true, frameId);
    }

    it('is the frame of a request made by a frame', () => {
      const {target} = setUpEnvironment();
      assert.strictEqual(openInNewTabInitiatorId(createRequestOfFrame(getMainFrame(target), url)), MAIN_FRAME_ID);
    });

    it('is undefined for a request of a frame that is unknown', () => {
      assert.isUndefined(openInNewTabInitiatorId(createRequest(frameId)));
    });

    it('is not the frame of a request once the frame has navigated away from the document that made it', () => {
      const {target} = setUpEnvironment();
      const frame = getMainFrame(target);
      const request = createRequestOfFrame(frame, url);
      assert.strictEqual(openInNewTabInitiatorId(request), MAIN_FRAME_ID);

      navigate(frame,
               {url: urlString`https://www.other.test/`, loaderId: 'OTHER_LOADER_ID' as Protocol.Network.LoaderId});
      assert.isUndefined(openInNewTabInitiatorId(request));
    });

    it('is not the frame of a resource once the frame has navigated away from the document it belongs to', () => {
      const {target} = setUpEnvironment();
      const frame = getMainFrame(target);
      const resource = createResourceOfFrame(frame, LOADER_ID);
      assert.strictEqual(openInNewTabInitiatorId(resource), MAIN_FRAME_ID);

      navigate(frame,
               {url: urlString`https://www.other.test/`, loaderId: 'OTHER_LOADER_ID' as Protocol.Network.LoaderId});
      assert.isUndefined(openInNewTabInitiatorId(resource));
    });

    it('is not the frame of a request or resource once the frame has navigated into a target of its own', async () => {
      const {target, backend} = setUpEnvironment();
      const frame = await addChildFrame(target, {});
      const request = createRequestOfFrame(frame, url);
      const resource = createResourceOfFrame(frame, LOADER_ID);
      assert.strictEqual(openInNewTabInitiatorId(request), frame.id);
      assert.strictEqual(openInNewTabInitiatorId(resource), frame.id);

      // The iframe navigates cross-site into a process of its own: the frame is attached to the new target and
      // detached from the old one as swapped out, keeping its id.
      const oopifTarget = backend.createTarget({parentTarget: target});
      const oopifFrame = (await getInitializedResourceTreeModel(oopifTarget)).frameAttached(frame.id, MAIN_FRAME_ID);
      assert.exists(oopifFrame);
      navigate(oopifFrame,
               {url: urlString`https://www.other.test/`, loaderId: 'OTHER_LOADER_ID' as Protocol.Network.LoaderId});
      dispatchEvent(target, 'Page.frameDetached',
                    {frameId: frame.id, reason: Protocol.Page.FrameDetachedEventReason.Swap});

      assert.isUndefined(openInNewTabInitiatorId(request));
      assert.isUndefined(openInNewTabInitiatorId(resource));
    });

    it('is not the frame of a request or resource once the frame has navigated out of its disposed target',
       async () => {
         const {target, backend} = setUpEnvironment();
         await getInitializedResourceTreeModel(target);
         const mainFrame = getMainFrame(target);
         const oopifTarget = backend.createTarget({parentTarget: target});
         const oopifFrame = await addChildFrame(oopifTarget, {});
         const oopifLoaderId = 'OOPIF_LOADER_ID' as Protocol.Network.LoaderId;
         navigate(oopifFrame, {url: urlString`https://www.other.test/`, loaderId: oopifLoaderId});
         const request = createRequestOfFrame(oopifFrame, url, oopifLoaderId);
         const resource = createResourceOfFrame(oopifFrame, oopifLoaderId);
         assert.strictEqual(openInNewTabInitiatorId(request), oopifFrame.id);
         assert.strictEqual(openInNewTabInitiatorId(resource), oopifFrame.id);

         // The iframe navigates back into the process of its parent: the frame is attached to the parent's target,
         // and its own target is detached, without its frame being detached or navigated.
         const frame = mainFrame.resourceTreeModel().frameAttached(oopifFrame.id, mainFrame.id);
         assert.exists(frame);
         navigate(frame, {url: FRAME_URL, loaderId: LOADER_ID});
         oopifTarget.dispose('target terminated');

         assert.isUndefined(openInNewTabInitiatorId(request));
         assert.isUndefined(openInNewTabInitiatorId(resource));
       });

    it('is undefined for a request without a frame that was not made by a worker', () => {
      assert.isUndefined(openInNewTabInitiatorId(createRequest(null)));
    });

    it('is the frame of an execution context of a frame', () => {
      const {target} = setUpEnvironment();
      assert.strictEqual(openInNewTabInitiatorId(createExecutionContext(target, frameId)), frameId);
    });

    it('is undefined for an execution context of a disposed target', () => {
      const {target} = setUpEnvironment();
      const executionContext = createExecutionContext(target, frameId);
      // E.g. the iframe navigated into another process: its target is detached without its contexts being destroyed.
      target.dispose('target terminated');
      assert.isUndefined(openInNewTabInitiatorId(executionContext));
    });

    it('is the worker for an execution context of a worker', () => {
      const {backend} = setUpEnvironment();
      const worker = backend.createTarget({type: SDK.Target.Type.Worker, id: workerId});
      assert.strictEqual(openInNewTabInitiatorId(createExecutionContext(worker)), workerId);
    });

    it('is undefined for an execution context without a frame in a frame target', () => {
      // A frame target's id stands for its main frame, which is not necessarily where the context lives.
      const {target} = setUpEnvironment();
      assert.isUndefined(openInNewTabInitiatorId(createExecutionContext(target)));
    });

    it('is the frame that loaded a source', () => {
      const {target, backend} = setUpEnvironment();
      const documentUrl = urlString`https://www.example.com/page.html`;
      createResource(getMainFrame(target), documentUrl, 'text/html', '<p>');
      const uiSourceCode = backend.universe.workspace.uiSourceCodeForURL(documentUrl);
      assert.exists(uiSourceCode);
      assert.strictEqual(openInNewTabInitiatorId(uiSourceCode), MAIN_FRAME_ID);
    });

    it('is used when opening a link in a new tab', async () => {
      setUpEnvironment();
      const stub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'openInNewTab');
      const link = Components.Linkifier.Linkifier.linkifyURL(url, {initiatorId: frameId});
      const info = Components.Linkifier.Linkifier.linkInfo(link);
      assert.exists(info);
      const action =
          Components.Linkifier.Linkifier.linkActions(info).find(action => action.jslogContext === 'open-in-new-tab');
      assert.exists(action);
      await action.handler();
      sinon.assert.calledOnceWithExactly(stub, url, frameId);
    });

    it('is derived from the request that a link reveals', async () => {
      const {target} = setUpEnvironment();
      const stub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'openInNewTab');
      const request = createRequestOfFrame(getMainFrame(target), url);
      const link = Components.Linkifier.Linkifier.linkifyRevealable(request, url, url);
      const info = Components.Linkifier.Linkifier.linkInfo(link);
      assert.exists(info);
      const action =
          Components.Linkifier.Linkifier.linkActions(info).find(action => action.jslogContext === 'open-in-new-tab');
      assert.exists(action);
      await action.handler();
      sinon.assert.calledOnceWithExactly(stub, url, MAIN_FRAME_ID);
    });

    it('is derived from the request that a rendered link reveals', async () => {
      const {target} = setUpEnvironment();
      const stub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'openInNewTab');
      const request = createRequestOfFrame(getMainFrame(target), url);
      const container = document.createElement('div');
      render(Components.Linkifier.Linkifier.renderRevealable(request, url, url), container);
      const link = container.querySelector<HTMLElement>('.devtools-link');
      assert.exists(link);
      const info = Components.Linkifier.Linkifier.linkInfo(link);
      assert.exists(info);
      assert.strictEqual(info.revealable, request);
      const action =
          Components.Linkifier.Linkifier.linkActions(info).find(action => action.jslogContext === 'open-in-new-tab');
      assert.exists(action);
      await action.handler();
      sinon.assert.calledOnceWithExactly(stub, url, MAIN_FRAME_ID);
    });

    it('is not derived from a resource that merely has the same URL as a link', async () => {
      const {target, backend} = setUpEnvironment();
      const stub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'openInNewTab');
      const documentUrl = urlString`https://www.example.com/page.html`;
      createResource(getMainFrame(target), documentUrl, 'text/html', '<p>');
      assert.exists(backend.universe.workspace.uiSourceCodeForURL(documentUrl));
      const link = Components.Linkifier.Linkifier.linkifyURL(documentUrl);
      const info = Components.Linkifier.Linkifier.linkInfo(link);
      assert.exists(info);
      const action =
          Components.Linkifier.Linkifier.linkActions(info).find(action => action.jslogContext === 'open-in-new-tab');
      assert.exists(action);
      await action.handler();
      sinon.assert.calledOnceWithExactly(stub, documentUrl, undefined);
    });
  });
});

describe('ContentProviderContextMenuProvider', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  it('does not add \'Open in new tab\'-entry for privileged URLs', async () => {
    const provider = new Components.Linkifier.ContentProviderContextMenuProvider();

    const contextMenu = new UI.ContextMenu.ContextMenu({} as Event);
    const uiSourceCode = {
      contentURL: () => 'https://www.example.com/index.html',
    } as Workspace.UISourceCode.UISourceCode;
    provider.appendApplicableItems({} as Event, contextMenu, uiSourceCode);
    const openInNewTabItem = findMenuItemWithLabel(contextMenu.revealSection(), 'Open in new tab');
    assert.exists(openInNewTabItem);

    for (const url of ['file://usr/local/example/index.html',
                       'chrome-extension://nnkmpipfcdgmkgepigmhifcgbddoohgk/secret.html',
                       'chrome://settings',
    ]) {
      const menu = new UI.ContextMenu.ContextMenu({} as Event);
      const sourceCode = {
        contentURL: () => url,
      } as Workspace.UISourceCode.UISourceCode;
      provider.appendApplicableItems({} as Event, menu, sourceCode);
      assert.isUndefined(findMenuItemWithLabel(menu.revealSection(), 'Open in new tab'));
    }
  });

  it('attributes \'Open in new tab\' to the frame of the content provider', () => {
    const provider = new Components.Linkifier.ContentProviderContextMenuProvider();
    const event = new MouseEvent('contextmenu');
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    const url = urlString`https://www.example.com/data.json`;
    const request = createRequestOfFrame(getMainFrame(createTarget()), url);
    provider.appendApplicableItems(event, contextMenu, request);
    const openInNewTabItem = findMenuItemWithLabel(contextMenu.revealSection(), 'Open in new tab');
    assert.exists(openInNewTabItem);

    const stub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'openInNewTab');
    contextMenu.invokeHandler(openInNewTabItem.id());
    sinon.assert.calledOnceWithExactly(stub, url, MAIN_FRAME_ID);
  });
});

describe('isRegisteredLinkHandlerScheme', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  const registrations: Components.Linkifier.LinkHandlerRegistration[] = [];

  afterEach(() => {
    for (const registration of registrations) {
      Components.Linkifier.Linkifier.unregisterLinkHandler(registration);
    }
    registrations.length = 0;
  });

  function registerHandler(registration: Components.Linkifier.LinkHandlerRegistration): void {
    Components.Linkifier.Linkifier.registerLinkHandler(registration);
    registrations.push(registration);
  }

  it('returns false when no handlers are registered', () => {
    assert.isFalse(Components.Linkifier.Linkifier.isRegisteredLinkHandlerScheme('ext:'));
  });

  it('returns true for a registered scheme', () => {
    registerHandler({
      title: 'Ext A',
      origin: urlString`ext-a:origin`,
      scheme: 'ext-a:',
      handler: () => {},
      shouldHandleOpenResource: () => true,
    });

    assert.isTrue(Components.Linkifier.Linkifier.isRegisteredLinkHandlerScheme('ext-a:'));
    assert.isFalse(Components.Linkifier.Linkifier.isRegisteredLinkHandlerScheme('ext-b:'));
  });

  it('returns false for handlers registered without a scheme', () => {
    registerHandler({
      title: 'Global Handler',
      origin: urlString`global:origin`,
      handler: () => {},
      shouldHandleOpenResource: () => true,
    });

    assert.isFalse(Components.Linkifier.Linkifier.isRegisteredLinkHandlerScheme('global:'));
  });

  it('returns false after unregistration', () => {
    const registration: Components.Linkifier.LinkHandlerRegistration = {
      title: 'Ext',
      origin: urlString`ext:origin`,
      scheme: 'ext:',
      handler: () => {},
      shouldHandleOpenResource: () => true,
    };
    Components.Linkifier.Linkifier.registerLinkHandler(registration);
    Components.Linkifier.Linkifier.unregisterLinkHandler(registration);

    assert.isFalse(Components.Linkifier.Linkifier.isRegisteredLinkHandlerScheme('ext:'));
  });
});

describe('LinkHandlerSettingUI', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  let registrations: Components.Linkifier.LinkHandlerRegistration[] = [];

  afterEach(() => {
    for (const registration of registrations) {
      Components.Linkifier.Linkifier.unregisterLinkHandler(registration);
    }
    registrations = [];
  });

  function registerHandler(registration: Components.Linkifier.LinkHandlerRegistration): void {
    Components.Linkifier.Linkifier.registerLinkHandler(registration);
    registrations.push(registration);
  }

  it('displays the title of the registered link handlers', () => {
    const origin = urlString`chrome-extension://test-origin`;
    const title = 'Test Link Handler';
    const registration: Components.Linkifier.LinkHandlerRegistration = {
      title,
      origin,
      handler: () => {},
      shouldHandleOpenResource: () => true,
    };

    registerHandler(registration);

    const ui = Components.Linkifier.LinkHandlerSettingUI.instance({forceNew: true});
    const element = ui.settingElement();
    const select = element.querySelector('select') as HTMLSelectElement;
    assert.exists(select);

    const options = Array.from(select.options);
    const testOption = options.find(option => option.value === origin);
    assert.exists(testOption);
    assert.strictEqual(testOption.text, title);
  });
});

describe('Linkifier duplicate sourceURL eviction', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();
  setupRuntimeHooks();

  let connection: MockCDPConnection;
  let target: SDK.Target.Target;
  let linkifier: Components.Linkifier.Linkifier;
  let debuggerWorkspaceBinding: Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding;

  beforeEachWithTeardown(
      () => {
        connection = new MockCDPConnection();
        connection.setSuccessHandler('Debugger.enable',
                                     () => ({debuggerId: 'DEBUGGER_ID' as Protocol.Runtime.UniqueDebuggerId}));
        debuggerWorkspaceBinding = env.universe.debuggerWorkspaceBinding;
        linkifier = new Components.Linkifier.Linkifier(100, false);
        target = env.universe.createTarget({connection, url: FRAME_URL});
        navigate(getMainFrame(target));
      },
      () => {
        linkifier.dispose();
      });

  function readAnchorLocation(anchor: HTMLElement):
      {text: string|null, url: string|undefined, lineNumber: number|undefined, columnNumber: number|undefined} {
    const uiLocation = Components.Linkifier.Linkifier.uiLocation(anchor);
    return {
      text: anchor.textContent,
      url: uiLocation?.uiSourceCode.url(),
      lineNumber: uiLocation?.lineNumber,
      columnNumber: uiLocation?.columnNumber,
    };
  }

  function waitForLiveLocationUpdates(count: number): Promise<void> {
    return new Promise(resolve => {
      let remaining = count;
      const descriptor = linkifier.addEventListener(Components.Linkifier.Events.LIVE_LOCATION_UPDATED, () => {
        if (--remaining === 0) {
          Common.EventTarget.removeEventListeners([descriptor]);
          resolve();
        }
      });
    });
  }

  function dispatchSourceUrlScript(scriptId: Protocol.Runtime.ScriptId, url: string, hash: string): void {
    connection.dispatchEvent(
        'Debugger.scriptParsed',
        {
          scriptId,
          url,
          startLine: 0,
          startColumn: 0,
          endLine: 0,
          endColumn: 33,
          buildId: '',
          executionContextId,
          executionContextAuxData: {isDefault: true, type: 'default', frameId: MAIN_FRAME_ID},
          hash,
          hasSourceURL: true,
          isLiveEdit: false,
          sourceMapURL: '',
          isModule: false,
          length: 33,
          scriptLanguage: Protocol.Debugger.ScriptLanguage.JavaScript,
          embedderName: '',
        },
        target.sessionId,
    );
  }

  it('evicts an earlier script with the same //# sourceURL to a VM DefaultScriptMapping location', async () => {
    dispatchSourceUrlScript(scriptId1, 'a.js', '890f1099f7d3e79363f630c7a8dc0b9584835ba397cd4e0ff65ff5e75d47633b');
    const anchor1Initialized = waitForLiveLocationUpdates(1);
    const anchor1 = linkifier.linkifyStackTraceTopFrame(target, {
      callFrames: [{
        functionName: '',
        scriptId: scriptId1,
        url: 'a.js',
        lineNumber: 0,
        columnNumber: 8,
      }],
    });
    await anchor1Initialized;
    await debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();

    assert.deepEqual(readAnchorLocation(anchor1),
                     {text: 'a.js:1', url: 'https://example.com/a.js', lineNumber: 0, columnNumber: 8});

    const anchorsUpdated = waitForLiveLocationUpdates(2);
    dispatchSourceUrlScript(scriptId2, 'a.js', '7a144a90860e49722dbf38dae4576d6122c78b3120fab30370f577b4079dad2d');
    const anchor2 = linkifier.linkifyStackTraceTopFrame(target, {
      callFrames: [{
        functionName: '',
        scriptId: scriptId2,
        url: 'a.js',
        lineNumber: 0,
        columnNumber: 8,
      }],
    });
    await anchorsUpdated;
    await debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();

    assert.deepEqual(readAnchorLocation(anchor1),
                     {text: 'VM1 a.js:1', url: 'debugger:///VM1 a.js', lineNumber: 0, columnNumber: 8});
    assert.deepEqual(readAnchorLocation(anchor2),
                     {text: 'a.js:1', url: 'https://example.com/a.js', lineNumber: 0, columnNumber: 8});
  });

  it('does not evict an earlier script when a second script has a different //# sourceURL', async () => {
    dispatchSourceUrlScript(scriptId1, 'a.js', '890f1099f7d3e79363f630c7a8dc0b9584835ba397cd4e0ff65ff5e75d47633b');
    const anchor1Initialized = waitForLiveLocationUpdates(1);
    const anchor1 = linkifier.linkifyStackTraceTopFrame(target, {
      callFrames: [{
        functionName: '',
        scriptId: scriptId1,
        url: 'a.js',
        lineNumber: 0,
        columnNumber: 8,
      }],
    });
    await anchor1Initialized;
    await debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();

    dispatchSourceUrlScript(scriptId2, 'b.js', '7a144a90860e49722dbf38dae4576d6122c78b3120fab30370f577b4079dad2d');
    const anchor2Initialized = waitForLiveLocationUpdates(1);
    const anchor2 = linkifier.linkifyStackTraceTopFrame(target, {
      callFrames: [{
        functionName: '',
        scriptId: scriptId2,
        url: 'b.js',
        lineNumber: 0,
        columnNumber: 8,
      }],
    });
    await anchor2Initialized;
    await debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();

    assert.deepEqual(readAnchorLocation(anchor1),
                     {text: 'a.js:1', url: 'https://example.com/a.js', lineNumber: 0, columnNumber: 8});
    assert.deepEqual(readAnchorLocation(anchor2),
                     {text: 'b.js:1', url: 'https://example.com/b.js', lineNumber: 0, columnNumber: 8});
  });
});

describe('ScriptLocationLink', () => {
  setupGlobalTestUniverseHooks();

  it('recreates its linkifier and re-renders when shown again after detach', async () => {
    const view = sinon.spy();
    const element = document.createElement('div');
    const widget = new Components.Linkifier.ScriptLocationLink(element, view);

    renderElementIntoDOM(widget);
    widget.requestUpdate();
    await widget.updateComplete;
    const firstLinkifier = widget.linkifier;
    const disposeSpy = sinon.spy(firstLinkifier, 'dispose');
    sinon.assert.calledOnce(view);

    widget.detach();
    sinon.assert.calledOnce(disposeSpy);

    renderElementIntoDOM(widget);
    await widget.updateComplete;
    assert.notStrictEqual(widget.linkifier, firstLinkifier);
    sinon.assert.calledTwice(view);
    assert.strictEqual(view.secondCall.args[0].linkifier, widget.linkifier);
  });
});

describe('Linkifier unicode escaping and truncation', () => {
  setupLocaleHooks();

  it('escapes dangerous unicode characters while preserving safe formatting and raw url metadata', () => {
    const rawUrl = Platform.DevToolsPath.urlString`https://example.com/\u202Ebidi\u200Bpath`;
    const container = document.createElement('div');
    render(Components.Linkifier.Linkifier.renderLinkifiedUrl(rawUrl, {text: rawUrl}), container);

    const link = container.querySelector<HTMLElement>('.devtools-link');
    assert.exists(link);
    assert.strictEqual(link.textContent, 'https://example.com/\\u202Ebidi\u200Bpath');
    assert.strictEqual(Components.Linkifier.Linkifier.linkInfo(link)?.url, rawUrl);

    const untrimmedContainer = document.createElement('div');
    render(Components.Linkifier.Linkifier.renderLinkifiedUrl(rawUrl, {text: rawUrl, bypassURLTrimming: true}),
           untrimmedContainer);
    const untrimmedLink = untrimmedContainer.querySelector<HTMLElement>('.devtools-link');
    assert.exists(untrimmedLink);
    assert.strictEqual(untrimmedLink.textContent, 'https://example.com/\\u202Ebidi\u200Bpath');
  });

  it('does not split escaped unicode sequences when truncating long link text', () => {
    // With maxLength = 20, splitMiddle uses leftIndex = 10 and rightIndex = text.length - 9.
    // Placing \u202E at index 9 (left side) and index 21 (right side) of a 30-char string puts
    // both characters right on the truncation boundaries.
    const rawUrl = Platform.DevToolsPath.urlString`https://a\u202Ebbbbbbbbbbb\u202Ecccccccc`;
    assert.lengthOf(rawUrl, 30);
    const container = document.createElement('div');
    render(Components.Linkifier.Linkifier.renderLinkifiedUrl(rawUrl, {text: rawUrl, maxLength: 20}), container);

    const link = container.querySelector<HTMLElement>('.devtools-link');
    assert.exists(link);
    assert.strictEqual(link.textContent, 'https://a\\u202E…\\u202Ecccccccc');
    assert.notMatch(link.textContent ?? '', /\\u[0-9A-Fa-f]{0,3}…|…[0-9A-Fa-f]{1,3}(?![0-9A-Fa-f])/);
    assert.strictEqual(Components.Linkifier.Linkifier.linkInfo(link)?.url, rawUrl);
  });
});
