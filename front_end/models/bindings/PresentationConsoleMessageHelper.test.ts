// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {expectCall} from '../../testing/ExpectStubCall.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {MockExecutionContext} from '../../testing/MockExecutionContext.js';
import {
  createResource,
  getInitializedResourceTreeModel,
  getMainFrame,
  navigate,
} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import * as Workspace from '../workspace/workspace.js';

import * as Bindings from './bindings.js';

const {urlString} = Platform.DevToolsPath;

async function addMessage(
    helper: Bindings.PresentationConsoleMessageHelper.PresentationSourceFrameMessageHelper, target: SDK.Target.Target,
    url: Platform.DevToolsPath.UrlString) {
  const details = {line: 2, column: 1, url};
  const message = new SDK.ConsoleModel.ConsoleMessage(
      target.model(SDK.RuntimeModel.RuntimeModel), Common.Console.FrontendMessageSource.ConsoleAPI,
      Protocol.Log.LogEntryLevel.Error, 'test message', details);
  const level = Workspace.UISourceCode.Message.Level.ERROR;
  await helper.addMessage(new Workspace.UISourceCode.Message(level, message.messageText), message);
  return message;
}

async function addUISourceCode(universe: TestUniverse,
                               helper: Bindings.PresentationConsoleMessageHelper.PresentationSourceFrameMessageHelper,
                               url: Platform.DevToolsPath.UrlString): Promise<Workspace.UISourceCode.UISourceCode> {
  const uiSourceCodeAddedSpy = sinon.stub(helper, 'uiSourceCodeAddedForTest');
  const uiSourceCodeAddedDonePromise = expectCall(uiSourceCodeAddedSpy);
  const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
      universe.workspace, 'test-project', Workspace.Workspace.projectTypes.Network, 'test-project', false);
  const uiSourceCode = new Workspace.UISourceCode.UISourceCode(
      project, url, Common.ResourceType.ResourceType.fromMimeType('application/text'));
  project.addUISourceCode(uiSourceCode);

  await uiSourceCodeAddedDonePromise;
  uiSourceCodeAddedSpy.restore();
  return uiSourceCode;
}

async function addScript(
    universe: TestUniverse, helper: Bindings.PresentationConsoleMessageHelper.PresentationSourceFrameMessageHelper,
    debuggerModel: SDK.DebuggerModel.DebuggerModel, executionContext: SDK.RuntimeModel.ExecutionContext,
    url: Platform.DevToolsPath.UrlString): Promise<Workspace.UISourceCode.UISourceCode> {
  const scriptParsedSpy = sinon.stub(helper, 'parsedScriptSourceForTest');
  const parsedScriptSourceDonePromise = expectCall(scriptParsedSpy);
  const script = debuggerModel.parsedScriptSource('scriptId' as Protocol.Runtime.ScriptId, url, 0, 0, 3, 3,
                                                  executionContext.id, '', undefined, undefined, false, false, 0, false,
                                                  null, null, null, null, null, null);

  await parsedScriptSourceDonePromise;
  scriptParsedSpy.restore();
  await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();

  const uiSourceCode = universe.debuggerWorkspaceBinding.uiSourceCodeForScript(script);

  assert.exists(uiSourceCode);
  return uiSourceCode;
}

async function addStyleSheet(universe: TestUniverse,
                             helper: Bindings.PresentationConsoleMessageHelper.PresentationSourceFrameMessageHelper,
                             cssModel: SDK.CSSModel.CSSModel,
                             url: Platform.DevToolsPath.UrlString): Promise<Workspace.UISourceCode.UISourceCode> {
  const styleSheetAddedSpy = sinon.stub(helper, 'styleSheetAddedForTest');
  const styleSheetAddedDonePromise = expectCall(styleSheetAddedSpy);
  const header: Protocol.CSS.CSSStyleSheetHeader = {
    styleSheetId: 'styleSheet' as Protocol.DOM.StyleSheetId,
    frameId: 'frameId' as Protocol.Page.FrameId,
    sourceURL: url,
    origin: Protocol.CSS.StyleSheetOrigin.Regular,
    title: '',
    disabled: false,
    isInline: false,
    isMutable: false,
    isConstructed: false,
    startLine: 0,
    startColumn: 0,
    length: 1,
    endLine: 3,
    endColumn: 3,
  };
  cssModel.styleSheetAdded(header);
  await styleSheetAddedDonePromise;
  styleSheetAddedSpy.restore();
  await universe.cssWorkspaceBinding.pendingLiveLocationChangesPromise();

  const uiSourceCode = universe.workspace.uiSourceCodeForURL(url);
  assert.exists(uiSourceCode);
  return uiSourceCode;
}

