// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as Persistence from '../../models/persistence/persistence.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {MockExecutionContext} from '../../testing/MockExecutionContext.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Snippets from './snippets.js';

const {EmptyEncodedPathString, urlString} = Platform.DevToolsPath;

describe('ScriptSnippetFileSystem', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  afterEach(() => {
    UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext, null);
  });

  function createSnippet() {
    return new Workspace.UISourceCode.UISourceCode({} as Persistence.FileSystemWorkspaceBinding.FileSystem,
                                                   urlString`snippet://test.js`,
                                                   Common.ResourceType.resourceTypes.Script);
  }

  it('evaluates snippets with user gesture', async () => {
    UI.Context.Context.instance().setFlavor(
        SDK.RuntimeModel.ExecutionContext, new MockExecutionContext(createTarget()));
    await Snippets.ScriptSnippetFileSystem.evaluateScriptSnippet(createSnippet());
  });

  it('invalidates the scope chains after evaluating a snippet', async () => {
    const executionContext = new MockExecutionContext(createTarget());
    const invalidateScopeChains = sinon.stub(executionContext.debuggerModel, 'invalidateScopeChains');
    sinon.stub(executionContext, 'evaluateWithSelectedFrameFallback').resolves({
      object: SDK.RemoteObject.RemoteObject.fromLocalObject(undefined),
    });
    UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext, executionContext);

    await Snippets.ScriptSnippetFileSystem.evaluateScriptSnippet(createSnippet());

    sinon.assert.calledOnce(invalidateScopeChains);
  });

  it('invalidates the scope chains even when the snippet throws', async () => {
    const executionContext = new MockExecutionContext(createTarget());
    const invalidateScopeChains = sinon.stub(executionContext.debuggerModel, 'invalidateScopeChains');
    sinon.stub(executionContext, 'evaluateWithSelectedFrameFallback').resolves({
      object: SDK.RemoteObject.RemoteObject.fromLocalObject(undefined),
      exceptionDetails: {exceptionId: 1, text: 'Uncaught', lineNumber: 0, columnNumber: 0},
    });
    UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext, executionContext);

    await Snippets.ScriptSnippetFileSystem.evaluateScriptSnippet(createSnippet());

    sinon.assert.calledOnce(invalidateScopeChains);
  });

  it('does not invalidate the scope chains on protocol error', async () => {
    const executionContext = new MockExecutionContext(createTarget());
    const invalidateScopeChains = sinon.stub(executionContext.debuggerModel, 'invalidateScopeChains');
    UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext, executionContext);

    await Snippets.ScriptSnippetFileSystem.evaluateScriptSnippet(createSnippet());

    sinon.assert.notCalled(invalidateScopeChains);
  });
});

