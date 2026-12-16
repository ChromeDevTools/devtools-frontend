// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockDebuggerBackend} from '../../testing/MockScopeChain.js';
import {
  getInitializedResourceTreeModel,
  getMainFrame,
  SECURITY_ORIGIN,
} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import * as Formatter from '../formatter/formatter.js';
import * as Workspace from '../workspace/workspace.js';

import * as Bindings from './bindings.js';

const {urlString} = Platform.DevToolsPath;

describe('ResourceScriptMapping', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  setupSettingsHooks();

  const url = urlString`http://localhost/example.js`;
  let target: SDK.Target.Target;
  let backend: MockDebuggerBackend;
  let resourceScriptMapping: Bindings.ResourceScriptMapping.ResourceScriptMapping;
  const contentWithSourceUrl = `console.log("Hi!");
  debugger;
  console.log("There!");
//# sourceURL=test.js`;
  const contentWithoutSourceUrl = `console.log("Hi!");
  debugger;
  console.log("There!");`;

  beforeEach(() => {
    backend = new MockDebuggerBackend();
    target = backend.createTarget();
    resourceScriptMapping = new Bindings.ResourceScriptMapping.ResourceScriptMapping(
        target.model(SDK.DebuggerModel.DebuggerModel)!, backend.universe.workspace,
        backend.universe.debuggerWorkspaceBinding);
  });

  describe('uiLocationRangeToRawLocationRanges', () => {
    it('maps UI location ranges on first line in scripts without sourceURL', async () => {
      const script =
          await backend.addScript(target, {content: contentWithoutSourceUrl, url, hasSourceURL: false}, null);
      const uiSourceCode = resourceScriptMapping.uiSourceCodeForScript(script);
      assert.exists(uiSourceCode);

      const rawLocationRanges = resourceScriptMapping.uiLocationRangeToRawLocationRanges(
          uiSourceCode, new TextUtils.TextRange.TextRange(0, 1, 0, 4));
      assert.exists(rawLocationRanges);
      assert.lengthOf(rawLocationRanges, 1);
      assert.strictEqual(rawLocationRanges[0].start.lineNumber, 0);
      assert.strictEqual(rawLocationRanges[0].start.columnNumber, 1);
      assert.strictEqual(rawLocationRanges[0].end.lineNumber, 0);
      assert.strictEqual(rawLocationRanges[0].end.columnNumber, 4);
    });

    it('maps UI location ranges in inline scripts without sourceURL', async () => {
      const script =
          await backend.addScript(target, {content: contentWithoutSourceUrl, url, hasSourceURL: false}, null);
      const uiSourceCode = resourceScriptMapping.uiSourceCodeForScript(script);
      assert.exists(uiSourceCode);

      const rawLocationRanges = resourceScriptMapping.uiLocationRangeToRawLocationRanges(
          uiSourceCode, new TextUtils.TextRange.TextRange(1, 2, 2, 4));
      assert.exists(rawLocationRanges);
      assert.lengthOf(rawLocationRanges, 1);
      assert.strictEqual(rawLocationRanges[0].start.lineNumber, 1);
      assert.strictEqual(rawLocationRanges[0].start.columnNumber, 2);
      assert.strictEqual(rawLocationRanges[0].end.lineNumber, 2);
      assert.strictEqual(rawLocationRanges[0].end.columnNumber, 4);
    });

    it('maps UI locations in inline scripts with sourceURL', async () => {
      getMainFrame(target);
      const script = await backend.addScript(
          target, {content: contentWithSourceUrl, url: `${SECURITY_ORIGIN}/example.js`, hasSourceURL: true}, null);
      const uiSourceCode = resourceScriptMapping.uiSourceCodeForScript(script);
      assert.exists(uiSourceCode);

      const rawLocationRanges = resourceScriptMapping.uiLocationRangeToRawLocationRanges(
          uiSourceCode, new TextUtils.TextRange.TextRange(4, 2, 4, 4));
      assert.exists(rawLocationRanges);
      assert.lengthOf(rawLocationRanges, 1);
      assert.strictEqual(rawLocationRanges[0].start.lineNumber, 4);
      assert.strictEqual(rawLocationRanges[0].start.columnNumber, 2);
      assert.strictEqual(rawLocationRanges[0].end.lineNumber, 4);
      assert.strictEqual(rawLocationRanges[0].end.columnNumber, 4);
    });
  });

  it('does not create a mapping UISourceCode for conditional breakpoint scripts', async () => {
    const content = 'x === 5\n\n//# sourceURL=debugger://breakpoint';
    const script = await backend.addScript(
        target, {content, url: SDK.DebuggerModel.COND_BREAKPOINT_SOURCE_URL, hasSourceURL: true}, null);
    assert.isTrue(script.isBreakpointCondition);

    const uiSourceCode = resourceScriptMapping.uiSourceCodeForScript(script);

    assert.isNull(uiSourceCode);
  });

  it('does not create a mapping UISourceCode for logpoint scripts', async () => {
    const content = 'console.log(x)\n\n//# sourceURL=debugger://logpoint';
    const script = await backend.addScript(
        target, {content, url: SDK.DebuggerModel.LOGPOINT_SOURCE_URL, hasSourceURL: true}, null);
    assert.isTrue(script.isBreakpointCondition);

    const uiSourceCode = resourceScriptMapping.uiSourceCodeForScript(script);

    assert.isNull(uiSourceCode);
  });

  describe('for scripts with a `//# sourceURL` annotation', () => {
    const content = contentWithSourceUrl;

    it('creates a UISourceCode for same-origin URLs', async () => {
      getMainFrame(target);

      const script = await backend.addScript(
          target, {content, url: `${SECURITY_ORIGIN}/from-source-url.js`, hasSourceURL: true}, null);

      const uiSourceCode = resourceScriptMapping.uiSourceCodeForScript(script);
      assert.exists(uiSourceCode);
      assert.isTrue(Bindings.NetworkProject.NetworkProject.isSourceURLSynthesized(uiSourceCode));
    });

    it('ignores annotations claiming a cross-origin URL', async () => {
      getMainFrame(target);

      const script = await backend.addScript(
          target, {content, url: 'https://not-example.com/from-source-url.js', hasSourceURL: true}, null);

      assert.isNull(resourceScriptMapping.uiSourceCodeForScript(script));
    });

    it('accepts annotations with schemes that cannot be network resources', async () => {
      getMainFrame(target);

      const script = await backend.addScript(
          target, {content, url: 'webpack-internal:///./src/index.js', hasSourceURL: true}, null);

      assert.exists(resourceScriptMapping.uiSourceCodeForScript(script));
    });

    it('does not evict the UISourceCode of a script that was fetched from the network', async () => {
      getMainFrame(target);
      const networkURL = `${SECURITY_ORIGIN}/example.js`;
      const networkScript = await backend.addScript(
          target, {content: contentWithoutSourceUrl, url: networkURL, hasSourceURL: false}, null);
      const networkUISourceCode = resourceScriptMapping.uiSourceCodeForScript(networkScript);
      assert.exists(networkUISourceCode);

      const spoofingScript = await backend.addScript(target, {content, url: networkURL, hasSourceURL: true}, null);

      assert.isNull(resourceScriptMapping.uiSourceCodeForScript(spoofingScript));
      assert.strictEqual(resourceScriptMapping.uiSourceCodeForScript(networkScript), networkUISourceCode);
      assert.isFalse(Bindings.NetworkProject.NetworkProject.isSourceURLSynthesized(networkUISourceCode));
    });

    it('evicts an earlier synthetic UISourceCode when the genuine network script arrives later', async () => {
      getMainFrame(target);
      const networkURL = urlString`${`${SECURITY_ORIGIN}/example.js`}`;
      const spoofingScript = await backend.addScript(target, {content, url: networkURL, hasSourceURL: true}, null);
      assert.exists(resourceScriptMapping.uiSourceCodeForScript(spoofingScript));

      const networkScript = await backend.addScript(
          target, {content: contentWithoutSourceUrl, url: networkURL, hasSourceURL: false}, null);

      const networkUISourceCode = resourceScriptMapping.uiSourceCodeForScript(networkScript);
      assert.exists(networkUISourceCode);
      assert.isNull(resourceScriptMapping.uiSourceCodeForScript(spoofingScript));
      assert.isFalse(Bindings.NetworkProject.NetworkProject.isSourceURLSynthesized(networkUISourceCode));
      assert.strictEqual(backend.universe.workspace.uiSourceCodeForURL(networkURL), networkUISourceCode);
    });

    it('falls back to the inspected origin when the frame is unknown', async () => {
      target.setInspectedURL(urlString`${`${SECURITY_ORIGIN}/index.html`}`);

      const sameOrigin = await backend.addScript(
          target, {content, url: `${SECURITY_ORIGIN}/from-source-url.js`, hasSourceURL: true}, null);
      const crossOrigin = await backend.addScript(
          target, {content, url: 'https://not-example.com/from-source-url.js', hasSourceURL: true}, null);

      assert.exists(resourceScriptMapping.uiSourceCodeForScript(sameOrigin));
      assert.isNull(resourceScriptMapping.uiSourceCodeForScript(crossOrigin));
    });

    it('ignores annotations when no origin can be established', async () => {
      // Neither a frame nor an inspected URL: we can't tell whether the annotation
      // spoofs another origin, so it must not be used.
      const script = await backend.addScript(
          target, {content, url: `${SECURITY_ORIGIN}/from-source-url.js`, hasSourceURL: true}, null);

      assert.isNull(resourceScriptMapping.uiSourceCodeForScript(script));
    });

    it('replaces the UISourceCode of an earlier script with the same annotation', async () => {
      getMainFrame(target);
      const sourceURL = `${SECURITY_ORIGIN}/from-source-url.js`;
      const oldScript = await backend.addScript(target, {content, url: sourceURL, hasSourceURL: true}, null);
      assert.exists(resourceScriptMapping.uiSourceCodeForScript(oldScript));

      const newScript = await backend.addScript(target, {content, url: sourceURL, hasSourceURL: true}, null);

      assert.exists(resourceScriptMapping.uiSourceCodeForScript(newScript));
      assert.isNull(resourceScriptMapping.uiSourceCodeForScript(oldScript));
    });

    it('re-resolves relative annotations when the inspected URL changes', async () => {
      target.setInspectedURL(urlString`${`${SECURITY_ORIGIN}/app/index.html`}`);
      const script = await backend.addScript(target, {content, url: 'mod/relative.js', hasSourceURL: true}, null);
      assert.strictEqual(resourceScriptMapping.uiSourceCodeForScript(script)?.url(),
                         `${SECURITY_ORIGIN}/app/mod/relative.js`);

      target.setInspectedURL(urlString`${`${SECURITY_ORIGIN}/other/index.html`}`);

      assert.strictEqual(resourceScriptMapping.uiSourceCodeForScript(script)?.url(),
                         `${SECURITY_ORIGIN}/other/mod/relative.js`);
    });

    it('keeps the UISourceCode when the resolved URL does not change', async () => {
      target.setInspectedURL(urlString`${`${SECURITY_ORIGIN}/app/index.html`}`);
      const absoluteScript =
          await backend.addScript(target, {content, url: `${SECURITY_ORIGIN}/absolute.js`, hasSourceURL: true}, null);
      const relativeScript = await backend.addScript(target, {content, url: 'relative.js', hasSourceURL: true}, null);
      const absoluteUISourceCode = resourceScriptMapping.uiSourceCodeForScript(absoluteScript);
      const relativeUISourceCode = resourceScriptMapping.uiSourceCodeForScript(relativeScript);
      assert.exists(absoluteUISourceCode);
      assert.exists(relativeUISourceCode);

      // E.g. `history.pushState()` within the same directory.
      target.setInspectedURL(urlString`${`${SECURITY_ORIGIN}/app/other.html`}`);

      assert.strictEqual(resourceScriptMapping.uiSourceCodeForScript(absoluteScript), absoluteUISourceCode);
      assert.strictEqual(resourceScriptMapping.uiSourceCodeForScript(relativeScript), relativeUISourceCode);
    });
  });

  describe('project securityOrigin', () => {
    it('assigns the script network origin to the project and isolates cross-origin sourceURL scripts', async () => {
      const frame = getMainFrame(target);
      const script = await backend.addScript(target, {
        content: contentWithSourceUrl,
        url: `${SECURITY_ORIGIN}/spoofed.js`,
        embedderName: 'https://attacker.com/lib.js',
        hasSourceURL: true,
      },
                                             null);

      const uiSourceCode = resourceScriptMapping.uiSourceCodeForScript(script);
      assert.exists(uiSourceCode);
      assert.strictEqual(uiSourceCode.project().id(), `js::${target.id()}:${frame.id}:https://attacker.com`);
      assert.strictEqual(uiSourceCode.project().securityOrigin()?.siteId(), 'https://attacker.com');
      assert.isTrue(uiSourceCode.securityOrigin().isOpaque());
      assert.isFalse(uiSourceCode.securityOrigin().isSameOriginWith(frame.securityOrigin()));
    });

    it('assigns an opaque security origin when a sourceURL script has no network provenance', async () => {
      const frame = getMainFrame(target);
      const script = await backend.addScript(target, {
        content: contentWithSourceUrl,
        url: `${SECURITY_ORIGIN}/spoofed.js`,
        embedderName: '',
        hasSourceURL: true,
      },
                                             null);

      const uiSourceCode = resourceScriptMapping.uiSourceCodeForScript(script);
      assert.exists(uiSourceCode);
      assert.strictEqual(uiSourceCode.project().id(), `js::${target.id()}:${frame.id}`);
      assert.isTrue(uiSourceCode.project().securityOrigin()?.isOpaque());
      assert.isTrue(uiSourceCode.securityOrigin().isOpaque());
      assert.isFalse(uiSourceCode.securityOrigin().isSameOriginWith(frame.securityOrigin()));
    });

    it('partitions network scripts from different origins into separate projects', async () => {
      getMainFrame(target);
      const firstPartyScript = await backend.addScript(
          target, {content: contentWithoutSourceUrl, url: `${SECURITY_ORIGIN}/app.js`, hasSourceURL: false}, null);
      const thirdPartyScript = await backend.addScript(
          target, {content: contentWithoutSourceUrl, url: 'https://cdn.example/lib.js', hasSourceURL: false}, null);

      const firstPartyUISourceCode = resourceScriptMapping.uiSourceCodeForScript(firstPartyScript);
      const thirdPartyUISourceCode = resourceScriptMapping.uiSourceCodeForScript(thirdPartyScript);
      assert.exists(firstPartyUISourceCode);
      assert.exists(thirdPartyUISourceCode);
      assert.notStrictEqual(firstPartyUISourceCode.project(), thirdPartyUISourceCode.project());
      assert.strictEqual(firstPartyUISourceCode.securityOrigin().siteId(), SECURITY_ORIGIN);
      assert.strictEqual(thirdPartyUISourceCode.securityOrigin().siteId(), 'https://cdn.example');
    });

    it('does not let a synthetic script evict a synthetic UISourceCode from another origin', async () => {
      getMainFrame(target);
      const sourceURL = urlString`${`${SECURITY_ORIGIN}/virtual.js`}`;
      const firstPartyInlineScript = await backend.addScript(target, {
        content: contentWithSourceUrl,
        url: sourceURL,
        embedderName: `${SECURITY_ORIGIN}/index.html`,
        hasSourceURL: true,
      },
                                                             null);
      const firstPartyUISourceCode = resourceScriptMapping.uiSourceCodeForScript(firstPartyInlineScript);
      assert.exists(firstPartyUISourceCode);

      const thirdPartyEvalScript = await backend.addScript(target, {
        content: contentWithSourceUrl,
        url: sourceURL,
        embedderName: '',
        hasSourceURL: true,
      },
                                                           null);

      assert.strictEqual(resourceScriptMapping.uiSourceCodeForScript(firstPartyInlineScript), firstPartyUISourceCode);
      assert.strictEqual(firstPartyUISourceCode.securityOrigin().siteId(), SECURITY_ORIGIN);
      assert.isTrue(resourceScriptMapping.uiSourceCodeForScript(thirdPartyEvalScript)?.securityOrigin().isOpaque());
    });
  });
});