describe('PresentationConsoleMessageHelper', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();
  const url = urlString`http://example.test/test.css`;
  let universe: TestUniverse;
  let helper: Bindings.PresentationConsoleMessageHelper.PresentationSourceFrameMessageHelper;
  let executionContext: SDK.RuntimeModel.ExecutionContext;
  let cssModel: SDK.CSSModel.CSSModel;

  beforeEach(() => {
    universe = new TestUniverse();
    const target = universe.createTarget();
    executionContext = new MockExecutionContext(target);
    const {debuggerModel} = executionContext;
    assert.exists(debuggerModel);

    const targetCSSModel = target.model(SDK.CSSModel.CSSModel);
    assert.exists(targetCSSModel);
    cssModel = targetCSSModel;

    helper = new Bindings.PresentationConsoleMessageHelper.PresentationSourceFrameMessageHelper(
        universe.workspace, universe.debuggerWorkspaceBinding, universe.cssWorkspaceBinding);
    helper.setDebuggerModel(debuggerModel);
    helper.setCSSModel(cssModel);
  });

  it('attaches messages correctly when the events are ordered:  uiSourceCode, message, script', async () => {
    const uiSourceCode = await addUISourceCode(universe, helper, url);
    const message = await addMessage(helper, executionContext.target(), url);

    assert.strictEqual(uiSourceCode.messages().size, 1);
    assert.strictEqual(Array.from(uiSourceCode.messages().values())[0].text(), message.messageText);

    const scriptUISourceCode = await addScript(universe, helper, executionContext.debuggerModel, executionContext, url);

    assert.strictEqual(uiSourceCode.messages().size, 0);
    assert.strictEqual(scriptUISourceCode.messages().size, 1);
    assert.strictEqual(Array.from(scriptUISourceCode.messages().values())[0].text(), message.messageText);
  });

  it('attaches messages correctly when the events are ordered:  message, uiSourceCode, script', async () => {
    const message = await addMessage(helper, executionContext.target(), url);
    const uiSourceCode = await addUISourceCode(universe, helper, url);

    assert.strictEqual(uiSourceCode.messages().size, 1);
    assert.strictEqual(Array.from(uiSourceCode.messages().values())[0].text(), message.messageText);

    const scriptUISourceCode = await addScript(universe, helper, executionContext.debuggerModel, executionContext, url);

    assert.strictEqual(uiSourceCode.messages().size, 0);
    assert.strictEqual(scriptUISourceCode.messages().size, 1);
    assert.strictEqual(Array.from(scriptUISourceCode.messages().values())[0].text(), message.messageText);
  });

  it('attaches messages correctly when the events are ordered:  message, script, uiSourceCode', async () => {
    const message = await addMessage(helper, executionContext.target(), url);
    const scriptUISourceCode = await addScript(universe, helper, executionContext.debuggerModel, executionContext, url);

    assert.strictEqual(scriptUISourceCode.messages().size, 1);
    assert.strictEqual(Array.from(scriptUISourceCode.messages().values())[0].text(), message.messageText);

    const uiSourceCode = await addUISourceCode(universe, helper, url);

    assert.strictEqual(uiSourceCode.messages().size, 0);
    assert.strictEqual(scriptUISourceCode.messages().size, 1);
    assert.strictEqual(Array.from(scriptUISourceCode.messages().values())[0].text(), message.messageText);
  });

  it('attaches messages correctly when the events are ordered:  uiSourceCode, script, message', async () => {
    const uiSourceCode = await addUISourceCode(universe, helper, url);
    const scriptUISourceCode = await addScript(universe, helper, executionContext.debuggerModel, executionContext, url);
    const message = await addMessage(helper, executionContext.target(), url);

    assert.strictEqual(uiSourceCode.messages().size, 0);
    assert.strictEqual(scriptUISourceCode.messages().size, 1);
    assert.strictEqual(Array.from(scriptUISourceCode.messages().values())[0].text(), message.messageText);
  });

  it('attaches messages correctly when the events are ordered:  script, uiSourceCode, message', async () => {
    const scriptUISourceCode = await addScript(universe, helper, executionContext.debuggerModel, executionContext, url);
    const uiSourceCode = await addUISourceCode(universe, helper, url);
    const message = await addMessage(helper, executionContext.target(), url);

    assert.strictEqual(uiSourceCode.messages().size, 0);
    assert.strictEqual(scriptUISourceCode.messages().size, 1);
    assert.strictEqual(Array.from(scriptUISourceCode.messages().values())[0].text(), message.messageText);
  });

  it('attaches messages correctly when the events are ordered:  script, message, uiSourceCode', async () => {
    const scriptUISourceCode = await addScript(universe, helper, executionContext.debuggerModel, executionContext, url);
    const message = await addMessage(helper, executionContext.target(), url);
    assert.strictEqual(scriptUISourceCode.messages().size, 1);
    assert.strictEqual(Array.from(scriptUISourceCode.messages().values())[0].text(), message.messageText);

    const uiSourceCode = await addUISourceCode(universe, helper, url);
    assert.strictEqual(uiSourceCode.messages().size, 0);
  });

  it('attaches messages correctly when the events are ordered:  uiSourceCode, message, styleSheet', async () => {
    const uiSourceCode = await addUISourceCode(universe, helper, url);
    const message = await addMessage(helper, executionContext.target(), url);

    assert.strictEqual(uiSourceCode.messages().size, 1);
    assert.strictEqual(Array.from(uiSourceCode.messages().values())[0].text(), message.messageText);

    const styleSheetUISourceCode = await addStyleSheet(universe, helper, cssModel, url);

    assert.strictEqual(uiSourceCode.messages().size, 0);
    assert.strictEqual(styleSheetUISourceCode.messages().size, 1);
    assert.strictEqual(Array.from(styleSheetUISourceCode.messages().values())[0].text(), message.messageText);
  });

  it('attaches messages correctly when the events are ordered:  message, uiSourceCode, styleSheet', async () => {
    const message = await addMessage(helper, executionContext.target(), url);
    const uiSourceCode = await addUISourceCode(universe, helper, url);

    assert.strictEqual(uiSourceCode.messages().size, 1);
    assert.strictEqual(Array.from(uiSourceCode.messages().values())[0].text(), message.messageText);

    const styleSheetUISourceCode = await addStyleSheet(universe, helper, cssModel, url);

    assert.strictEqual(uiSourceCode.messages().size, 0);
    assert.strictEqual(styleSheetUISourceCode.messages().size, 1);
    assert.strictEqual(Array.from(styleSheetUISourceCode.messages().values())[0].text(), message.messageText);
  });

  it('attaches messages correctly when the events are ordered:  message, styleSheet, uiSourceCode', async () => {
    const message = await addMessage(helper, executionContext.target(), url);
    const styleSheetUISourceCode = await addStyleSheet(universe, helper, cssModel, url);

    assert.strictEqual(styleSheetUISourceCode.messages().size, 1);
    assert.strictEqual(Array.from(styleSheetUISourceCode.messages().values())[0].text(), message.messageText);

    const uiSourceCode = await addUISourceCode(universe, helper, url);

    assert.strictEqual(uiSourceCode.messages().size, 0);
    assert.strictEqual(styleSheetUISourceCode.messages().size, 1);
    assert.strictEqual(Array.from(styleSheetUISourceCode.messages().values())[0].text(), message.messageText);
  });

  it('attaches messages correctly when the events are ordered:  uiSourceCode, styleSheet, message', async () => {
    const uiSourceCode = await addUISourceCode(universe, helper, url);
    const styleSheetUISourceCode = await addStyleSheet(universe, helper, cssModel, url);
    const message = await addMessage(helper, executionContext.target(), url);

    assert.strictEqual(uiSourceCode.messages().size, 0);
    assert.strictEqual(styleSheetUISourceCode.messages().size, 1);
    assert.strictEqual(Array.from(styleSheetUISourceCode.messages().values())[0].text(), message.messageText);
  });

  it('attaches messages correctly when the events are ordered:  styleSheet, uiSourceCode, message', async () => {
    const styleSheetUISourceCode = await addStyleSheet(universe, helper, cssModel, url);
    const uiSourceCode = await addUISourceCode(universe, helper, url);
    const message = await addMessage(helper, executionContext.target(), url);

    assert.strictEqual(uiSourceCode.messages().size, 0);
    assert.strictEqual(styleSheetUISourceCode.messages().size, 1);
    assert.strictEqual(Array.from(styleSheetUISourceCode.messages().values())[0].text(), message.messageText);
  });

  it('attaches messages correctly when the events are ordered:  styleSheet, message, uiSourceCode', async () => {
    const styleSheetUISourceCode = await addStyleSheet(universe, helper, cssModel, url);
    const message = await addMessage(helper, executionContext.target(), url);
    assert.strictEqual(styleSheetUISourceCode.messages().size, 1);
    assert.strictEqual(Array.from(styleSheetUISourceCode.messages().values())[0].text(), message.messageText);

    const uiSourceCode = await addUISourceCode(universe, helper, url);
    assert.strictEqual(uiSourceCode.messages().size, 0);
  });
});

