// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../core/common/common.js';
import * as Platform from '../../../core/platform/platform.js';
import * as SDK from '../../../core/sdk/sdk.js';
import {assertIsError, assertIsResult} from '../../../testing/AiAssistanceHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../../testing/TestUniverse.js';
import {createContentProviderUISourceCodes} from '../../../testing/UISourceCodeHelpers.js';
import * as Bindings from '../../bindings/bindings.js';
import * as Logs from '../../logs/logs.js';
import * as Workspace from '../../workspace/workspace.js';
import * as AiAssistance from '../ai_assistance.js';

const {urlString} = Platform.DevToolsPath;

describe('GetSourceContentTool', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  const exampleOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
  const exampleContext = {
    getOriginLock: (): AiAssistance.Tool.OriginLockState => ({status: 'ESTABLISHED_ORIGIN', origin: exampleOrigin}),
  };

  let tool: AiAssistance.GetSourceContent.GetSourceContentTool;
  let universe: TestUniverse;

  function createSource(content: string): {
    sourceId: number,
    uiSourceCode: Workspace.UISourceCode.UISourceCode,
  } {
    const {uiSourceCodes} = createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/script.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
          content,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });
    AiAssistance.ListSources.ListSourcesTool.getUISourceCodes({status: 'ESTABLISHED_ORIGIN', origin: exampleOrigin},
                                                              universe.workspace);
    const sourceId = AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.get(uiSourceCodes[0]);
    assert.isDefined(sourceId);
    return {sourceId, uiSourceCode: uiSourceCodes[0]};
  }

  beforeEach(() => {
    tool = new AiAssistance.GetSourceContent.GetSourceContentTool();
    AiAssistance.ListSources.ListSourcesTool.reset();

    universe = new TestUniverse();
    const {workspace, ignoreListManager, debuggerWorkspaceBinding, networkLog} = universe;

    sinon.stub(Workspace.Workspace.WorkspaceImpl, 'instance').returns(workspace);
    sinon.stub(Workspace.IgnoreListManager.IgnoreListManager, 'instance').returns(ignoreListManager);
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(debuggerWorkspaceBinding);
    sinon.stub(Logs.NetworkLog.NetworkLog, 'instance').returns(networkLog);
  });

  afterEach(() => {
    AiAssistance.ListSources.ListSourcesTool.reset();
  });

  it('retrieves and formats source content for matching origin and valid ID', async () => {
    const {uiSourceCodes} = createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/script.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
          content: 'console.log("hello");',
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    // Populate ID mapping by running ListSourcesTool scan.
    AiAssistance.ListSources.ListSourcesTool.getUISourceCodes(
        {status: 'ESTABLISHED_ORIGIN', origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')},
        universe.workspace);
    const sourceId = AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.get(uiSourceCodes[0])!;

    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({id: sourceId}, context);
    assertIsResult(response);
    assert.include(response.result.content, 'console.log("hello");');
  });

  it('emits SOURCE_FILE widget with the resolved UISourceCode', async () => {
    const {sourceId, uiSourceCode} = createSource('console.log("hello");');

    const response = await tool.handler({id: sourceId}, exampleContext);
    assertIsResult(response);
    assert.exists(response.widgets);
    const widget = response.widgets.find(w => w.name === 'SOURCE_FILE');
    assert.exists(widget, 'Expected a SOURCE_FILE widget');
    assert.strictEqual(widget.data.uiSourceCode, uiSourceCode);
  });

  it('returns error when file is not found', async () => {
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({id: 999}, context);
    assertIsError(response, 'Unable to find file.');
  });

  it('returns error when accessing cross-origin file', async () => {
    const {uiSourceCodes} = createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://another.com/script.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
          content: 'console.log("secret");',
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    AiAssistance.ListSources.ListSourcesTool.getUISourceCodes(
        {status: 'ESTABLISHED_ORIGIN', origin: SDK.SecurityOrigin.SecurityOrigin.create('https://another.com')},
        universe.workspace);
    const sourceId = AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.get(uiSourceCodes[0])!;

    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({id: sourceId}, context);
    assertIsError(response, 'Unable to find file.');
  });

  it('refuses to read cross-origin fetchable source-mapped file in a same-origin project without fetching content',
     async () => {
       const attackerOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://attacker.com');
       const {project, uiSourceCodes} = createContentProviderUISourceCodes({
         items: [
           {
             url: urlString`https://victim.example/api/account`,
             mimeType: 'application/json',
             resourceType: Common.ResourceType.resourceTypes.SourceMapScript,
             content: '{"secret":"token"}',
           },
         ],
         projectId: 'jsSourceMaps::target:https://attacker.com',
         projectType: Workspace.Workspace.projectTypes.Network,
         universe,
       });
       sinon.stub(project, 'securityOrigin').returns(attackerOrigin);
       const requestContentDataSpy = sinon.spy(uiSourceCodes[0], 'requestContentData');

       // Seed an ID directly since getUISourceCodes filters cross-origin files out.
       AiAssistance.ListSources.ListSourcesTool.idToUiSourceCode.set(1, uiSourceCodes[0]);

       const context = {
         getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
           status: 'ESTABLISHED_ORIGIN',
           origin: attackerOrigin,
         }),
       };

       const response = await tool.handler({id: 1}, context);
       assertIsError(response, 'Unable to find file.');
       sinon.assert.notCalled(requestContentDataSpy);
     });

  it('returns error when file content request fails', async () => {
    const {uiSourceCodes} = createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/script.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
          content: 'console.log("hello");',
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    // Stub requestContentData to return an error.
    sinon.stub(uiSourceCodes[0], 'requestContentData').resolves({error: 'Failed to load'});

    AiAssistance.ListSources.ListSourcesTool.getUISourceCodes(
        {status: 'ESTABLISHED_ORIGIN', origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')},
        universe.workspace);
    const sourceId = AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.get(uiSourceCodes[0])!;

    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({id: sourceId}, context);
    assertIsError(response, 'Failed to load file content: Failed to load');
  });

  it('appends a reload recovery hint when the resource was not cached', async () => {
    const {uiSourceCodes} = createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/index.html`,
          mimeType: 'text/html',
          resourceType: Common.ResourceType.resourceTypes.Document,
          content: '<html></html>',
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    sinon.stub(uiSourceCodes[0], 'requestContentData').resolves({
      error: 'Content unavailable. Resource was not cached',
    });

    AiAssistance.ListSources.ListSourcesTool.getUISourceCodes(
        {status: 'ESTABLISHED_ORIGIN', origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')},
        universe.workspace);
    const sourceId = AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.get(uiSourceCodes[0]);
    assert.isDefined(sourceId);

    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({id: sourceId}, context);
    assertIsError(
        response,
        'Failed to load file content: Content unavailable. Resource was not cached\n' +
            'Do not retry this file ID; DevTools did not capture its content (for example, because DevTools was opened after the page loaded). If its raw source is needed, ask the user to reload the page with DevTools open and try again.');
  });

  it('returns error for opaque origins', async () => {
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState =>
          ({status: 'ESTABLISHED_ORIGIN', origin: SDK.SecurityOrigin.SecurityOrigin.create('about:blank')}),
    };

    const response = await tool.handler({id: 1}, context);
    assertIsError(response, 'No origin available or not allowed.');
  });

  it('returns error when origin lock is not established', async () => {
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({status: 'UNINITIALIZED'}),
    };

    const response = await tool.handler({id: 1}, context);
    assertIsError(response, 'No origin established for this conversation.');
  });

  it('returns error when cross-origin navigation occurred during run', async () => {
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({status: 'BLOCKED_BY_NAVIGATION'}),
    };
    const response = await tool.handler({id: 1}, context);
    assertIsError(response, 'Cross-origin access blocked due to navigation.');
  });

  describe('long files', () => {
    it('reads the part of a long file that starts at the given offset', async () => {
      const {sourceId} = createSource('a'.repeat(5_000) + 'b'.repeat(20));

      const response = await tool.handler({id: sourceId, offset: 5_000}, exampleContext);
      assertIsResult(response);
      assert.include(response.result.content,
                     '```\n' +
                         'b'.repeat(20) + '\n```');
      assert.notInclude(response.result.content, 'aaaa');
      assert.notInclude(response.result.content, 'Content truncated');
    });

    it('returns a truncation notice with the next offset for the first part of a long file', async () => {
      const {sourceId} = createSource('a'.repeat(5_000) + 'b'.repeat(20));

      const response = await tool.handler({id: sourceId}, exampleContext);
      assertIsResult(response);
      assert.include(response.result.content,
                     'Content truncated: showing characters 0-5000 of 5020. The next part starts at offset 5000.');
    });

    it('returns error for an offset at or past the end of the file', async () => {
      const {sourceId} = createSource('console.log("hello");');

      const response = await tool.handler({id: sourceId, offset: 21}, exampleContext);
      assertIsError(response, 'Invalid offset 21. The file content has 21 characters.');
    });

    it('returns error for a negative offset', async () => {
      const {sourceId} = createSource('console.log("hello");');

      const response = await tool.handler({id: sourceId, offset: -1}, exampleContext);
      assertIsError(response, 'Invalid offset -1. The file content has 21 characters.');
    });

    describe('displayInfoFromArgs', () => {
      it('shows the offset in the action only when it is set', () => {
        assert.deepEqual(tool.displayInfoFromArgs({id: 1}).action, {kind: 'call', code: 'getSourceContent(1)'});
        assert.deepEqual(
            tool.displayInfoFromArgs({id: 1, offset: 10_000}).action,
            {kind: 'call', code: 'getSourceContent(1, 10000)'},
        );
      });

      it('names a listed file in the title', () => {
        const {sourceId} = createSource('console.log("hello");');

        assert.strictEqual(tool.displayInfoFromArgs({id: sourceId}).title, 'Reading script.js');
      });

      it('names a listed file and the offset in the title when an offset is set', () => {
        const {sourceId} = createSource('console.log("hello");');

        assert.strictEqual(tool.displayInfoFromArgs({id: sourceId, offset: 30_000}).title,
                           'Reading script.js (offset 30,000)');
      });

      it('omits the offset from the title when the offset is 0', () => {
        const {sourceId} = createSource('console.log("hello");');

        assert.strictEqual(tool.displayInfoFromArgs({id: sourceId, offset: 0}).title, 'Reading script.js');
      });

      it('uses a generic title for an id that listSources has not returned', () => {
        assert.strictEqual(tool.displayInfoFromArgs({id: 999}).title, 'Reading source content');
      });
    });

    it('pages a truncated FileContext directly without calling listSources', async () => {
      const {uiSourceCodes} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`https://example.com/script.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
            content: 'a'.repeat(5_000) + 'b'.repeat(20),
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        universe,
      });
      await uiSourceCodes[0].requestContentData();

      const fileContext = new AiAssistance.FileContext.FileContext(uiSourceCodes[0], universe.debuggerWorkspaceBinding);
      const promptDetails = await fileContext.getPromptDetails();
      if (promptDetails === null) {
        assert.fail('Expected non-null prompt details');
      }
      assert.include(promptDetails, '# Selected file\nFile ID: 1\n');
      assert.include(promptDetails, 'The next part starts at offset 5000.');

      const response = await tool.handler({id: 1, offset: 5_000}, exampleContext);
      assertIsResult(response);
      assert.include(response.result.content,
                     '```\n' +
                         'b'.repeat(20) + '\n```');
      assert.notInclude(response.result.content, 'Content truncated');
    });
  });
});