describe('cross-mapping frame lifecycle', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  const INSPECTED_PAGE_URL = urlString`http://127.0.0.1:8000/devtools/resources/inspected-page.html`;
  const MAGIC_FRAME_URL = urlString`http://127.0.0.1:8000/devtools/bindings/resources/magic-frame.html`;
  const MAGIC_SCRIPT_URL = urlString`http://127.0.0.1:8000/devtools/bindings/resources/magic-script.js`;
  const MAGIC_STYLE_URL = urlString`http://127.0.0.1:8000/devtools/bindings/resources/magic-style.css`;
  const EMPTY_FRAME_URL = urlString`http://127.0.0.1:8000/devtools/bindings/resources/empty-frame.html`;
  const CONTENTSCRIPT_FRAME_URL = urlString`http://127.0.0.1:8000/devtools/bindings/resources/contentscript-frame.html`;
  const CONTENT_SCRIPT_URL = urlString`http://127.0.0.1:8000/devtools/resources/content-script-42.js`;
  const MAIN_FRAME_ID = 'main-frame' as Protocol.Page.FrameId;

  interface MagicFrameHandle {
    frameId: Protocol.Page.FrameId;
    frame: SDK.ResourceTreeModel.ResourceTreeFrame;
    contextId: Protocol.Runtime.ExecutionContextId;
    uniqueId: string;
    styleSheetId?: Protocol.DOM.StyleSheetId;
    script?: SDK.Script.Script;
  }

  interface ContentScriptFrameHandle {
    frameId: Protocol.Page.FrameId;
    frame: SDK.ResourceTreeModel.ResourceTreeFrame;
    defaultContextId: Protocol.Runtime.ExecutionContextId;
    defaultUniqueId: string;
    isolatedContextId: Protocol.Runtime.ExecutionContextId;
    isolatedUniqueId: string;
    inlineScript: SDK.Script.Script;
    contentScript: SDK.Script.Script;
  }

  interface AttachedMagicFrameHandle extends MagicFrameHandle {
    styleSheetId: Protocol.DOM.StyleSheetId;
    script: SDK.Script.Script;
  }

  interface MagicFrameTestContext {
    backend: MockDebuggerBackend;
    target: SDK.Target.Target;
    resourceTreeModel: SDK.ResourceTreeModel.ResourceTreeModel;
    dispose: () => void;
  }

  const contextState = new WeakMap<MagicFrameTestContext, {nextContextId: number, nextNavigationId: number}>();

  function getContextState(context: MagicFrameTestContext): {nextContextId: number, nextNavigationId: number} {
    let state = contextState.get(context);
    if (!state) {
      state = {nextContextId: 1, nextNavigationId: 0};
      contextState.set(context, state);
    }
    return state;
  }

  function createFramePayload(
      id: Protocol.Page.FrameId,
      parentId: Protocol.Page.FrameId|undefined,
      loaderId: Protocol.Network.LoaderId,
      url: Platform.DevToolsPath.UrlString,
      ): Protocol.Page.Frame {
    const {hostname, origin} = new URL(url);
    return {
      id,
      ...(parentId ? {parentId} : {}),
      loaderId,
      url,
      domainAndRegistry: hostname,
      securityOrigin: origin,
      mimeType: 'text/html',
      secureContextType: Protocol.Page.SecureContextType.SecureLocalhost,
      crossOriginIsolatedContextType: Protocol.Page.CrossOriginIsolatedContextType.NotIsolated,
      gatedAPIFeatures: [],
    };
  }

  function snapshotWorkspaceURLs(workspace: Workspace.Workspace.WorkspaceImpl): string[] {
    return workspace.uiSourceCodes()
        .map(uiSourceCode => uiSourceCode.url())
        .sort(Platform.StringUtilities.caseInsensetiveComparator);
  }

  async function createMagicFrameTestContext(): Promise<MagicFrameTestContext> {
    const backend = new MockDebuggerBackend();
    // Instantiate bindings before creating the target so all model observers attach in startup order.
    void backend.universe.cssWorkspaceBinding;
    void backend.universe.debuggerWorkspaceBinding;

    backend.cdpConnection.setSuccessHandler('Network.enable', () => ({}));
    backend.cdpConnection.setSuccessHandler('Network.setAttachDebugStack', () => ({}));
    backend.cdpConnection.setSuccessHandler('Page.enable', () => ({}));
    backend.cdpConnection.setSuccessHandler('DOM.enable', () => ({}));
    backend.cdpConnection.setSuccessHandler('CSS.enable', () => ({}));
    backend.cdpConnection.setSuccessHandler(
        'Page.getResourceTree',
        () => ({
          frameTree: {
            frame: createFramePayload(MAIN_FRAME_ID, undefined, 'main-loader' as Protocol.Network.LoaderId,
                                      INSPECTED_PAGE_URL),
            resources: [
              {
                url: INSPECTED_PAGE_URL,
                type: Protocol.Network.ResourceType.Document,
                mimeType: 'text/html',
                contentSize: 42,
              },
            ],
          },
        }),
    );

    const target =
        backend.createTarget({id: 'main' as Protocol.Target.TargetID, name: 'main', type: SDK.Target.Type.FRAME});
    backend.universe.targetManager.setScopeTarget(target);
    const resourceTreeModel = await getInitializedResourceTreeModel(target);
    const {origin} = new URL(INSPECTED_PAGE_URL);

    backend.cdpConnection.dispatchEvent(
        'Runtime.executionContextCreated',
        {
          context: {
            id: 1 as Protocol.Runtime.ExecutionContextId,
            origin,
            name: '',
            uniqueId: 'main-ctx',
            auxData: {isDefault: true, frameId: MAIN_FRAME_ID, type: 'default'},
          },
        },
        target.sessionId,
    );

    const context: MagicFrameTestContext = {
      backend,
      target,
      resourceTreeModel,
      dispose: () => {
        backend.universe.dispose();
        Formatter.FormatterWorkerPool.FormatterWorkerPool.removeInstance();
      },
    };
    contextState.set(context, {nextContextId: 1, nextNavigationId: 0});
    return context;
  }

  async function attachMagicFrame(context: MagicFrameTestContext, name: string): Promise<AttachedMagicFrameHandle> {
    const state = getContextState(context);
    const frameId = name as Protocol.Page.FrameId;
    const loaderId = `${name}-loader` as Protocol.Network.LoaderId;
    const contextId = ++state.nextContextId as Protocol.Runtime.ExecutionContextId;
    const uniqueId = `${name}-ctx`;
    const styleSheetId = `${name}-style` as Protocol.DOM.StyleSheetId;
    const {origin} = new URL(MAGIC_FRAME_URL);
    const {cdpConnection} = context.backend;
    const {sessionId} = context.target;

    cdpConnection.dispatchEvent('Page.frameAttached', {frameId, parentFrameId: MAIN_FRAME_ID}, sessionId);
    cdpConnection.dispatchEvent(
        'Page.frameNavigated',
        {
          frame: createFramePayload(frameId, MAIN_FRAME_ID, loaderId, MAGIC_FRAME_URL),
          type: Protocol.Page.NavigationType.Navigation,
        },
        sessionId,
    );
    cdpConnection.dispatchEvent(
        'Runtime.executionContextCreated',
        {
          context: {
            id: contextId,
            origin,
            name: '',
            uniqueId,
            auxData: {isDefault: true, frameId, type: 'default'},
          },
        },
        sessionId,
    );
    cdpConnection.dispatchEvent(
        'CSS.styleSheetAdded',
        {
          header: {
            styleSheetId,
            frameId,
            sourceURL: MAGIC_STYLE_URL,
            origin: Protocol.CSS.StyleSheetOrigin.Regular,
            title: '',
            disabled: false,
            isInline: false,
            isMutable: false,
            isConstructed: false,
            loadingFailed: false,
            startLine: 0,
            startColumn: 0,
            length: 0,
            endLine: 0,
            endColumn: 0,
          },
        },
        sessionId,
    );
    const script = await context.backend.addScript(
        context.target,
        {
          url: MAGIC_SCRIPT_URL,
          content: 'console.log(\'magic script loaded\');',
          executionContextId: contextId,
          hasSourceURL: false,
        },
        null,
    );
    const frame = context.resourceTreeModel.frameForId(frameId);
    assert.exists(frame);

    return {
      frameId,
      frame,
      contextId,
      uniqueId,
      styleSheetId,
      script,
    };
  }

  function detachMagicFrame(context: MagicFrameTestContext, handle: MagicFrameHandle): void {
    const {cdpConnection} = context.backend;
    const {sessionId} = context.target;

    if (handle.styleSheetId) {
      cdpConnection.dispatchEvent('CSS.styleSheetRemoved', {styleSheetId: handle.styleSheetId}, sessionId);
    }
    cdpConnection.dispatchEvent(
        'Page.frameDetached',
        {frameId: handle.frameId, reason: Protocol.Page.FrameDetachedEventReason.Remove},
        sessionId,
    );
    cdpConnection.dispatchEvent(
        'Runtime.executionContextDestroyed',
        {executionContextId: handle.contextId, executionContextUniqueId: handle.uniqueId},
        sessionId,
    );
  }

  async function attachContentScriptFrame(context: MagicFrameTestContext,
                                          name: string): Promise<ContentScriptFrameHandle> {
    const state = getContextState(context);
    const frameId = name as Protocol.Page.FrameId;
    const loaderId = `${name}-loader` as Protocol.Network.LoaderId;
    const defaultContextId = ++state.nextContextId as Protocol.Runtime.ExecutionContextId;
    const defaultUniqueId = `${name}-default-ctx`;
    const isolatedContextId = ++state.nextContextId as Protocol.Runtime.ExecutionContextId;
    const isolatedUniqueId = `${name}-isolated-ctx`;
    const {origin} = new URL(CONTENTSCRIPT_FRAME_URL);
    const {cdpConnection} = context.backend;
    const {sessionId} = context.target;

    cdpConnection.dispatchEvent('Page.frameAttached', {frameId, parentFrameId: MAIN_FRAME_ID}, sessionId);
    cdpConnection.dispatchEvent(
        'Page.frameNavigated',
        {
          frame: createFramePayload(frameId, MAIN_FRAME_ID, loaderId, CONTENTSCRIPT_FRAME_URL),
          type: Protocol.Page.NavigationType.Navigation,
        },
        sessionId,
    );
    cdpConnection.dispatchEvent(
        'Runtime.executionContextCreated',
        {
          context: {
            id: defaultContextId,
            origin,
            name: '',
            uniqueId: defaultUniqueId,
            auxData: {isDefault: true, frameId, type: 'default'},
          },
        },
        sessionId,
    );
    const inlineScript = await context.backend.addScript(
        context.target,
        {
          url: CONTENTSCRIPT_FRAME_URL,
          content: '\ntestRunner.evaluateScriptInIsolatedWorld(42, "42\\n//# sourceURL=content-script-42.js");\n',
          executionContextId: defaultContextId,
          startColumn: 8,
          hasSourceURL: false,
        },
        null,
    );
    cdpConnection.dispatchEvent(
        'Runtime.executionContextCreated',
        {
          context: {
            id: isolatedContextId,
            origin,
            name: '',
            uniqueId: isolatedUniqueId,
            auxData: {isDefault: false, frameId},
          },
        },
        sessionId,
    );
    const contentScript = await context.backend.addScript(
        context.target,
        {
          url: 'content-script-42.js',
          content: '42\n//# sourceURL=content-script-42.js',
          executionContextId: isolatedContextId,
          hasSourceURL: true,
          isContentScript: true,
        },
        null,
    );
    const frame = context.resourceTreeModel.frameForId(frameId);
    assert.exists(frame);

    return {
      frameId,
      frame,
      defaultContextId,
      defaultUniqueId,
      isolatedContextId,
      isolatedUniqueId,
      inlineScript,
      contentScript,
    };
  }

  function detachContentScriptFrame(context: MagicFrameTestContext, handle: ContentScriptFrameHandle): void {
    const {cdpConnection} = context.backend;
    const {sessionId} = context.target;

    cdpConnection.dispatchEvent(
        'Runtime.executionContextDestroyed',
        {executionContextId: handle.defaultContextId, executionContextUniqueId: handle.defaultUniqueId},
        sessionId,
    );
    cdpConnection.dispatchEvent(
        'Runtime.executionContextDestroyed',
        {executionContextId: handle.isolatedContextId, executionContextUniqueId: handle.isolatedUniqueId},
        sessionId,
    );
    cdpConnection.dispatchEvent(
        'Page.frameDetached',
        {frameId: handle.frameId, reason: Protocol.Page.FrameDetachedEventReason.Remove},
        sessionId,
    );
  }

  function navigateMagicFrame(
      context: MagicFrameTestContext,
      handle: MagicFrameHandle,
      url: Platform.DevToolsPath.UrlString = EMPTY_FRAME_URL,
      ): MagicFrameHandle {
    const state = getContextState(context);
    const navigationId = ++state.nextNavigationId;
    const loaderId = `${handle.frameId}-nav-${navigationId}` as Protocol.Network.LoaderId;
    const contextId = ++state.nextContextId as Protocol.Runtime.ExecutionContextId;
    const uniqueId = `${handle.frameId}-nav-ctx-${navigationId}`;
    const {origin} = new URL(url);
    const {cdpConnection} = context.backend;
    const {sessionId} = context.target;

    if (handle.styleSheetId) {
      cdpConnection.dispatchEvent('CSS.styleSheetRemoved', {styleSheetId: handle.styleSheetId}, sessionId);
    }
    cdpConnection.dispatchEvent(
        'Runtime.executionContextDestroyed',
        {executionContextId: handle.contextId, executionContextUniqueId: handle.uniqueId},
        sessionId,
    );
    cdpConnection.dispatchEvent(
        'Page.frameNavigated',
        {
          frame: createFramePayload(handle.frameId, MAIN_FRAME_ID, loaderId, url),
          type: Protocol.Page.NavigationType.Navigation,
        },
        sessionId,
    );
    cdpConnection.dispatchEvent(
        'Runtime.executionContextCreated',
        {
          context: {
            id: contextId,
            origin,
            name: '',
            uniqueId,
            auxData: {isDefault: true, frameId: handle.frameId, type: 'default'},
          },
        },
        sessionId,
    );

    return {
      ...handle,
      contextId,
      uniqueId,
      styleSheetId: undefined,
      script: undefined,
    };
  }

  let context: MagicFrameTestContext|null = null;

  afterEach(() => {
    context?.dispose();
    context = null;
  });

  it('adds and removes UISourceCodes as an iframe attaches and detaches', async () => {
    context = await createMagicFrameTestContext();
    const {workspace} = context.backend.universe;

    // Step 1: dumpInitialWorkspace
    assert.deepEqual(snapshotWorkspaceURLs(workspace), [INSPECTED_PAGE_URL]);

    // Step 2: attachFrame
    const child = await attachMagicFrame(context, 'child-frame');
    const childVmUrl = `debugger:///VM${child.script.scriptId} magic-script.js`;

    assert.deepEqual(
        snapshotWorkspaceURLs(workspace),
        [
          childVmUrl,
          MAGIC_FRAME_URL,
          MAGIC_SCRIPT_URL,
          MAGIC_STYLE_URL,
          INSPECTED_PAGE_URL,
        ].sort(Platform.StringUtilities.caseInsensetiveComparator),
    );

    // Step 3: detachFrame
    detachMagicFrame(context, child);

    assert.isNull(workspace.uiSourceCodeForURL(MAGIC_FRAME_URL));
    assert.isNull(workspace.uiSourceCodeForURL(MAGIC_SCRIPT_URL));
    assert.isNull(workspace.uiSourceCodeForURL(MAGIC_STYLE_URL));
    assert.deepEqual(
        snapshotWorkspaceURLs(workspace),
        [
          childVmUrl,
          INSPECTED_PAGE_URL,
        ].sort(Platform.StringUtilities.caseInsensetiveComparator),
    );
  });

  it('removes old frame UISourceCodes and adds navigated frame UISourceCodes on frame navigation', async () => {
    context = await createMagicFrameTestContext();
    const {workspace} = context.backend.universe;
    const dispatchSpy = sinon.spy(context.backend.cdpConnection, 'dispatchEvent');

    // Step 1: dumpInitialWorkspace
    assert.deepEqual(snapshotWorkspaceURLs(workspace), [INSPECTED_PAGE_URL]);

    // Step 2: attachFrame
    const child = await attachMagicFrame(context, 'child-frame');
    const childVmUrl = `debugger:///VM${child.script.scriptId} magic-script.js`;

    assert.deepEqual(
        snapshotWorkspaceURLs(workspace),
        [
          childVmUrl,
          MAGIC_FRAME_URL,
          MAGIC_SCRIPT_URL,
          MAGIC_STYLE_URL,
          INSPECTED_PAGE_URL,
        ].sort(Platform.StringUtilities.caseInsensetiveComparator),
    );

    // Step 3: navigateFrame
    const navigated = navigateMagicFrame(context, child);

    assert.isUndefined(navigated.styleSheetId);
    assert.isUndefined(navigated.script);
    assert.lengthOf(dispatchSpy.getCalls().filter(call => call.args[0] === 'CSS.styleSheetRemoved'), 1);
    assert.isNull(workspace.uiSourceCodeForURL(MAGIC_FRAME_URL));
    assert.isNull(workspace.uiSourceCodeForURL(MAGIC_SCRIPT_URL));
    assert.isNull(workspace.uiSourceCodeForURL(MAGIC_STYLE_URL));
    assert.exists(workspace.uiSourceCodeForURL(EMPTY_FRAME_URL));
    assert.deepEqual(
        snapshotWorkspaceURLs(workspace),
        [
          childVmUrl,
          EMPTY_FRAME_URL,
          INSPECTED_PAGE_URL,
        ].sort(Platform.StringUtilities.caseInsensetiveComparator),
    );

    // Detaching the already-navigated frame must not emit a duplicate CSS.styleSheetRemoved event.
    detachMagicFrame(context, navigated);

    assert.lengthOf(dispatchSpy.getCalls().filter(call => call.args[0] === 'CSS.styleSheetRemoved'), 1);
    assert.isNull(workspace.uiSourceCodeForURL(EMPTY_FRAME_URL));
    assert.deepEqual(
        snapshotWorkspaceURLs(workspace),
        [
          childVmUrl,
          INSPECTED_PAGE_URL,
        ].sort(Platform.StringUtilities.caseInsensetiveComparator),
    );
  });

  it('removes UISourceCodes as multiple iframes are getting detached', async () => {
    context = await createMagicFrameTestContext();
    const {workspace, debuggerWorkspaceBinding} = context.backend.universe;

    // Step 1: initialWorkspace
    assert.deepEqual(snapshotWorkspaceURLs(workspace), [INSPECTED_PAGE_URL]);

    // Step 2: createIframes
    const [frame1, frame2] = await Promise.all([
      attachMagicFrame(context, 'frame1'),
      attachMagicFrame(context, 'frame2'),
    ]);
    const frame1MagicVmUrl = `debugger:///VM${frame1.script.scriptId} magic-script.js`;
    const frame2MagicVmUrl = `debugger:///VM${frame2.script.scriptId} magic-script.js`;

    const magicFrameUiSourceCode = workspace.uiSourceCodeForURL(MAGIC_FRAME_URL);
    const magicStyleUiSourceCode = workspace.uiSourceCodeForURL(MAGIC_STYLE_URL);
    const frame1ScriptUiSourceCode = debuggerWorkspaceBinding.uiSourceCodeForScript(frame1.script);
    const frame2ScriptUiSourceCode = debuggerWorkspaceBinding.uiSourceCodeForScript(frame2.script);
    assert.exists(magicFrameUiSourceCode);
    assert.exists(magicStyleUiSourceCode);
    assert.exists(frame1ScriptUiSourceCode);
    assert.exists(frame2ScriptUiSourceCode);
    assert.notStrictEqual(frame1ScriptUiSourceCode, frame2ScriptUiSourceCode);
    assert.sameMembers(
        workspace.uiSourceCodes().filter(uiSourceCode => uiSourceCode.url() === MAGIC_SCRIPT_URL),
        [frame1ScriptUiSourceCode, frame2ScriptUiSourceCode],
    );
    assert.deepEqual(
        Bindings.NetworkProject.NetworkProject.framesForUISourceCode(magicFrameUiSourceCode),
        [frame1.frame, frame2.frame],
    );
    assert.deepEqual(
        Bindings.NetworkProject.NetworkProject.framesForUISourceCode(magicStyleUiSourceCode),
        [frame1.frame, frame2.frame],
    );
    assert.deepEqual(
        snapshotWorkspaceURLs(workspace),
        [
          frame1MagicVmUrl,
          frame2MagicVmUrl,
          MAGIC_FRAME_URL,
          MAGIC_SCRIPT_URL,
          MAGIC_SCRIPT_URL,
          MAGIC_STYLE_URL,
          INSPECTED_PAGE_URL,
        ].sort(Platform.StringUtilities.caseInsensetiveComparator),
    );

    // Step 3: detachFrame1
    detachMagicFrame(context, frame1);

    assert.isFalse(workspace.uiSourceCodes().includes(frame1ScriptUiSourceCode));
    assert.strictEqual(debuggerWorkspaceBinding.uiSourceCodeForScript(frame2.script), frame2ScriptUiSourceCode);
    assert.strictEqual(workspace.uiSourceCodeForURL(MAGIC_FRAME_URL), magicFrameUiSourceCode);
    assert.deepEqual(
        Bindings.NetworkProject.NetworkProject.framesForUISourceCode(magicFrameUiSourceCode),
        [frame2.frame],
    );
    assert.strictEqual(workspace.uiSourceCodeForURL(MAGIC_STYLE_URL), magicStyleUiSourceCode);
    assert.deepEqual(
        Bindings.NetworkProject.NetworkProject.framesForUISourceCode(magicStyleUiSourceCode),
        [frame2.frame],
    );
    assert.deepEqual(
        snapshotWorkspaceURLs(workspace),
        [
          frame1MagicVmUrl,
          frame2MagicVmUrl,
          MAGIC_FRAME_URL,
          MAGIC_SCRIPT_URL,
          MAGIC_STYLE_URL,
          INSPECTED_PAGE_URL,
        ].sort(Platform.StringUtilities.caseInsensetiveComparator),
    );

    // Step 4: detachFrame2
    detachMagicFrame(context, frame2);

    assert.isNull(workspace.uiSourceCodeForURL(MAGIC_FRAME_URL));
    assert.isNull(workspace.uiSourceCodeForURL(MAGIC_STYLE_URL));
    assert.isNull(workspace.uiSourceCodeForURL(MAGIC_SCRIPT_URL));
    assert.isFalse(workspace.uiSourceCodes().includes(magicFrameUiSourceCode));
    assert.isFalse(workspace.uiSourceCodes().includes(magicStyleUiSourceCode));
    assert.isFalse(workspace.uiSourceCodes().includes(frame2ScriptUiSourceCode));
    assert.isEmpty(Bindings.NetworkProject.NetworkProject.framesForUISourceCode(magicFrameUiSourceCode));
    assert.isEmpty(Bindings.NetworkProject.NetworkProject.framesForUISourceCode(magicStyleUiSourceCode));
    assert.deepEqual(
        snapshotWorkspaceURLs(workspace),
        [
          frame1MagicVmUrl,
          frame2MagicVmUrl,
          INSPECTED_PAGE_URL,
        ].sort(Platform.StringUtilities.caseInsensetiveComparator),
    );
  });

  it('keeps shared frame and isolated content script UISourceCodes until the last frame detaches', async () => {
    context = await createMagicFrameTestContext();
    const {workspace, debuggerWorkspaceBinding} = context.backend.universe;
    const contentScriptProjects = (): Workspace.Workspace.Project[] =>
        workspace.projectsForType(Workspace.Workspace.projectTypes.ContentScripts);

    // Step 1: initialWorkspace.
    assert.deepEqual(snapshotWorkspaceURLs(workspace), [INSPECTED_PAGE_URL]);

    // Step 2: attachFrame1.
    const frame1 = await attachContentScriptFrame(context, 'frame1');
    const frame1InlineVmUrl = `debugger:///VM${frame1.inlineScript.scriptId} contentscript-frame.html`;
    const frame1ContentScriptVmUrl = `debugger:///VM${frame1.contentScript.scriptId} content-script-42.js`;
    assert.deepEqual(
        snapshotWorkspaceURLs(workspace),
        [
          frame1ContentScriptVmUrl,
          frame1InlineVmUrl,
          CONTENTSCRIPT_FRAME_URL,
          CONTENT_SCRIPT_URL,
          INSPECTED_PAGE_URL,
        ].sort(Platform.StringUtilities.caseInsensetiveComparator),
    );

    const contentscriptFrameUiSourceCode = workspace.uiSourceCodeForURL(CONTENTSCRIPT_FRAME_URL);
    assert.exists(contentscriptFrameUiSourceCode);
    assert.strictEqual(contentscriptFrameUiSourceCode.project().type(), Workspace.Workspace.projectTypes.Network);
    assert.isFalse(Bindings.NetworkProject.NetworkProject.isSourceURLSynthesized(contentscriptFrameUiSourceCode));
    assert.sameOrderedMembers(
        Bindings.NetworkProject.NetworkProject.framesForUISourceCode(contentscriptFrameUiSourceCode),
        [frame1.frame],
    );
    const frame1ContentScript = debuggerWorkspaceBinding.uiSourceCodeForScript(frame1.contentScript);
    assert.exists(frame1ContentScript);
    const frame1ContentScriptProject = frame1ContentScript.project();
    assert.sameMembers(contentScriptProjects(), [frame1ContentScriptProject]);
    assert.isTrue(frame1ContentScriptProject.id().startsWith('js:extensions:'));
    assert.isTrue(Bindings.NetworkProject.NetworkProject.isSourceURLSynthesized(frame1ContentScript));
    assert.sameOrderedMembers(
        Bindings.NetworkProject.NetworkProject.framesForUISourceCode(frame1ContentScript),
        [frame1.frame],
    );

    // Step 3: attachFrame2 creates a second ContentScripts project while sharing contentscript-frame.html.
    const frame2 = await attachContentScriptFrame(context, 'frame2');
    const frame2InlineVmUrl = `debugger:///VM${frame2.inlineScript.scriptId} contentscript-frame.html`;
    const frame2ContentScriptVmUrl = `debugger:///VM${frame2.contentScript.scriptId} content-script-42.js`;
    const frame2ContentScript = debuggerWorkspaceBinding.uiSourceCodeForScript(frame2.contentScript);
    assert.exists(frame2ContentScript);
    const frame2ContentScriptProject = frame2ContentScript.project();
    assert.sameMembers(contentScriptProjects(), [frame1ContentScriptProject, frame2ContentScriptProject]);
    assert.deepEqual(
        snapshotWorkspaceURLs(workspace),
        [
          frame1ContentScriptVmUrl,
          frame2ContentScriptVmUrl,
          frame1InlineVmUrl,
          frame2InlineVmUrl,
          CONTENTSCRIPT_FRAME_URL,
          CONTENT_SCRIPT_URL,
          CONTENT_SCRIPT_URL,
          INSPECTED_PAGE_URL,
        ].sort(Platform.StringUtilities.caseInsensetiveComparator),
    );
    assert.strictEqual(workspace.uiSourceCodeForURL(CONTENTSCRIPT_FRAME_URL), contentscriptFrameUiSourceCode);
    assert.sameOrderedMembers(
        Bindings.NetworkProject.NetworkProject.framesForUISourceCode(contentscriptFrameUiSourceCode),
        [frame1.frame, frame2.frame],
    );

    // Step 4: detachFrame1 removes frame1's content-script-42.js while keeping contentscript-frame.html and frame2's
    // content-script-42.js.
    detachContentScriptFrame(context, frame1);
    assert.deepEqual(
        snapshotWorkspaceURLs(workspace),
        [
          frame1ContentScriptVmUrl,
          frame2ContentScriptVmUrl,
          frame1InlineVmUrl,
          frame2InlineVmUrl,
          CONTENTSCRIPT_FRAME_URL,
          CONTENT_SCRIPT_URL,
          INSPECTED_PAGE_URL,
        ].sort(Platform.StringUtilities.caseInsensetiveComparator),
    );
    assert.sameMembers(contentScriptProjects(), [frame2ContentScriptProject]);
    assert.sameOrderedMembers(
        Bindings.NetworkProject.NetworkProject.framesForUISourceCode(contentscriptFrameUiSourceCode),
        [frame2.frame],
    );

    // Step 5: detachFrame2 removes contentscript-frame.html and the remaining content-script-42.js.
    detachContentScriptFrame(context, frame2);
    assert.deepEqual(
        snapshotWorkspaceURLs(workspace),
        [
          frame1ContentScriptVmUrl,
          frame2ContentScriptVmUrl,
          frame1InlineVmUrl,
          frame2InlineVmUrl,
          INSPECTED_PAGE_URL,
        ].sort(Platform.StringUtilities.caseInsensetiveComparator),
    );
    assert.isEmpty(contentScriptProjects());
    assert.isEmpty(Bindings.NetworkProject.NetworkProject.framesForUISourceCode(contentscriptFrameUiSourceCode));
  });
});