describe('PresentationConsoleMessageManager', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  const MAIN_INITIAL_URL = urlString`http://127.0.0.1:8000/`;
  const MAIN_ERROR_URL = urlString`http://127.0.0.1:8000/devtools/oopif/resources/error.html`;
  const OOPIF_INITIAL_URL = urlString`http://devtools.oopif.test:8000/`;
  const OOPIF_ERROR_URL = urlString`http://devtools.oopif.test:8000/devtools/oopif/resources/error.html`;
  const OOPIF_EMPTY_URL = urlString`http://devtools.oopif.test:8000/devtools/oopif/resources/empty.html`;
  const ERROR_MESSAGE = 'Error from error.html';
  const ERROR_LINE = 2;
  const ERROR_COLUMN = 8;
  const ERROR_HTML_CONTENT = `\n\n<script>console.error('${ERROR_MESSAGE}');</script>\n`;

  let universe: TestUniverse;
  let connection: MockCDPConnection;

  beforeEach(() => {
    universe = new TestUniverse();
    // Eagerly attach the presentation console message manager before creating targets.
    void universe.presentationConsoleMessageManager;
    connection = new MockCDPConnection();
    connection.setSuccessHandler('Debugger.enable',
                                 () => ({debuggerId: 'DEBUGGER_ID' as Protocol.Runtime.UniqueDebuggerId}));
    connection.setSuccessHandler('Debugger.getScriptSource',
                                 () => ({scriptSource: `console.error('${ERROR_MESSAGE}');`}));
    connection.setSuccessHandler('Log.clear', () => ({}));
    connection.setSuccessHandler('Runtime.discardConsoleEntries', () => ({}));
    connection.setSuccessHandler('Page.getResourceTree', (_params, sessionId) => {
      const isOopif = sessionId === 'oopif-target';
      const url = isOopif ? OOPIF_INITIAL_URL : MAIN_INITIAL_URL;
      return {
        frameTree: {
          frame: {
            id: (isOopif ? 'oopif-frame' : 'main-frame') as Protocol.Page.FrameId,
            ...(isOopif ? {parentId: 'main-frame' as Protocol.Page.FrameId} : {}),
            loaderId: (isOopif ? 'oopif-loader' : 'main-loader') as Protocol.Network.LoaderId,
            url,
            domainAndRegistry: isOopif ? 'oopif.test' : '127.0.0.1',
            securityOrigin: isOopif ? 'http://devtools.oopif.test:8000' : 'http://127.0.0.1:8000',
            securityOriginDetails: {isLocalhost: !isOopif},
            mimeType: 'text/html',
            secureContextType: Protocol.Page.SecureContextType.InsecureScheme,
            crossOriginIsolatedContextType: Protocol.Page.CrossOriginIsolatedContextType.NotIsolated,
            gatedAPIFeatures: [],
          },
          resources: [],
        },
      };
    });
  });

  afterEach(() => {
    universe.dispose();
  });

  async function addErrorHtmlAndConsoleError(
      target: SDK.Target.Target, url: Platform.DevToolsPath.UrlString,
      scriptId: Protocol.Runtime.ScriptId): Promise<Workspace.UISourceCode.UISourceCode> {
    await getInitializedResourceTreeModel(target);
    createResource(getMainFrame(target), url, 'text/html', ERROR_HTML_CONTENT);
    const uiSourceCode = universe.workspace.uiSourceCodeForURL(url);
    assert.isNotNull(uiSourceCode);

    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(debuggerModel);
    const scriptParsedPromise = debuggerModel.once(SDK.DebuggerModel.Events.ParsedScriptSource);
    connection.dispatchEvent(
        'Debugger.scriptParsed',
        {
          scriptId,
          url,
          startLine: ERROR_LINE,
          startColumn: ERROR_COLUMN,
          endLine: ERROR_LINE,
          endColumn: 46,
          executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
          hash: '',
          buildId: '',
          hasSourceURL: false,
          embedderName: url,
        },
        target.sessionId,
    );
    await scriptParsedPromise;
    await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();

    connection.dispatchEvent(
        'Runtime.consoleAPICalled',
        {
          type: Protocol.Runtime.ConsoleAPICalledEventType.Error,
          args: [{type: Protocol.Runtime.RemoteObjectType.String, value: ERROR_MESSAGE}],
          executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
          timestamp: Date.now(),
          stackTrace: {
            callFrames: [{
              functionName: '',
              scriptId,
              url,
              lineNumber: ERROR_LINE,
              columnNumber: ERROR_COLUMN,
            }],
          },
        },
        target.sessionId,
    );
    await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
    return uiSourceCode;
  }

  function assertWorkspaceMessages(expectedUISourceCodes: Workspace.UISourceCode.UISourceCode[]): void {
    const actualUISourceCodes = universe.workspace.uiSourceCodes().flatMap(
        uiSourceCode => Array.from(uiSourceCode.messages(), () => uiSourceCode));
    assert.sameMembers(
        actualUISourceCodes,
        expectedUISourceCodes,
        `Expected workspace messages on [${expectedUISourceCodes.map(u => u.url()).join(', ')}], got [${
            actualUISourceCodes.map(u => u.url()).join(', ')}]`,
    );
    for (const uiSourceCode of expectedUISourceCodes) {
      assert.deepEqual(
          Array.from(
              uiSourceCode.messages(),
              message => ({
                level: message.level(),
                text: message.text(),
                lineNumber: message.lineNumber(),
                columnNumber: message.columnNumber(),
              }),
              ),
          [{
            level: Workspace.UISourceCode.Message.Level.ERROR,
            text: ERROR_MESSAGE,
            lineNumber: ERROR_LINE,
            columnNumber: ERROR_COLUMN,
          }],
      );
    }
  }

  it('attaches and clears presentation console messages across main frame and OOPIF targets', async () => {
    const tabTarget = universe.createTarget({
      id: 'tab-target' as Protocol.Target.TargetID,
      type: SDK.Target.Type.TAB,
      connection,
    });
    const mainTarget = universe.createTarget({
      id: 'main-target' as Protocol.Target.TargetID,
      type: SDK.Target.Type.FRAME,
      parentTarget: tabTarget,
      url: MAIN_ERROR_URL,
    });

    // Step 1: Navigating main frame to error.html attaches its console error to the resource.
    const mainUISourceCode =
        await addErrorHtmlAndConsoleError(mainTarget, MAIN_ERROR_URL, 'main-script' as Protocol.Runtime.ScriptId);
    assertWorkspaceMessages([mainUISourceCode]);

    // Step 2: Creating an OOPIF child target at error.html attaches its console error alongside the main frame.
    const oopifTarget = universe.createTarget({
      id: 'oopif-target' as Protocol.Target.TargetID,
      type: SDK.Target.Type.FRAME,
      parentTarget: mainTarget,
      url: OOPIF_ERROR_URL,
    });
    const oopifUISourceCode =
        await addErrorHtmlAndConsoleError(oopifTarget, OOPIF_ERROR_URL, 'oopif-script' as Protocol.Runtime.ScriptId);
    assertWorkspaceMessages([mainUISourceCode, oopifUISourceCode]);

    // Step 3: Navigating the OOPIF child frame clears only the OOPIF message while keeping the main-frame message.
    connection.dispatchEvent('Runtime.executionContextsCleared', undefined, oopifTarget.sessionId);
    await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
    assert.strictEqual(oopifUISourceCode.messages().size, 0);
    assertWorkspaceMessages([mainUISourceCode]);

    const oopifFrame = getMainFrame(oopifTarget);
    navigate(oopifFrame, {url: OOPIF_EMPTY_URL, loaderId: 'empty-loader' as Protocol.Network.LoaderId});
    createResource(oopifFrame, OOPIF_EMPTY_URL, 'text/html', '');
    await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
    const emptyUISourceCode = universe.workspace.uiSourceCodeForURL(OOPIF_EMPTY_URL);
    assert.exists(emptyUISourceCode);
    assert.strictEqual(oopifUISourceCode.messages().size, 0);
    assertWorkspaceMessages([mainUISourceCode]);

    // Step 4: Clearing console removes the remaining main-frame message.
    SDK.ConsoleModel.ConsoleModel.requestClearMessages(universe.targetManager);
    await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
    assert.strictEqual(mainUISourceCode.messages().size, 0);
    assert.strictEqual(oopifUISourceCode.messages().size, 0);
    assertWorkspaceMessages([]);
    assert.isEmpty(SDK.ConsoleModel.ConsoleModel.allMessagesUnordered(universe.targetManager));
  });

  it('skips fetch and XHR 4xx errors by default and updates UISourceCode messages live when toggled', async () => {
    const target = universe.createTarget({
      id: 'main-target' as Protocol.Target.TargetID,
      type: SDK.Target.Type.FRAME,
      connection,
      url: MAIN_ERROR_URL,
    });
    const uiSourceCode =
        await addErrorHtmlAndConsoleError(target, MAIN_ERROR_URL, 'main-script' as Protocol.Runtime.ScriptId);
    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(consoleModel);
    assert.exists(runtimeModel);

    const setting = universe.settings.resolve(SDK.SDKSettings.consoleShowsFetchAndXhr4xxErrorsSettingDescriptor);
    assert.isFalse(setting.get());

    const stackTrace: Protocol.Runtime.StackTrace = {
      callFrames: [{
        functionName: '',
        scriptId: 'main-script' as Protocol.Runtime.ScriptId,
        url: MAIN_ERROR_URL,
        lineNumber: ERROR_LINE,
        columnNumber: ERROR_COLUMN,
      }],
    };
    consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(
        runtimeModel, Protocol.Log.LogEntrySource.Network, Protocol.Log.LogEntryLevel.Error, 'Fetch 404',
        {url: MAIN_ERROR_URL, stackTrace, category: Protocol.Log.LogEntryCategory.Fetch4xx}));
    consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(
        runtimeModel, Protocol.Log.LogEntrySource.Network, Protocol.Log.LogEntryLevel.Error, 'XHR 404',
        {url: MAIN_ERROR_URL, stackTrace, category: Protocol.Log.LogEntryCategory.Xhr4xx}));
    await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();

    assert.deepEqual(Array.from(uiSourceCode.messages(), m => m.text()), [ERROR_MESSAGE]);

    setting.set(true);
    await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();

    assert.sameMembers(Array.from(uiSourceCode.messages(), m => m.text()), [ERROR_MESSAGE, 'Fetch 404', 'XHR 404']);

    setting.set(false);
    await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();

    assert.deepEqual(Array.from(uiSourceCode.messages(), m => m.text()), [ERROR_MESSAGE]);

    // Rapid on/off toggle before updateLocationSource resolves must not leave stale entries attached.
    setting.set(true);
    setting.set(false);
    await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();

    assert.deepEqual(Array.from(uiSourceCode.messages(), m => m.text()), [ERROR_MESSAGE]);
  });
});