describe('SnippetFileSystem', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  const env = setupGlobalTestUniverseHooks();

  beforeEach(() => {
    assert.exists(env.universe.persistence);
    assert.exists(env.universe.fileSystemWorkspaceBinding);
    env.universe.isolatedFileSystemManager.addPlatformFileSystem(
        urlString`snippet://`, new Snippets.ScriptSnippetFileSystem.SnippetFileSystem());
  });

  function countSnippetsInWorkspace(): number {
    return env.universe.workspace.uiSourceCodes()
        .filter(uiSourceCode => Snippets.ScriptSnippetFileSystem.isSnippetsProject(uiSourceCode.project()))
        .length;
  }

  async function renameSnippet(uiSourceCode: Workspace.UISourceCode.UISourceCode, newName: string): Promise<boolean> {
    return await uiSourceCode.rename(newName as Platform.DevToolsPath.RawPathString);
  }

  async function deleteSnippet(uiSourceCode: Workspace.UISourceCode.UISourceCode): Promise<void> {
    const removed = env.universe.workspace.once(Workspace.Workspace.Events.UISourceCodeRemoved);
    uiSourceCode.project().deleteFile(uiSourceCode);
    await removed;
  }

  it('identifies the snippets project, resource types, and automapping support', async () => {
    const snippetsProject = Snippets.ScriptSnippetFileSystem.findSnippetsProject();
    assert.isTrue(Snippets.ScriptSnippetFileSystem.isSnippetsProject(snippetsProject));
    const otherProject = new Persistence.FileSystemWorkspaceBinding.FileSystem(
        env.universe.fileSystemWorkspaceBinding,
        new Persistence.PlatformFileSystem.PlatformFileSystem(
            urlString`file:///other`, Persistence.PlatformFileSystem.PlatformFileSystemType.WORKSPACE_PROJECT,
            /* automatic= */ false),
        env.universe.workspace);
    assert.isFalse(Snippets.ScriptSnippetFileSystem.isSnippetsProject(otherProject));
    assert.strictEqual(Snippets.ScriptSnippetFileSystem.findSnippetsProject(), snippetsProject);

    const uiSourceCode = await snippetsProject.createFile(EmptyEncodedPathString, null, '');
    assert.exists(uiSourceCode);
    assert.isTrue(Snippets.ScriptSnippetFileSystem.isSnippetsUISourceCode(uiSourceCode));
    assert.strictEqual(uiSourceCode.mimeType(), 'text/javascript');
    assert.strictEqual(uiSourceCode.contentType(), Common.ResourceType.resourceTypes.Script);
    assert.isTrue(Persistence.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.fileSystemSupportsAutomapping(
        snippetsProject));
    assert.strictEqual(countSnippetsInWorkspace(), 1);
    await deleteSnippet(uiSourceCode);
    assert.strictEqual(countSnippetsInWorkspace(), 0);
  });

  it('emits workspace events on creation and deletion and keeps snippet IDs increasing', async () => {
    const addedNames: string[] = [];
    const removedNames: string[] = [];
    const listeners = [
      env.universe.workspace.addEventListener(Workspace.Workspace.Events.UISourceCodeAdded,
                                              event => {
                                                addedNames.push(event.data.displayName());
                                              }),
      env.universe.workspace.addEventListener(Workspace.Workspace.Events.UISourceCodeRemoved,
                                              event => {
                                                removedNames.push(event.data.displayName());
                                              }),
    ];
    try {
      const snippetsProject = Snippets.ScriptSnippetFileSystem.findSnippetsProject();
      const uiSourceCode1 = await snippetsProject.createFile(EmptyEncodedPathString, null, '');
      assert.exists(uiSourceCode1);
      assert.strictEqual(
          (await uiSourceCode1.requestContentData().then(TextUtils.ContentData.ContentData.asDeferredContent)).content,
          '');
      assert.deepEqual(addedNames, ['Script snippet #1']);

      const uiSourceCode2 = await snippetsProject.createFile(EmptyEncodedPathString, null, '');
      assert.exists(uiSourceCode2);
      assert.strictEqual(
          (await uiSourceCode2.requestContentData().then(TextUtils.ContentData.ContentData.asDeferredContent)).content,
          '');
      assert.deepEqual(addedNames, ['Script snippet #1', 'Script snippet #2']);
      assert.strictEqual(countSnippetsInWorkspace(), 2);

      await deleteSnippet(uiSourceCode1);
      await deleteSnippet(uiSourceCode2);
      assert.deepEqual(removedNames, ['Script snippet #1', 'Script snippet #2']);
      assert.strictEqual(countSnippetsInWorkspace(), 0);

      const uiSourceCode3 = await snippetsProject.createFile(EmptyEncodedPathString, null, '');
      assert.exists(uiSourceCode3);
      assert.strictEqual(
          (await uiSourceCode3.requestContentData().then(TextUtils.ContentData.ContentData.asDeferredContent)).content,
          '');
      assert.deepEqual(addedNames, ['Script snippet #1', 'Script snippet #2', 'Script snippet #3']);
      assert.strictEqual(countSnippetsInWorkspace(), 1);

      await deleteSnippet(uiSourceCode3);
      assert.deepEqual(removedNames, ['Script snippet #1', 'Script snippet #2', 'Script snippet #3']);
      assert.strictEqual(countSnippetsInWorkspace(), 0);
    } finally {
      Common.EventTarget.removeEventListeners(listeners);
    }
  });

  it('renames snippets with whitespace trimming, rejects invalid and duplicate names, and emits removed names',
     async () => {
       const removedNames: string[] = [];
       const removedListener =
           env.universe.workspace.addEventListener(Workspace.Workspace.Events.UISourceCodeRemoved, event => {
             removedNames.push(event.data.displayName());
           });
       try {
         const snippetsProject = Snippets.ScriptSnippetFileSystem.findSnippetsProject();
         const uiSourceCode1 = await snippetsProject.createFile(EmptyEncodedPathString, null, '');
         const uiSourceCode2 = await snippetsProject.createFile(EmptyEncodedPathString, null, '');
         assert.exists(uiSourceCode1);
         assert.exists(uiSourceCode2);

         assert.isTrue(await renameSnippet(uiSourceCode1, 'foo'));
         assert.strictEqual(uiSourceCode1.name(), 'foo');
         assert.strictEqual(
             Persistence.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.tooltipForUISourceCode(uiSourceCode1),
             'Linked to /foo');
         assert.strictEqual(countSnippetsInWorkspace(), 2);

         assert.isFalse(await renameSnippet(uiSourceCode1, '   '));
         assert.strictEqual(uiSourceCode1.name(), 'foo');
         assert.strictEqual(countSnippetsInWorkspace(), 2);

         assert.isTrue(await renameSnippet(uiSourceCode1, ' bar '));
         assert.strictEqual(uiSourceCode1.name(), 'bar');
         assert.strictEqual(countSnippetsInWorkspace(), 2);

         assert.isTrue(await renameSnippet(uiSourceCode1, 'foo'));
         assert.strictEqual(uiSourceCode1.name(), 'foo');
         assert.strictEqual(countSnippetsInWorkspace(), 2);

         assert.isTrue(await renameSnippet(uiSourceCode2, 'bar'));
         assert.strictEqual(uiSourceCode2.name(), 'bar');
         assert.strictEqual(countSnippetsInWorkspace(), 2);

         assert.isFalse(await renameSnippet(uiSourceCode2, 'foo'));
         assert.strictEqual(uiSourceCode2.name(), 'bar');
         assert.strictEqual(countSnippetsInWorkspace(), 2);

         assert.strictEqual(
             (await uiSourceCode1.requestContentData().then(TextUtils.ContentData.ContentData.asDeferredContent))
                 .content,
             '');
         assert.strictEqual(
             (await uiSourceCode2.requestContentData().then(TextUtils.ContentData.ContentData.asDeferredContent))
                 .content,
             '');

         await deleteSnippet(uiSourceCode1);
         await deleteSnippet(uiSourceCode2);
         assert.deepEqual(removedNames, ['foo', 'bar']);
         assert.strictEqual(countSnippetsInWorkspace(), 0);
       } finally {
         Common.EventTarget.removeEventListeners([removedListener]);
       }
     });

  describe('evaluation result logging', () => {
    const FUNCTION_DESCRIPTION = 'function doesNothing() {\n  var i = 2+2;\n}';
    let target: SDK.Target.Target;

    beforeEach(() => {
      const scriptSources = new Map<string, string>();
      let nextScriptId = 7;

      const connection = new MockCDPConnection();
      connection.setSuccessHandler('Debugger.enable', () => ({
                                                        debuggerId: 'DEBUGGER_ID' as Protocol.Runtime.UniqueDebuggerId,
                                                      }));
      connection.setSuccessHandler('Debugger.getScriptSource', ({scriptId}) => ({
                                                                 scriptSource: scriptSources.get(scriptId) ?? '',
                                                               }));
      connection.setSuccessHandler('Runtime.evaluate', (params, sessionId) => {
        const sourceUrlMatch = params.expression.match(/\/\/# sourceURL=(.+)$/);
        const url = urlString`${sourceUrlMatch?.[1] ?? ''}`;
        const scriptId = `${nextScriptId++}` as Protocol.Runtime.ScriptId;
        scriptSources.set(scriptId, params.expression);
        connection.dispatchEvent('Debugger.scriptParsed', {
          scriptId,
          url,
          startLine: 0,
          startColumn: 0,
          endLine: 1,
          endColumn: 0,
          executionContextId: 2 as Protocol.Runtime.ExecutionContextId,
          hash: '34546e5380e2ebf02f90c250bba2407051cdfb12816e1967e27fc95cf1eaa5d2',
          buildId: '',
          executionContextAuxData: {
            isDefault: true,
            type: 'default',
            frameId: 'frame-1' as Protocol.Page.FrameId,
          },
          sourceMapURL: '',
          hasSourceURL: true,
          isModule: false,
          length: params.expression.length,
          scriptLanguage: Protocol.Debugger.ScriptLanguage.JavaScript,
          embedderName: '',
        },
                                 sessionId);
        if (url === 'snippet:///Snippet2') {
          return {
            result: {
              type: Protocol.Runtime.RemoteObjectType.Function,
              className: 'Function',
              description: FUNCTION_DESCRIPTION,
              objectId: 'obj-fn-1' as Protocol.Runtime.RemoteObjectId,
            },
          };
        }
        return {
          result: {
            type: Protocol.Runtime.RemoteObjectType.Undefined,
          },
        };
      });

      Common.Revealer.registerRevealer({
        contextTypes: () => [Common.Console.Console],
        async loadRevealer() {
          return {async reveal() {}};
        },
      });

      target = env.universe.createTarget({connection});
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      connection.dispatchEvent('Runtime.executionContextCreated', {
        context: {
          id: 2 as Protocol.Runtime.ExecutionContextId,
          origin: 'http://localhost',
          name: '',
          uniqueId: 'unique-context-1',
          auxData: {
            isDefault: true,
            type: 'default',
            frameId: 'frame-1' as Protocol.Page.FrameId,
          },
        },
      },
                               target.sessionId);

      const executionContext = runtimeModel.executionContext(2);
      assert.exists(executionContext);
      UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext, executionContext);
    });

    async function createNamedSnippet(name: string, content: string): Promise<Workspace.UISourceCode.UISourceCode> {
      const snippetsProject = Snippets.ScriptSnippetFileSystem.findSnippetsProject();
      const uiSourceCode = await snippetsProject.createFile(EmptyEncodedPathString, null, '');
      assert.exists(uiSourceCode);
      assert.isTrue(await renameSnippet(uiSourceCode, name));
      uiSourceCode.setWorkingCopy(content);
      return uiSourceCode;
    }

    it('logs undefined and function RemoteObject results in ConsoleModel', async () => {
      const snippet1Source = '// This snippet does nothing.\nvar i=2+2;\n';
      const snippet2Source = [
        '// This snippet creates a function that does nothing and returns it.',
        'function doesNothing() {',
        '  var i = 2+2;',
        '};',
        'doesNothing;',
        '',
      ].join('\n');
      const uiSourceCode1 = await createNamedSnippet('Snippet1', snippet1Source);
      const uiSourceCode2 = await createNamedSnippet('Snippet2', snippet2Source);

      await Snippets.ScriptSnippetFileSystem.evaluateScriptSnippet(uiSourceCode1);
      await Snippets.ScriptSnippetFileSystem.evaluateScriptSnippet(uiSourceCode2);

      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);
      assert.lengthOf(consoleModel.messages(), 2);
      assert.strictEqual(consoleModel.messages()[0].type, SDK.ConsoleModel.FrontendMessageType.Result);
      assert.strictEqual(consoleModel.messages()[0].url, 'snippet:///Snippet1');
      assert.strictEqual(consoleModel.messages()[0].scriptId, '7');
      assert.strictEqual((consoleModel.messages()[0].parameters?.[0] as SDK.RemoteObject.RemoteObject)?.type,
                         'undefined');

      assert.strictEqual(consoleModel.messages()[1].type, SDK.ConsoleModel.FrontendMessageType.Result);
      assert.strictEqual(consoleModel.messages()[1].url, 'snippet:///Snippet2');
      assert.strictEqual(consoleModel.messages()[1].scriptId, '8');
      assert.strictEqual((consoleModel.messages()[1].parameters?.[0] as SDK.RemoteObject.RemoteObject)?.description,
                         FUNCTION_DESCRIPTION);
    });

    it('uses the earliest scriptId from scriptsForSourceURL when re-evaluating a snippet', async () => {
      const uiSourceCode1 = await createNamedSnippet('Snippet1', '// This snippet does nothing.\nvar i=2+2;\n');

      await Snippets.ScriptSnippetFileSystem.evaluateScriptSnippet(uiSourceCode1);
      await Snippets.ScriptSnippetFileSystem.evaluateScriptSnippet(uiSourceCode1);

      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);
      assert.lengthOf(consoleModel.messages(), 2);
      assert.strictEqual(consoleModel.messages()[0].url, 'snippet:///Snippet1');
      assert.strictEqual(consoleModel.messages()[0].scriptId, '7');
      assert.strictEqual(consoleModel.messages()[1].url, 'snippet:///Snippet1');
      // DebuggerModel.scriptsForSourceURL() prepends newer scripts; evaluateScriptSnippet uses the last entry.
      assert.strictEqual(consoleModel.messages()[1].scriptId, '7');
      assert.strictEqual((consoleModel.messages()[1].parameters?.[0] as SDK.RemoteObject.RemoteObject)?.type,
                         'undefined');
    });
  });

  it('persists snippets in settings across SnippetFileSystem re-initialization', async () => {
    const snippetSource = '// This snippet does nothing.\nvar i=2+2;\n';
    const snippetsProject = Snippets.ScriptSnippetFileSystem.findSnippetsProject();
    const uiSourceCode = await snippetsProject.createFile(EmptyEncodedPathString, null, '');
    assert.exists(uiSourceCode);
    assert.isTrue(await renameSnippet(uiSourceCode, 'Snippet1'));
    uiSourceCode.setWorkingCopy(snippetSource);
    uiSourceCode.commitWorkingCopy();

    const savedSnippets = env.universe.settings.settingForTest('script-snippets').get();
    assert.deepEqual(savedSnippets, [{name: 'Snippet1', content: snippetSource}]);

    const restoredFileSystem = new Snippets.ScriptSnippetFileSystem.SnippetFileSystem();
    assert.deepEqual(restoredFileSystem.initialFilePaths(), ['Snippet1']);
    const restoredContent =
        await restoredFileSystem.requestFileContent('/Snippet1' as Platform.DevToolsPath.EncodedPathString);
    assert.isFalse(TextUtils.ContentData.ContentData.isError(restoredContent));
    assert.strictEqual(TextUtils.ContentData.ContentData.textOr(restoredContent, null), snippetSource);
  });

  it('supports Object.prototype property names such as toString and myfile.toString', async () => {
    const snippetsProject = Snippets.ScriptSnippetFileSystem.findSnippetsProject();
    const uiSourceCode1 = await snippetsProject.createFile(EmptyEncodedPathString, null, '');
    assert.exists(uiSourceCode1);
    assert.isTrue(await renameSnippet(uiSourceCode1, 'toString'));
    assert.strictEqual(uiSourceCode1.name(), 'toString');
    uiSourceCode1.setWorkingCopy('1 + 1');
    uiSourceCode1.commitWorkingCopy();
    assert.strictEqual(
        (await uiSourceCode1.requestContentData().then(TextUtils.ContentData.ContentData.asDeferredContent)).content,
        '1 + 1');
    assert.strictEqual(
        Persistence.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.tooltipForUISourceCode(uiSourceCode1),
        'Linked to /toString');

    const uiSourceCode2 = await snippetsProject.createFile(EmptyEncodedPathString, null, '');
    assert.exists(uiSourceCode2);
    assert.isTrue(await renameSnippet(uiSourceCode2, 'myfile.toString'));
    assert.strictEqual(uiSourceCode2.name(), 'myfile.toString');
    assert.strictEqual(
        Persistence.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.tooltipForUISourceCode(uiSourceCode2),
        'Linked to /myfile.toString');

    const progress = new Common.Progress.Progress();
    const matches = await snippetsProject.findFilesMatchingSearchRequest(
        new Workspace.SearchConfig.SearchConfig('1 + 1', true, false), [uiSourceCode1, uiSourceCode2], progress);
    assert.deepEqual(Array.from(matches.keys()).map(match => match.name()), ['toString']);
  });
});
