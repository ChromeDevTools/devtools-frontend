// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {after, afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import type * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import type * as Protocol from '../../generated/protocol.js';
import {
  mockAidaClient,
} from '../../testing/AiAssistanceHelpers.js';
import {
  deinitializeGlobalVars,
  updateHostConfig,
} from '../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createNetworkRequest} from '../../testing/NetworkRequestHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {SnapshotTester} from '../../testing/SnapshotTester.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import * as Bindings from '../bindings/bindings.js';
import * as LHModel from '../lighthouse/lighthouse.js';
import * as Logs from '../logs/logs.js';
import * as NetworkTimeCalculator from '../network_time_calculator/network_time_calculator.js';
import * as Workspace from '../workspace/workspace.js';

import * as AiAssistance from './ai_assistance.js';

describe('AiConversation', () => {
  setupLocaleHooks();
  setupRuntimeHooks();

  after(async () => {
    await deinitializeGlobalVars();
  });

  let universe: TestUniverse;

  beforeEach(() => {
    AiAssistance.ListSources.ListSourcesTool.reset();
    universe = new TestUniverse();
    const {targetManager, workspace, settings, networkLog, ignoreListManager, debuggerWorkspaceBinding} = universe;

    sinon.stub(Workspace.Workspace.WorkspaceImpl, 'instance').returns(workspace);
    sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(targetManager);
    sinon.stub(Common.Settings.Settings, 'instance').returns(settings);
    sinon.stub(Logs.NetworkLog.NetworkLog, 'instance').returns(networkLog);
    sinon.stub(Workspace.IgnoreListManager.IgnoreListManager, 'instance').returns(ignoreListManager);
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(debuggerWorkspaceBinding);
  });

  afterEach(() => {
    AiAssistance.ListSources.ListSourcesTool.reset();
    LHModel.ReportOriginTracker.ReportOriginTracker.removeInstance();
  });

  it('should be able to switch agent type based on context', async () => {
    updateHostConfig({devToolsAiAssistanceContextSelectionAgent: {enabled: true}});

    const conversation =
        new AiAssistance.AiConversation.AiConversation({type: AiAssistance.AiHistoryStorage.ConversationType.STYLING});
    const networkRequest = new AiAssistance.RequestContext.RequestContext(
        createNetworkRequest(), new NetworkTimeCalculator.NetworkTransferTimeCalculator());

    conversation.setContext(networkRequest);

    assert(conversation.type === AiAssistance.AiHistoryStorage.ConversationType.NETWORK);
  });

  it('updates conversation type across context changes when devToolsAiV2Architecture is enabled', async () => {
    updateHostConfig({
      devToolsAiV2Architecture: {enabled: true},
    });

    const conversation =
        new AiAssistance.AiConversation.AiConversation({type: AiAssistance.AiHistoryStorage.ConversationType.NONE});

    const networkRequest = new AiAssistance.RequestContext.RequestContext(
        createNetworkRequest(), new NetworkTimeCalculator.NetworkTransferTimeCalculator());
    conversation.setContext(networkRequest);
    assert.strictEqual(conversation.type, AiAssistance.AiHistoryStorage.ConversationType.NETWORK);

    conversation.setContext(null);
    assert.strictEqual(conversation.type, AiAssistance.AiHistoryStorage.ConversationType.NONE);
  });

  it('resets context state when context is removed across conversation turns', async () => {
    updateHostConfig({
      devToolsAiV2Architecture: {enabled: true},
    });

    const origin = Platform.DevToolsPath.urlString`https://example.com`;
    const target = sinon.createStubInstance(SDK.Target.Target);
    target.inspectedURL.returns(Platform.DevToolsPath.urlString`${origin}/`);
    target.inspectedSecurityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create(origin));
    sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

    const listNetworkRequestsTool = AiAssistance.ToolRegistry.ToolRegistry.get('listNetworkRequests');
    assert.exists(listNetworkRequestsTool);
    const stub =
        sinon.stub(listNetworkRequestsTool, 'handler').resolves({result: 'id;type;method;url;status;duration;size'});

    const aidaClient = mockAidaClient([
      // Turn 1: Model automatically has network skill loaded and executes listNetworkRequests.
      [{
        explanation: 'Listing requests.',
        functionCalls: [{name: 'listNetworkRequests', args: {}}],
      }],
      [{
        explanation: 'Turn 1 done.',
      }],
      // Turn 2: Query with cleared context. Model calls listNetworkRequests again.
      [{
        explanation: 'Listing requests on turn 2.',
        functionCalls: [{name: 'listNetworkRequests', args: {}}],
      }],
      [{
        explanation: 'Turn 2 done.',
      }],
    ]);

    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      aidaClient,
    });

    const networkRequest = createNetworkRequest({
      url: Platform.DevToolsPath.urlString`https://example.com/test`,
      documentURL: Platform.DevToolsPath.urlString`https://example.com`,
    });
    sinon.stub(networkRequest, 'requestContentData')
        .resolves(new TextUtils.ContentData.ContentData('test content', false, 'text/plain'));
    const requestContext = new AiAssistance.RequestContext.RequestContext(
        networkRequest, new NetworkTimeCalculator.NetworkTransferTimeCalculator());

    // Turn 1: Query with active RequestContext.
    conversation.setContext(requestContext);
    await Array.fromAsync(conversation.run('turn 1'));
    assert.strictEqual(conversation.selectedContext, requestContext);
    assert.strictEqual(conversation.type, AiAssistance.AiHistoryStorage.ConversationType.NETWORK);
    sinon.assert.calledOnce(stub);

    // Turn 2: Query with cleared context.
    conversation.setContext(null);
    await Array.fromAsync(conversation.run('turn 2'));
    assert.isUndefined(conversation.selectedContext);
    assert.strictEqual(conversation.type, AiAssistance.AiHistoryStorage.ConversationType.NONE);
    sinon.assert.calledTwice(stub);
  });

  it('preserves activeSkills across context changes when devToolsAiV2Architecture is enabled', async () => {
    updateHostConfig({
      devToolsAiV2Architecture: {enabled: true},
    });

    const origin = Platform.DevToolsPath.urlString`https://example.com`;
    const target = sinon.createStubInstance(SDK.Target.Target);
    target.inspectedURL.returns(Platform.DevToolsPath.urlString`${origin}/`);
    target.inspectedSecurityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create(origin));
    sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

    const aidaClient = mockAidaClient([
      // Turn 1: Model loads 'network' skill.
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['network']}}],
      }],
      [{
        explanation: 'Loaded network skill.',
      }],
      // Turn 2: Response after context change.
      [{
        explanation: 'Second turn response.',
      }],
    ]);

    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      aidaClient,
    });

    // Turn 1: Load 'network' skill.
    await Array.fromAsync(conversation.run('load network skill'));

    // Context changes between turns.
    const networkRequest = createNetworkRequest({
      url: Platform.DevToolsPath.urlString`https://example.com/test`,
      documentURL: Platform.DevToolsPath.urlString`https://example.com`,
    });
    sinon.stub(networkRequest, 'requestContentData')
        .resolves(new TextUtils.ContentData.ContentData('test content', false, 'text/plain'));
    const requestContext = new AiAssistance.RequestContext.RequestContext(
        networkRequest, new NetworkTimeCalculator.NetworkTransferTimeCalculator());
    conversation.setContext(requestContext);

    // Turn 2: Query again.
    await Array.fromAsync(conversation.run('analyze'));

    // 'network' should remain active on the agent across context changes, so its tools are still available.
    const lastRequest = aidaClient.doConversation.lastCall.firstArg;
    const declaredTools = lastRequest.function_declarations?.map((d: {name: string}) => d.name) ?? [];
    assert.includeMembers(declaredTools, ['listNetworkRequests', 'getNetworkRequestDetails']);
    assert.notInclude(declaredTools, 'getStyles');
  });

  it('disables server-side logging when running with a context that disallows logging', async () => {
    updateHostConfig({
      devToolsAiV2Architecture: {enabled: true},
    });

    const origin = Platform.DevToolsPath.urlString`https://example.com`;
    const target = sinon.createStubInstance(SDK.Target.Target);
    target.inspectedURL.returns(Platform.DevToolsPath.urlString`${origin}/`);
    target.inspectedSecurityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create(origin));
    sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

    const aidaClient = mockAidaClient([
      [{explanation: 'Storage query response.'}],
    ]);

    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      aidaClient,
    });

    const cookieItem = new AiAssistance.StorageItem.CookieItem(origin, origin, 'session_id');
    const storageContext = new AiAssistance.StorageContext.StorageContext(cookieItem);
    conversation.setContext(storageContext);

    await Array.fromAsync(conversation.run('inspect cookie'));

    sinon.assert.calledOnce(aidaClient.doConversation);
    const request = aidaClient.doConversation.firstCall.firstArg;
    assert.isTrue(request.metadata?.disable_user_content_logging);
  });

  it('does not re-enable server-side logging across context transitions once disabled', async () => {
    updateHostConfig({
      devToolsAiV2Architecture: {enabled: true},
    });

    const origin = Platform.DevToolsPath.urlString`https://example.com`;
    const target = sinon.createStubInstance(SDK.Target.Target);
    target.inspectedURL.returns(Platform.DevToolsPath.urlString`${origin}/`);
    target.inspectedSecurityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create(origin));
    sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

    const aidaClient = mockAidaClient([
      [{explanation: 'Turn 1 storage response.'}],
      [{explanation: 'Turn 2 network response.'}],
    ]);

    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      aidaClient,
    });

    // Turn 1: Run with sensitive StorageContext that disallows logging.
    const cookieItem = new AiAssistance.StorageItem.CookieItem(origin, origin, 'session_id');
    const storageContext = new AiAssistance.StorageContext.StorageContext(cookieItem);
    conversation.setContext(storageContext);
    await Array.fromAsync(conversation.run('turn 1'));

    const turn1Request = aidaClient.doConversation.firstCall.firstArg;
    assert.isTrue(turn1Request.metadata?.disable_user_content_logging);

    // Turn 2: Switch to RequestContext which allows logging.
    const networkRequest = createNetworkRequest({
      url: Platform.DevToolsPath.urlString`https://example.com/test`,
      documentURL: Platform.DevToolsPath.urlString`https://example.com`,
    });
    sinon.stub(networkRequest, 'requestContentData')
        .resolves(new TextUtils.ContentData.ContentData('test content', false, 'text/plain'));
    const requestContext = new AiAssistance.RequestContext.RequestContext(
        networkRequest, new NetworkTimeCalculator.NetworkTransferTimeCalculator());
    conversation.setContext(requestContext);
    await Array.fromAsync(conversation.run('turn 2'));

    sinon.assert.calledTwice(aidaClient.doConversation);
    const turn2Request = aidaClient.doConversation.secondCall.firstArg;
    assert.isTrue(turn2Request.metadata?.disable_user_content_logging);
  });

  it('disables server-side logging when initialized with serverSideLoggingAllowed: false', async () => {
    updateHostConfig({
      devToolsAiV2Architecture: {enabled: true},
      aidaAvailability: {disallowLogging: false},
    });

    const aidaClient = mockAidaClient([
      [{explanation: 'Response.'}],
    ]);

    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      aidaClient,
      serverSideLoggingAllowed: false,
    });

    await Array.fromAsync(conversation.run('query'));

    sinon.assert.calledOnce(aidaClient.doConversation);
    assert.isTrue(aidaClient.doConversation.firstCall.firstArg.metadata?.disable_user_content_logging);
  });

  it('enforces global disallowLogging policy even when serverSideLoggingAllowed is true', async () => {
    updateHostConfig({
      devToolsAiV2Architecture: {enabled: true},
      aidaAvailability: {disallowLogging: true},
    });

    const aidaClient = mockAidaClient([
      [{explanation: 'Response.'}],
    ]);

    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      aidaClient,
      serverSideLoggingAllowed: true,
    });

    await Array.fromAsync(conversation.run('query'));

    sinon.assert.calledOnce(aidaClient.doConversation);
    assert.isTrue(aidaClient.doConversation.firstCall.firstArg.metadata?.disable_user_content_logging);
  });

  it('disables server-side logging after a V2 cookie tool call', async () => {
    updateHostConfig({
      devToolsAiV2Architecture: {enabled: true},
      aidaAvailability: {disallowLogging: false},
    });

    const url = Platform.DevToolsPath.urlString`https://example.com/`;
    const target = universe.createTarget({url});
    target.setInspectedURL(url);

    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['storage']}}],
      }],
      [{
        explanation: '',
        functionCalls: [{name: 'listCookies', args: {}}],
      }],
      [{explanation: 'Cookies listed.'}],
    ]);

    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      aidaClient,
    });
    assert.isTrue(conversation.serverSideLoggingAllowed);

    await Array.fromAsync(conversation.run('list cookies'));

    sinon.assert.callCount(aidaClient.doConversation, 3);
    assert.isFalse(aidaClient.doConversation.firstCall.firstArg.metadata?.disable_user_content_logging);
    assert.isFalse(aidaClient.doConversation.secondCall.firstArg.metadata?.disable_user_content_logging);
    assert.isTrue(aidaClient.doConversation.thirdCall.firstArg.metadata?.disable_user_content_logging);
    assert.isFalse(conversation.serverSideLoggingAllowed);
  });

  it('always disables server-side logging when restoring a historic conversation', () => {
    updateHostConfig({
      aidaAvailability: {disallowLogging: false},
    });

    const restored = AiAssistance.AiConversation.AiConversation.fromSerializedConversation({
      id: 'historic-id',
      type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
      history: [],
    });

    assert.isFalse(restored.serverSideLoggingAllowed);
  });

  it('keeps server-side logging disabled when started under disallowLogging: true', () => {
    updateHostConfig({
      aidaAvailability: {disallowLogging: true},
    });

    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
    });
    assert.isFalse(conversation.serverSideLoggingAllowed);

    updateHostConfig({
      aidaAvailability: {disallowLogging: false},
    });
    assert.isFalse(conversation.serverSideLoggingAllowed);
  });

  it('should be able to switch agent type when context is removed', async () => {
    updateHostConfig({devToolsAiAssistanceContextSelectionAgent: {enabled: true}});

    const conversation =
        new AiAssistance.AiConversation.AiConversation({type: AiAssistance.AiHistoryStorage.ConversationType.STYLING});

    conversation.setContext(null);

    assert(conversation.type === AiAssistance.AiHistoryStorage.ConversationType.NONE);
  });

  it('should update context when agent returns CONTEXT_CHANGE', async () => {
    updateHostConfig({devToolsAiAssistanceContextSelectionAgent: {enabled: true}});
    const origin = Platform.DevToolsPath.urlString`https://example.com`;
    const target = sinon.createStubInstance(SDK.Target.Target);
    target.inspectedURL.returns(Platform.DevToolsPath.urlString`${origin}/`);
    target.inspectedSecurityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create(origin));
    sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

    const workspace = universe.workspace;
    const project = {
      id: () => 'test-project',
      type: () => Workspace.Workspace.projectTypes.Network,
      uiSourceCodes: () => [file],
      fullDisplayName: () => 'script.js',
      mimeType: () => 'application/javascript',
    } as unknown as Workspace.Workspace.Project;
    const file = new Workspace.UISourceCode.UISourceCode(
        project, Platform.DevToolsPath.urlString`https://example.com/script.js`,
        Common.ResourceType.resourceTypes.Script);
    sinon.stub(workspace, 'projects').returns([project]);

    const nextId = AiAssistance.ContextSelectionAgent.ContextSelectionAgent.lastSourceId + 1;
    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      data: [],
      id: 'test-id',
      isReadOnly: false,
      aidaClient: mockAidaClient([
        [{
          functionCalls: [{
            name: 'selectSourceFile',
            args: {
              id: nextId,
            },
          }],
          explanation: '',
        }],
        [{explanation: 'Done'}],
      ]),
    });

    await Array.fromAsync(conversation.run('test'));

    assert.exists(conversation.selectedContext);
    assert.instanceOf(conversation.selectedContext, AiAssistance.FileContext.FileContext);
  });

  it('should yield UserQuery when run is called', async () => {
    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      data: [],
      id: 'test-id',
      isReadOnly: false,
      aidaClient: mockAidaClient([
        [{explanation: 'Answer'}],
      ]),
    });

    const result = await Array.fromAsync(conversation.run('test query'));

    assert.deepEqual(result[0], {
      type: AiAssistance.AiAgent.ResponseType.USER_QUERY,
      query: 'test query',
      imageId: undefined,
      imageInput: undefined,
    });
  });

  it('should add UserQuery to history when run is called', async () => {
    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      data: [],
      id: 'test-id',
      isReadOnly: false,
      aidaClient: mockAidaClient([
        [{explanation: 'Answer'}],
      ]),
    });

    await Array.fromAsync(conversation.run('test query'));

    assert.deepEqual(conversation.history[0], {
      type: AiAssistance.AiAgent.ResponseType.USER_QUERY,
      query: 'test query',
      imageId: undefined,
      imageInput: undefined,
    });
  });

  it('should update conversation origin when agent returns CONTEXT_CHANGE', async () => {
    updateHostConfig({devToolsAiAssistanceContextSelectionAgent: {enabled: true}});

    const originUrl = Platform.DevToolsPath.urlString`https://example.com`;
    const target = sinon.createStubInstance(SDK.Target.Target);
    target.inspectedURL.returns(Platform.DevToolsPath.urlString`${originUrl}/`);
    target.inspectedSecurityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create(originUrl));
    sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

    const aidaClient = mockAidaClient([
      [
        {
          explanation: '',
          functionCalls: [{
            name: 'selectNetworkRequest',
            args: {id: 'requestId-0'},
          }],
        },
      ],
      [
        {
          explanation: 'Done',
        },
      ],
    ]);

    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      data: [],
      id: 'test-id',
      isReadOnly: false,
      aidaClient,
    });

    const networkRequest = createNetworkRequest({
      requestId: 'requestId-0',
      url: Platform.DevToolsPath.urlString`https://example.com/test`,
      documentURL: Platform.DevToolsPath.urlString`https://example.com`,
    });
    const contentData = new TextUtils.ContentData.ContentData('test content', false, 'text/plain');
    sinon.stub(networkRequest, 'requestContentData').resolves(contentData);
    sinon.stub(universe.networkLog, 'requests').returns([networkRequest]);

    const initialOrigin = conversation.origin;
    assert.isUndefined(initialOrigin);

    await Array.fromAsync(conversation.run('test query'));

    const origin = conversation.origin;
    assert.isOk(origin);
    assert.isTrue(origin.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')));
  });

  it('does not leak network requests or lock origin when primary page origin is undefined (uncommitted navigation)',
     async () => {
       updateHostConfig({devToolsAiAssistanceContextSelectionAgent: {enabled: true}});

       const target = sinon.createStubInstance(SDK.Target.Target);
       target.inspectedURL.returns(Platform.DevToolsPath.EmptyUrlString);
       sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

       const networkRequest = createNetworkRequest({
         requestId: 'requestId-0',
         url: Platform.DevToolsPath.urlString`https://idp.example/auth?saml_assertion=secret`,
         documentURL: Platform.DevToolsPath.urlString`https://idp.example/login`,
       });
       sinon.stub(universe.networkLog, 'requests').returns([networkRequest]);

       const aidaClient = mockAidaClient([
         [{
           explanation: '',
           functionCalls: [{name: 'listNetworkRequests', args: {}}],
         }],
         [{
           explanation: '',
           functionCalls: [{name: 'selectNetworkRequest', args: {id: 'requestId-0'}}],
         }],
         [{explanation: 'Done'}],
       ]);

       const conversation = new AiAssistance.AiConversation.AiConversation({
         type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
         data: [],
         id: 'test-id',
         isReadOnly: false,
         aidaClient,
       });

       await Array.fromAsync(conversation.run('what requests are slow?'));

       assert.isUndefined(conversation.origin);
       assert.isUndefined(conversation.selectedContext);

       const listCall = aidaClient.doConversation.getCall(1).firstArg;
       const listPart = listCall.current_message.parts[0];
       assert(listPart && 'functionResponse' in listPart);
       assert.deepEqual(listPart.functionResponse.response, {
         error: 'No requests recorded by DevTools',
         widgets: undefined,
       });

       const selectCall = aidaClient.doConversation.getCall(2).firstArg;
       const selectPart = selectCall.current_message.parts[0];
       assert(selectPart && 'functionResponse' in selectPart);
       assert.deepEqual(selectPart.functionResponse.response, {
         error: 'No request found',
         widgets: undefined,
       });
     });

  it('should forward history to the new agent when switching agents', async () => {
    updateHostConfig({devToolsAiAssistanceContextSelectionAgent: {enabled: true}});

    const originUrl = Platform.DevToolsPath.urlString`https://example.com`;
    const target = sinon.createStubInstance(SDK.Target.Target);
    target.inspectedURL.returns(Platform.DevToolsPath.urlString`${originUrl}/`);
    target.inspectedSecurityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create(originUrl));
    sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

    function hasFunctionCalls(request: Host.AidaClient.DoConversationRequest): boolean {
      return request.historical_contexts?.some(history => {
        return history.parts.some(part => 'functionCall' in part || 'functionResponse' in part);
      }) ??
          false;
    }

    const aidaClient = mockAidaClient([
      [
        {
          explanation: '',
          functionCalls: [{
            name: 'selectNetworkRequest',
            args: {id: 'requestId-0'},
          }],
        },
      ],
      [
        {
          explanation: 'Works 1',
        },
      ],
      [
        {
          explanation: 'Works 2',
        },
      ],
      [
        {
          explanation: 'Works 3',
        },
      ],
    ]);

    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      data: [],
      id: 'test-id',
      isReadOnly: false,
      aidaClient,
    });
    const networkRequest = createNetworkRequest({
      requestId: 'requestId-0',
      url: Platform.DevToolsPath.urlString`https://example.com`,
      documentURL: Platform.DevToolsPath.urlString`https://example.com`,
    });
    sinon.stub(networkRequest, 'requestContentData')
        .resolves(new TextUtils.ContentData.ContentData('test content', false, 'text/plain'));

    sinon.stub(universe.networkLog, 'requests').returns([networkRequest]);

    await Array.fromAsync(conversation.run('test query 1'));
    // Called two time as we pass the convestation to the new agent.
    assert.lengthOf(aidaClient.doConversation.getCalls(), 2);
    const firstRequest = aidaClient.doConversation.getCall(1).firstArg;
    assert.isFalse(hasFunctionCalls(firstRequest));
    assert.lengthOf(firstRequest.historical_contexts ?? [], 1);

    await Array.fromAsync(conversation.run('test query 1'));
    assert.lengthOf(aidaClient.doConversation.getCalls(), 3);
    const secondRequest = aidaClient.doConversation.getCall(1).firstArg;
    assert.isFalse(hasFunctionCalls(secondRequest));
    assert.lengthOf(secondRequest.historical_contexts ?? [], 1);

    conversation.setContext(new AiAssistance.RequestContext.RequestContext(
        networkRequest, new NetworkTimeCalculator.NetworkTransferTimeCalculator()));

    await Array.fromAsync(conversation.run('test query 2'));
    assert.lengthOf(aidaClient.doConversation.getCalls(), 4);
    const thirdRequest = aidaClient.doConversation.getCall(2).firstArg;
    assert.isFalse(hasFunctionCalls(thirdRequest));
    assert.lengthOf(thirdRequest.historical_contexts ?? [], 3);
  });

  it('filters network requests by security origin', async () => {
    updateHostConfig({devToolsAiAssistanceContextSelectionAgent: {enabled: true}});

    const origin = Platform.DevToolsPath.urlString`https://example.com`;
    const otherOrigin = Platform.DevToolsPath.urlString`https://other.com`;

    const target = sinon.createStubInstance(SDK.Target.Target);
    target.inspectedURL.returns(Platform.DevToolsPath.urlString`${origin}/`);
    target.inspectedSecurityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create(origin));
    sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

    const sameOriginRequest = createNetworkRequest({
      requestId: 'requestId1',
      url: `${origin}/foo`,
      documentURL: `${origin}/foo`,
      statusCode: 200,
    });
    sameOriginRequest.setIssueTime(0, 0);
    sameOriginRequest.endTime = 1;

    const crossOriginRequest = createNetworkRequest({
      requestId: 'requestId2',
      url: `${otherOrigin}/bar`,
      documentURL: `${otherOrigin}/bar`,
      statusCode: 200,
    });
    crossOriginRequest.setIssueTime(0, 0);
    crossOriginRequest.endTime = 1;

    const networkLog = universe.networkLog;
    sinon.stub(networkLog, 'requests').returns([sameOriginRequest, crossOriginRequest]);

    const aidaClient = mockAidaClient([
      [{
        functionCalls: [{
          name: 'listNetworkRequests',
          args: {},
        }],
        explanation: '',
      }],
      [{explanation: 'Done'}],
    ]);
    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      data: [],
      id: 'test-id',
      isReadOnly: false,
      aidaClient,
    });

    await Array.fromAsync(conversation.run('test'));

    const requestToAida = aidaClient.doConversation.getCall(1).firstArg;
    const part = requestToAida.current_message.parts[0];

    assert(part && 'functionResponse' in part, 'Expected functionResponse part');
    assert.strictEqual(part.functionResponse.name, 'listNetworkRequests');
    assert.deepEqual(part.functionResponse.response.result, [
      {
        id: 'requestId1',
        url: `${origin}/foo`,
        statusCode: 200,
        duration: '1\xA0s',
        transferSize: '0.0\xA0kB',
      },
    ]);
  });

  it('locks the origin when listNetworkRequests is called', async () => {
    updateHostConfig({devToolsAiAssistanceContextSelectionAgent: {enabled: true}});

    const origin = Platform.DevToolsPath.urlString`https://example.com`;
    const otherOrigin = Platform.DevToolsPath.urlString`https://other.com`;

    const target = sinon.createStubInstance(SDK.Target.Target);
    target.inspectedURL.returns(Platform.DevToolsPath.urlString`${origin}/`);
    target.inspectedSecurityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create(origin));
    sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

    const request1 = createNetworkRequest({
      requestId: 'requestId1',
      url: `${origin}/foo`,
      documentURL: `${origin}/foo`,
      statusCode: 200,
    });
    request1.setIssueTime(0, 0);
    request1.endTime = 1;

    const networkLog = universe.networkLog;
    const requestsStub = sinon.stub(networkLog, 'requests').returns([request1]);

    const aidaClient = mockAidaClient([
      [{
        functionCalls: [{
          name: 'listNetworkRequests',
          args: {},
        }],
        explanation: '',
      }],
      [{explanation: 'Done'}],
      [{
        functionCalls: [{
          name: 'listNetworkRequests',
          args: {},
        }],
        explanation: '',
      }],
      [{explanation: 'Done2'}],
    ]);
    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      data: [],
      id: 'test-id',
      isReadOnly: false,
      aidaClient,
    });

    await Array.fromAsync(conversation.run('test'));

    target.inspectedURL.returns(Platform.DevToolsPath.urlString`${otherOrigin}/`);

    const request2 = createNetworkRequest({
      requestId: 'requestId2',
      url: `${otherOrigin}/bar`,
      documentURL: `${otherOrigin}/bar`,
      statusCode: 200,
    });
    request2.setIssueTime(0, 0);
    request2.endTime = 1;
    requestsStub.returns([request2]);

    await Array.fromAsync(conversation.run('test2'));

    const requestToAida = aidaClient.doConversation.getCall(3).firstArg;
    const part = requestToAida.current_message.parts[0];

    assert(part && 'functionResponse' in part, 'Expected functionResponse part');
    assert.strictEqual(part.functionResponse.name, 'listNetworkRequests');
    assert.deepEqual(part.functionResponse.response, {
      error: 'No requests showing with origin https://example.com. Tell the user to start a new chat',
      widgets: undefined,
    });
  });

  it('should correctly serialize history by removing non-serializable data', async () => {
    const conversation =
        new AiAssistance.AiConversation.AiConversation({type: AiAssistance.AiHistoryStorage.ConversationType.STYLING});

    const userQuery: AiAssistance.AiAgent.UserQuery = {
      type: AiAssistance.AiAgent.ResponseType.USER_QUERY,
      query: 'test query',
      imageId: 'test-image-id',
      imageInput: {inlineData: {data: 'base64', mimeType: 'image/png'}},
    };

    const contextResponse: AiAssistance.AiAgent.ContextResponse = {
      type: AiAssistance.AiAgent.ResponseType.CONTEXT,
      details: [{title: 'Detail', text: 'Text'}],
      autoLearnedSkills: ['styling'],
      widgets: [{
        name: 'DOM_TREE',
        data: {
          root: {} as SDK.DOMModel.DOMNodeSnapshot,
          title: 'Title' as Platform.UIString.LocalizedString,
          accessibleRevealLabel: 'Label' as Platform.UIString.LocalizedString,
        },
      }],
    };

    const actionResponse: AiAssistance.AiAgent.ActionResponse = {
      type: AiAssistance.AiAgent.ResponseType.ACTION,
      action: {kind: 'call', code: 'code'},
      output: 'output',
      canceled: false,
      loadedSkills: ['styling'],
      autoApproved: true,
      widgets: [{
        name: 'COMPUTED_STYLES',
        data: {
          computedStyles: new Map(),
          backendNodeId: 0 as Protocol.DOM.BackendNodeId,
          matchedCascade: {} as SDK.CSSMatchedStyles.CSSMatchedStyles,
          properties: [],
        },
      }],
    };

    const sideEffectResponse: AiAssistance.AiAgent.SideEffectResponse = {
      type: AiAssistance.AiAgent.ResponseType.SIDE_EFFECT,
      description: 'Side effect',
      confirm: () => {},
    };

    conversation.history.push(userQuery, contextResponse, actionResponse, sideEffectResponse);

    const serialized = conversation.serialize();

    assert.lengthOf(serialized.history, 4);

    // UserQuery should have imageInput removed
    assert.strictEqual(serialized.history[0].type, AiAssistance.AiAgent.ResponseType.USER_QUERY);
    assert.isUndefined((serialized.history[0] as AiAssistance.AiAgent.UserQuery).imageInput);
    assert.strictEqual((serialized.history[0] as AiAssistance.AiAgent.UserQuery).imageId, 'test-image-id');

    // ContextResponse should have widgets and autoLearnedSkills removed.
    const serializedContext = serialized.history[1];
    assert(serializedContext.type === AiAssistance.AiAgent.ResponseType.CONTEXT);
    assert.isUndefined(serializedContext.widgets);
    assert.isUndefined(serializedContext.autoLearnedSkills);

    // ActionResponse should have widgets, loadedSkills, and autoApproved removed.
    const serializedAction = serialized.history[2];
    assert(serializedAction.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.isUndefined(serializedAction.widgets);
    assert.isUndefined(serializedAction.loadedSkills);
    assert.isUndefined(serializedAction.autoApproved);
  });

  it('strips validationUrl from serialized error history entry', () => {
    const conversation =
        new AiAssistance.AiConversation.AiConversation({type: AiAssistance.AiHistoryStorage.ConversationType.STYLING});

    const errorResponse: AiAssistance.AiAgent.ErrorResponse = {
      type: AiAssistance.AiAgent.ResponseType.ERROR,
      error: AiAssistance.AiAgent.ErrorType.VALIDATION_REQUIRED,
      validationUrl: Platform.DevToolsPath.urlString`https://accounts.google.com/v`,
    };
    conversation.history.push(errorResponse);

    const serialized = conversation.serialize();

    assert.lengthOf(serialized.history, 1);
    const serializedError = serialized.history[0];
    assert(serializedError.type === AiAssistance.AiAgent.ResponseType.ERROR);
    assert.strictEqual(serializedError.error, AiAssistance.AiAgent.ErrorType.VALIDATION_REQUIRED);
    assert.isUndefined(serializedError.validationUrl);
  });

  it('redacts action outputs of tools annotated with REDACT_FROM_HISTORY', () => {
    const conversation =
        new AiAssistance.AiConversation.AiConversation({type: AiAssistance.AiHistoryStorage.ConversationType.STYLING});

    const dummyTool = {
      name: 'dummyTool' as AiAssistance.Tool.ToolName,
      annotations: [AiAssistance.Tool.ToolAnnotation.REDACT_FROM_HISTORY],
    } as unknown as AiAssistance.Tool.Tool;
    sinon.stub(AiAssistance.ToolRegistry.ToolRegistry, 'get').withArgs('dummyTool').returns(dummyTool);

    const actionResponseWithRedaction: AiAssistance.AiAgent.ActionResponse = {
      type: AiAssistance.AiAgent.ResponseType.ACTION,
      action: {kind: 'call', code: 'code'},
      output: 'secret storage value',
      canceled: false,
      toolName: 'dummyTool',
    };

    const actionResponseWithoutRedaction: AiAssistance.AiAgent.ActionResponse = {
      type: AiAssistance.AiAgent.ResponseType.ACTION,
      action: {kind: 'call', code: 'code'},
      output: 'normal output',
      canceled: false,
      toolName: 'otherTool',
    };

    conversation.history.push(actionResponseWithRedaction, actionResponseWithoutRedaction);

    const serialized = conversation.serialize();

    assert.lengthOf(serialized.history, 2);

    assert.strictEqual(serialized.history[0].type, AiAssistance.AiAgent.ResponseType.ACTION);
    assert.strictEqual((serialized.history[0] as AiAssistance.AiAgent.ActionResponse).output, '<redacted>');

    assert.strictEqual(serialized.history[1].type, AiAssistance.AiAgent.ResponseType.ACTION);
    assert.strictEqual((serialized.history[1] as AiAssistance.AiAgent.ActionResponse).output, 'normal output');
  });

  it('maps the `code` field of stored actions to `action`', () => {
    const action = {
      type: AiAssistance.AiAgent.ResponseType.ACTION,
      code: 'getCookieValues(["session"])',
      output: 'value',
      canceled: false,
    } as unknown as AiAssistance.AiAgent.ActionResponse;

    const conversation = AiAssistance.AiConversation.AiConversation.fromSerializedConversation({
      id: 'id',
      type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
      history: [action],
    });

    assert.deepEqual(conversation.history, [{
                       type: AiAssistance.AiAgent.ResponseType.ACTION,
                       action: {kind: 'call', code: 'getCookieValues(["session"])'},
                       output: 'value',
                       canceled: false,
                     }]);
  });

  it('normalizes string `action` fields of stored actions to `StepAction`', () => {
    const action = {
      type: AiAssistance.AiAgent.ResponseType.ACTION,
      action: 'getStyles()',
      output: 'value',
      canceled: false,
    } as unknown as AiAssistance.AiAgent.ActionResponse;

    const conversation = AiAssistance.AiConversation.AiConversation.fromSerializedConversation({
      id: 'id',
      type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
      history: [action],
    });

    assert.deepEqual(conversation.history, [{
                       type: AiAssistance.AiAgent.ResponseType.ACTION,
                       action: {kind: 'call', code: 'getStyles()'},
                       output: 'value',
                       canceled: false,
                     }]);
  });

  async function testNavigationDuringRun({
    navigationUrl,
    expectBlocked,
    initialUrl = Platform.DevToolsPath.urlString`https://example.com/`,
  }: {
    navigationUrl: Platform.DevToolsPath.UrlString,
    expectBlocked: boolean,
    initialUrl?: Platform.DevToolsPath.UrlString,
  }) {
    updateHostConfig({devToolsAiAssistanceContextSelectionAgent: {enabled: true}});

    const origin = Platform.DevToolsPath.urlString`https://example.com`;

    const target = universe.createTarget({url: initialUrl});
    target.setInspectedURL(initialUrl);

    const request = createNetworkRequest({
      requestId: 'requestId1',
      url: `${origin}/foo`,
      documentURL: `${origin}/foo`,
      statusCode: 200,
    });
    request.setIssueTime(0, 0);
    request.endTime = 1;

    const networkLog = universe.networkLog;
    sinon.stub(networkLog, 'requests').returns([request]);

    const aidaClient = mockAidaClient([
      [{
        functionCalls: [{
          name: 'listNetworkRequests',
          args: {},
        }],
        explanation: '',
      }],
      [{explanation: 'Done'}],
    ]);
    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      data: [],
      id: 'test-id',
      isReadOnly: false,
      aidaClient,
    });

    const generator = conversation.run('test');

    // First yield should be the UserQuery
    const firstYield = await generator.next();
    assert.strictEqual(firstYield.value?.type, AiAssistance.AiAgent.ResponseType.USER_QUERY);

    // Simulate navigation BEFORE the tool call is processed
    target.setInspectedURL(navigationUrl);
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.PrimaryPageChanged, {
      frame: {
        resourceTreeModel: () => resourceTreeModel,
        unreachableUrl: () => '',
        url: navigationUrl,
        securityOrigin: () => SDK.SecurityOrigin.SecurityOrigin.create(navigationUrl),
        backForwardCacheDetails: {restoredFromCache: undefined, explanations: []},
      } as unknown as SDK.ResourceTreeModel.ResourceTreeFrame,
      type: SDK.ResourceTreeModel.PrimaryPageChangeType.NAVIGATION,
    });

    // Continue running the generator to completion
    const results = [];
    for await (const result of generator) {
      results.push(result);
    }

    const errorResult = results.find(r => r.type === AiAssistance.AiAgent.ResponseType.ERROR);
    if (expectBlocked) {
      assert.exists(errorResult);
      assert.strictEqual(errorResult.error, AiAssistance.AiAgent.ErrorType.CROSS_ORIGIN);
      sinon.assert.callCount(aidaClient.doConversation, 1);
    } else {
      assert.isUndefined(errorResult);
      sinon.assert.callCount(aidaClient.doConversation, 2);
    }
  }

  it('blocks tool calls if navigation occurs during the run', async () => {
    const otherOrigin = Platform.DevToolsPath.urlString`https://other.com`;
    await testNavigationDuringRun({
      navigationUrl: Platform.DevToolsPath.urlString`${otherOrigin}/`,
      expectBlocked: true,
    });
  });

  it('blocks tool calls if navigation occurs between different file:// URLs during run', async () => {
    await testNavigationDuringRun({
      initialUrl: Platform.DevToolsPath.urlString`file:///home/user/Downloads/attacker.html`,
      navigationUrl: Platform.DevToolsPath.urlString`file:///home/user/.ssh/config`,
      expectBlocked: true,
    });
  });

  it('blocks tool calls if navigation occurs between local files in the same directory during run', async () => {
    await testNavigationDuringRun({
      initialUrl: Platform.DevToolsPath.urlString`file:///Users/dev/site/index.html`,
      navigationUrl: Platform.DevToolsPath.urlString`file:///Users/dev/site/about.html`,
      expectBlocked: true,
    });
  });

  it('does NOT block tool calls if navigation occurs to the same file:// URL during run', async () => {
    await testNavigationDuringRun({
      initialUrl: Platform.DevToolsPath.urlString`file:///home/user/app.html`,
      navigationUrl: Platform.DevToolsPath.urlString`file:///home/user/app.html#section2`,
      expectBlocked: false,
    });
  });

  it('does not block tool calls if navigation occurs to a different path on the same https:// origin', async () => {
    await testNavigationDuringRun({
      initialUrl: Platform.DevToolsPath.urlString`https://example.com/page1.html`,
      navigationUrl: Platform.DevToolsPath.urlString`https://example.com/page2.html`,
      expectBlocked: false,
    });
  });

  it('blocks tool calls if navigation occurs between opaque blob:null URLs during run', async () => {
    await testNavigationDuringRun({
      initialUrl: Platform.DevToolsPath.urlString`blob:null/11111111-1111-1111-1111-111111111111`,
      navigationUrl: Platform.DevToolsPath.urlString`blob:null/22222222-2222-2222-2222-222222222222`,
      expectBlocked: true,
    });
  });

  it('does NOT block tool calls if navigation is to about:blank', async () => {
    await testNavigationDuringRun({
      navigationUrl: Platform.DevToolsPath.urlString`about:blank`,
      expectBlocked: false,
    });
  });

  it('blocks tool calls if navigation is to about:flags', async () => {
    await testNavigationDuringRun({
      navigationUrl: Platform.DevToolsPath.urlString`about:flags`,
      expectBlocked: true,
    });
  });

  it('blocks tool calls if navigation occurs to an empty URL during run', async () => {
    await testNavigationDuringRun({
      navigationUrl: Platform.DevToolsPath.EmptyUrlString,
      expectBlocked: true,
    });
  });

  it('does NOT block tool calls if navigation is to chrome://terms', async () => {
    await testNavigationDuringRun({
      navigationUrl: Platform.DevToolsPath.urlString`chrome://terms`,
      expectBlocked: false,
    });
  });

  it('should throw an error when starting a conversation with an opaque origin', async () => {
    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
    });

    class OpaqueContext extends AiAssistance.AiAgent.ConversationContext<unknown> {
      override readonly jslogContext = 'ai-context-dom-node' as const;
      override getOrigin(): SDK.SecurityOrigin.SecurityOrigin {
        return SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
      }
      override getItem(): unknown {
        return null;
      }
      override getTitle(): string {
        return 'Opaque';
      }
    }

    conversation.setContext(new OpaqueContext());

    try {
      await Array.fromAsync(conversation.run('test'));
      assert.fail('Error was not thrown');
    } catch (err) {
      assert.instanceOf(err, Error);
      assert.strictEqual(err.message, 'cross-origin context data should not be included');
    }
  });

  it('should clear history when transitioning from storage to different agent', async () => {
    updateHostConfig({devToolsAiAssistanceContextSelectionAgent: {enabled: true}});

    const aidaClient = mockAidaClient([
      [{explanation: 'Storage analysis'}],
      [{explanation: 'Network analysis'}],
    ]);

    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.STORAGE,
      data: [],
      id: 'test-id',
      isReadOnly: false,
      aidaClient,
    });

    await Array.fromAsync(conversation.run('test storage query'));
    assert.lengthOf(aidaClient.doConversation.getCalls(), 1);

    const networkRequest = createNetworkRequest({
      url: Platform.DevToolsPath.urlString`https://example.com`,
      documentURL: Platform.DevToolsPath.urlString`https://example.com`,
    });
    sinon.stub(networkRequest, 'requestContentData')
        .resolves(new TextUtils.ContentData.ContentData('test content', false, 'text/plain'));
    sinon.stub(universe.networkLog, 'requests').returns([networkRequest]);

    conversation.setContext(new AiAssistance.RequestContext.RequestContext(
        networkRequest, new NetworkTimeCalculator.NetworkTransferTimeCalculator()));

    await Array.fromAsync(conversation.run('test network query'));
    assert.lengthOf(aidaClient.doConversation.getCalls(), 2);
    const secondRequest = aidaClient.doConversation.getCall(1).firstArg;
    assert.isEmpty(secondRequest.historical_contexts ?? []);
  });

  describe('getOriginLock', () => {
    function assertOriginIsEstablished(
        state: AiAssistance.Tool.OriginLockState,
        ): asserts state is {status: 'ESTABLISHED_ORIGIN', origin: SDK.SecurityOrigin.SecurityOrigin} {
      assert.strictEqual(state.status, 'ESTABLISHED_ORIGIN');
    }

    it('returns uninitialized when no target or inspected URL exists', () => {
      sinon.stub(universe.targetManager, 'primaryPageTarget').returns(null);
      const conversation = new AiAssistance.AiConversation.AiConversation({
        type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      });

      const lockState = conversation.getOriginLock();
      assert.deepEqual(lockState, {status: 'UNINITIALIZED'});
    });

    it('returns locked with the primary page origin when available', () => {
      const target = sinon.createStubInstance(SDK.Target.Target);
      target.inspectedURL.returns(Platform.DevToolsPath.urlString`https://example.com/`);
      sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

      const conversation = new AiAssistance.AiConversation.AiConversation({
        type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      });

      const lockState = conversation.getOriginLock();
      assertOriginIsEstablished(lockState);
      assert.isTrue(lockState.origin.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')));
    });

    it('returns blocked when navigation occurred during a run', async () => {
      const origin = Platform.DevToolsPath.urlString`https://example.com`;
      const target = universe.createTarget({url: Platform.DevToolsPath.urlString`${origin}/`});
      target.setInspectedURL(Platform.DevToolsPath.urlString`${origin}/`);
      sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

      const aidaClient = mockAidaClient([
        [{
          functionCalls: [{
            name: 'listNetworkRequests',
            args: {},
          }],
          explanation: '',
        }],
        [{explanation: 'Done.'}],
      ]);

      const conversation = new AiAssistance.AiConversation.AiConversation({
        type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
        data: [],
        id: 'test-id',
        isReadOnly: false,
        aidaClient,
      });

      const generator = conversation.run('test');
      await generator.next();

      const newOrigin = Platform.DevToolsPath.urlString`https://other.com/`;
      target.setInspectedURL(newOrigin);
      const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(resourceTreeModel);
      const mockFrame = sinon.createStubInstance(SDK.ResourceTreeModel.ResourceTreeFrame);
      mockFrame.resourceTreeModel.returns(resourceTreeModel);
      mockFrame.unreachableUrl.returns(Platform.DevToolsPath.EmptyUrlString);
      sinon.stub(mockFrame, 'url').value(newOrigin);
      mockFrame.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create(newOrigin));
      mockFrame.backForwardCacheDetails = {restoredFromCache: undefined, explanations: []};
      resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.PrimaryPageChanged, {
        frame: mockFrame,
        type: SDK.ResourceTreeModel.PrimaryPageChangeType.NAVIGATION,
      });

      const capturedLockState = conversation.getOriginLock();
      assert.deepEqual(capturedLockState, {status: 'BLOCKED_BY_NAVIGATION'});

      // Consume remaining generator items to complete cleanup.
      await Array.fromAsync(generator);
    });

    it('ignores PrimaryPageChanged events from non-primary page targets', async () => {
      const origin = Platform.DevToolsPath.urlString`https://example.com`;
      const primaryTarget = universe.createTarget({url: Platform.DevToolsPath.urlString`${origin}/`});
      primaryTarget.setInspectedURL(Platform.DevToolsPath.urlString`${origin}/`);
      sinon.stub(universe.targetManager, 'primaryPageTarget').returns(primaryTarget);

      const auxiliaryTarget = universe.createTarget({url: Platform.DevToolsPath.urlString`https://auxiliary.com/`});

      const aidaClient = mockAidaClient([
        [{
          functionCalls: [{
            name: 'listNetworkRequests',
            args: {},
          }],
          explanation: '',
        }],
        [{explanation: 'Done.'}],
      ]);

      const conversation = new AiAssistance.AiConversation.AiConversation({
        type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
        data: [],
        id: 'test-id',
        isReadOnly: false,
        aidaClient,
      });

      const generator = conversation.run('test');
      await generator.next();

      const auxOrigin = Platform.DevToolsPath.urlString`https://auxiliary-other.com/`;
      const auxResourceTreeModel = auxiliaryTarget.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(auxResourceTreeModel);
      const mockAuxFrame = sinon.createStubInstance(SDK.ResourceTreeModel.ResourceTreeFrame);
      mockAuxFrame.resourceTreeModel.returns(auxResourceTreeModel);
      mockAuxFrame.unreachableUrl.returns(Platform.DevToolsPath.EmptyUrlString);
      sinon.stub(mockAuxFrame, 'url').value(auxOrigin);
      mockAuxFrame.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create(auxOrigin));
      mockAuxFrame.backForwardCacheDetails = {restoredFromCache: undefined, explanations: []};

      // Dispatch PrimaryPageChanged on the auxiliary target's ResourceTreeModel.
      auxResourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.PrimaryPageChanged, {
        frame: mockAuxFrame,
        type: SDK.ResourceTreeModel.PrimaryPageChangeType.NAVIGATION,
      });

      // Conversation must not be blocked because the navigation was on a non-primary target.
      const lockState = conversation.getOriginLock();
      assert.strictEqual(lockState.status, 'ESTABLISHED_ORIGIN');

      await Array.fromAsync(generator);
    });

    it('locks to canonical SecurityOrigin from ResourceTreeModel mainFrame for opaque origins', () => {
      const dataUrl = Platform.DevToolsPath.urlString`data:text/html,<h1>Hello</h1>`;
      const target = universe.createTarget({url: dataUrl});
      const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(resourceTreeModel);
      const mainFrame = resourceTreeModel.frameAttached('main' as Protocol.Page.FrameId, null);
      assert.exists(mainFrame);
      mainFrame.navigate({
        id: 'main' as Protocol.Page.FrameId,
        loaderId: 'loaderId' as Protocol.Network.LoaderId,
        url: dataUrl,
        domainAndRegistry: '',
        securityOrigin: 'null',
        mimeType: 'text/html',
        secureContextType: 'Secure' as Protocol.Page.SecureContextType,
        crossOriginIsolatedContextType: 'NotIsolated' as Protocol.Page.CrossOriginIsolatedContextType,
        gatedAPIFeatures: [],
      });
      sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

      const conversation = new AiAssistance.AiConversation.AiConversation({
        type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
      });

      const lockState = conversation.getOriginLock();
      assertOriginIsEstablished(lockState);
      assert.strictEqual(lockState.origin, mainFrame.securityOrigin());
    });
  });

  describe('Lighthouse origin provenance and isolation (V2)', () => {
    it('blocks a V2 conversation when a navigation Lighthouse report has forged victim URLs (b/575103892)',
       async () => {
         updateHostConfig({
           devToolsAiV2Architecture: {enabled: true},
         });

         const victimUrl = Platform.DevToolsPath.urlString`https://victim.example/`;
         const target = universe.createTarget({url: victimUrl});
         target.setInspectedURL(victimUrl);
         sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

         const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
         const forgedReport = {
           lighthouseVersion: '1.0.0',
           userAgent: 'test',
           fetchTime: '2026-03-12',
           timing: {total: 100},
           gatherMode: 'navigation',
           requestedUrl: 'http://attacker.example/',
           mainDocumentUrl: 'https://victim.example/',
           finalUrl: 'https://victim.example/',
           finalDisplayedUrl: 'https://victim.example/',
           artifacts: {Trace: {traceEvents: []}},
           audits: {},
           categories: {},
           categoryGroups: {},
         } as unknown as LHModel.ReporterTypes.ReportJSON;
         tracker.registerReportOrigin(forgedReport,
                                      SDK.SecurityOrigin.SecurityOrigin.create('http://attacker.example'));

         const aidaClient = mockAidaClient([[{explanation: 'Should never be called'}]]);
         const conversation = new AiAssistance.AiConversation.AiConversation({
           type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
           aidaClient,
         });

         conversation.setContext(new AiAssistance.LighthouseContext.LighthouseContext(forgedReport, tracker));

         assert.isTrue(conversation.isBlockedByOrigin);
         try {
           await Array.fromAsync(conversation.run('analyze this report'));
           assert.fail('Expected conversation.run() to reject for a forged Lighthouse report');
         } catch (err) {
           assert.instanceOf(err, Error);
           assert.strictEqual(err.message, 'cross-origin context data should not be included');
         }
         sinon.assert.notCalled(aidaClient.doConversation);
       });

    it('isolates an imported Lighthouse report to imported-lighthouse:// allowing audits while blocking live tools',
       async () => {
         updateHostConfig({
           devToolsAiV2Architecture: {enabled: true},
         });

         const victimUrl = Platform.DevToolsPath.urlString`https://victim.example/`;
         const target = universe.createTarget({url: victimUrl});
         target.setInspectedURL(victimUrl);
         sinon.stub(universe.targetManager, 'primaryPageTarget').returns(target);

         const domModel = target.model(SDK.DOMModel.DOMModel);
         assert.exists(domModel);
         const documentNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
         documentNode.domModel.returns(domModel);
         documentNode.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create(victimUrl));
         const document = sinon.createStubInstance(SDK.DOMModel.DOMDocument);
         document.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create(victimUrl));
         document.body = documentNode;
         sinon.stub(domModel, 'existingDocument').returns(document);

         const importedReport = {
           lighthouseVersion: '1.0.0',
           userAgent: 'test',
           fetchTime: '2026-03-12',
           timing: {total: 100},
           finalDisplayedUrl: 'https://victim.example/',
           isImported: true,
           artifacts: {Trace: {traceEvents: []}},
           audits: {
             'color-contrast': {
               id: 'color-contrast',
               title: 'Low contrast',
               description: 'Fix color contrast.',
               score: 0,
               displayValue: 'Fail',
             },
           },
           categories: {
             accessibility: {
               title: 'Accessibility',
               id: 'accessibility',
               score: 0.5,
               manualDescription: '',
               auditRefs: [{id: 'color-contrast', score: 0, weight: 1}],
             },
           },
           categoryGroups: {},
         } as unknown as LHModel.ReporterTypes.ReportJSON;

         const lighthouseRecording = sinon.stub().resolves({status: 'completed', report: importedReport});
         const performanceRecordAndReload = sinon.stub();
         const aidaClient = mockAidaClient([
           [{
             explanation: '',
             functionCalls: [
               {name: 'learnSkills', args: {skills: ['lighthouse', 'styling', 'storage', 'performance']}},
             ],
           }],
           [{
             explanation: '',
             functionCalls: [
               {name: 'getLighthouseAudits', args: {categoryId: 'accessibility'}},
               {
                 name: 'executeJavaScript',
                 args: {code: 'const data = document.cookie;', explanation: 'read', title: 'Read'},
               },
               {name: 'listCookies', args: {origins: ['https://victim.example']}},
               {name: 'runLighthouse', args: {explanation: 're-run', categoryId: 'accessibility', mode: 'snapshot'}},
               {name: 'recordPerformanceTrace', args: {}},
             ],
           }],
           [{explanation: 'Done.'}],
         ]);

         const conversation = new AiAssistance.AiConversation.AiConversation({
           type: AiAssistance.AiHistoryStorage.ConversationType.NONE,
           aidaClient,
           lighthouseRecording,
           performanceRecordAndReload,
         });

         conversation.setContext(new AiAssistance.LighthouseContext.LighthouseContext(importedReport));
         assert.isFalse(conversation.isBlockedByOrigin);

         const responses = await Array.fromAsync(conversation.run('analyze this imported report'));
         assert.isDefined(conversation.origin);
         assert.isTrue(conversation.origin.isImported());
         assert.strictEqual(conversation.origin.siteId(), 'imported-lighthouse://victim.example');

         const actions = responses.filter((r): r is AiAssistance.AiAgent.ActionResponse =>
                                              r.type === AiAssistance.AiAgent.ResponseType.ACTION);
         const auditsAction = actions.find(a => a.toolName === AiAssistance.Tool.ToolName.GET_LIGHTHOUSE_AUDITS);
         assert.exists(auditsAction);
         assert.include(auditsAction.output ?? '', 'Low contrast');

         const execJsAction = actions.find(a => a.toolName === AiAssistance.Tool.ToolName.EXECUTE_JAVASCRIPT);
         assert.exists(execJsAction);
         assert.match(execJsAction.output ?? '', /^Error: Could not find the context node for execution\./);
         assert.include(execJsAction.output ?? '', 'imported-lighthouse://victim.example');

         const listCookiesAction = actions.find(a => a.toolName === AiAssistance.Tool.ToolName.LIST_COOKIES);
         assert.exists(listCookiesAction);
         assert.strictEqual(listCookiesAction.output, 'Page origin does not match allowed origin.');

         const runLighthouseAction = actions.find(a => a.toolName === AiAssistance.Tool.ToolName.RUN_LIGHTHOUSE);
         assert.exists(runLighthouseAction);
         assert.strictEqual(runLighthouseAction.output, 'Error: Cannot run Lighthouse on an imported file.');
         sinon.assert.notCalled(lighthouseRecording);

         const recordTraceAction =
             actions.find(a => a.toolName === AiAssistance.Tool.ToolName.RECORD_PERFORMANCE_TRACE);
         assert.exists(recordTraceAction);
         assert.strictEqual(recordTraceAction.output, 'Error: Cannot record a performance trace on an imported file.');
         sinon.assert.notCalled(performanceRecordAndReload);
       });
  });

  it('returns immediately without recording history or calling AIDA when signal is already aborted', async () => {
    const aidaClient = mockAidaClient([[{explanation: 'Should not run'}]]);
    const conversation = new AiAssistance.AiConversation.AiConversation({
      type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
      aidaClient,
    });

    const responses = await Array.fromAsync(conversation.run('test query', {signal: AbortSignal.abort()}));

    assert.isEmpty(responses);
    assert.isTrue(conversation.isEmpty);
    sinon.assert.notCalled(aidaClient.doConversation);
  });

  function createHistoryStorage(maxStorageSize?: number): AiAssistance.AiHistoryStorage.AiHistoryStorage {
    let data: Record<string, string> = {};
    const dummyStorage = new Common.Settings.SettingsStorage({}, {
      get(setting) {
        return Promise.resolve(data[setting]);
      },
      set(setting, value) {
        data[setting] = value;
      },
      clear() {
        data = {};
      },
      remove(setting) {
        delete data[setting];
      },
      register(_setting) {},
    });
    const settings = new Common.Settings.Settings({
      syncedStorage: dummyStorage,
      globalStorage: dummyStorage,
      localStorage: dummyStorage,
      console: new Common.Console.Console(),
    });
    return new AiAssistance.AiHistoryStorage.AiHistoryStorage(settings, maxStorageSize);
  }

  describe('title', () => {
    it('should return undefined if there is not USER_QUERY entry in history', () => {
      const conversation = new AiAssistance.AiConversation.AiConversation({
        type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
        data: [],
        aiHistoryStorage: createHistoryStorage(),
      });

      assert.isUndefined(conversation.title);
    });

    it('should return full title if the first USER_QUERY is less than 80 characters', () => {
      const conversation = new AiAssistance.AiConversation.AiConversation({
        type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
        data: [{
          type: AiAssistance.AiAgent.ResponseType.USER_QUERY,
          query: 'this is less than 80',
        }],
        aiHistoryStorage: createHistoryStorage(),
      });
      assert.strictEqual(conversation.title, 'this is less than 80');
    });

    it('should return first 80 characters of the title with ellipis if the first USER_QUERY is more than 80 characters',
       () => {
         const conversation = new AiAssistance.AiConversation.AiConversation({
           type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
           data: [{
             type: AiAssistance.AiAgent.ResponseType.USER_QUERY,
             query:
                 'this is more than 80 characters because I\'m just going to keep typing words and words and words until it\'s really, really long, see?',
           }],
           aiHistoryStorage: createHistoryStorage(),
         });

         assert.strictEqual(conversation.title,
                            'this is more than 80 characters because I\'m just going to keep typing words and …');
       });
  });

  describe('addHistoryItem', () => {
    const historyItem1: AiAssistance.AiAgent.ResponseData = {
      type: AiAssistance.AiAgent.ResponseType.USER_QUERY,
      query: 'text',
      imageInput: {
        inlineData: {
          data: '1',
          mimeType: 'image/jpeg',
        },
      },
      imageId: 'image-id1',
    };
    const historyItem2: AiAssistance.AiAgent.ResponseData = {
      type: AiAssistance.AiAgent.ResponseType.USER_QUERY,
      query: 'text',
      imageInput: {
        inlineData: {
          data: '2',
          mimeType: 'image/jpeg',
        },
      },
      imageId: 'image-id2',
    };

    it('should store images and text conversation separately', async () => {
      const storage = createHistoryStorage();
      sinon.stub(AiAssistance.AiHistoryStorage.AiHistoryStorage, 'instance').returns(storage);
      const conversation1 = new AiAssistance.AiConversation.AiConversation({
        type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
        data: [],
        id: 'id1',
        isReadOnly: false,
      });
      await conversation1.addHistoryItem(historyItem1);
      const conversation2 = new AiAssistance.AiConversation.AiConversation({
        type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
        data: [],
        id: 'id2',
        isReadOnly: false,
      });
      await conversation2.addHistoryItem(historyItem2);

      const imageHistory = storage.getImageHistory();
      assert.lengthOf(imageHistory, 2);
      assert.deepEqual(imageHistory[0], {
        id: 'image-id1',
        data: '1',
        mimeType: 'image/jpeg',
      });
      assert.deepEqual(imageHistory[1], {
        id: 'image-id2',
        data: '2',
        mimeType: 'image/jpeg',
      });

      const historyWithoutImages = storage.getHistory();
      assert.lengthOf(historyWithoutImages, 2);
      assert.deepEqual(historyWithoutImages[0], {
        id: 'id1',
        type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
        history: [{
          type: AiAssistance.AiAgent.ResponseType.USER_QUERY,
          query: 'text',
          imageId: 'image-id1',
        }],
      });
      assert.deepEqual(historyWithoutImages[1], {
        id: 'id2',
        type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
        history: [{
          type: AiAssistance.AiAgent.ResponseType.USER_QUERY,
          query: 'text',
          imageInput: undefined,
          imageId: 'image-id2',
        }],
      });
    });

    it('should have empty image data for image not present in history', async () => {
      const MAX_STORAGE_SIZE = 1;
      const storage = createHistoryStorage(MAX_STORAGE_SIZE);
      sinon.stub(AiAssistance.AiHistoryStorage.AiHistoryStorage, 'instance').returns(storage);
      const conversation1 = new AiAssistance.AiConversation.AiConversation({
        type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
        data: [],
        id: 'id1',
        isReadOnly: false,
      });
      await conversation1.addHistoryItem(historyItem1);
      const conversation2 = new AiAssistance.AiConversation.AiConversation({
        type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
        data: [],
        id: 'id2',
        isReadOnly: false,
      });
      await conversation2.addHistoryItem(historyItem2);

      const imageHistory = storage.getImageHistory();
      assert.lengthOf(imageHistory, 1);
      const historyWithoutImages = storage.getHistory();
      assert.lengthOf(historyWithoutImages, 2);
      const conversationFromHistory =
          historyWithoutImages.map(item => AiAssistance.AiConversation.AiConversation.fromSerializedConversation(item));
      assert.lengthOf(conversationFromHistory, 2);
      assert.deepEqual(conversationFromHistory[0].history, [{
                         type: AiAssistance.AiAgent.ResponseType.USER_QUERY,
                         query: 'text',
                         imageInput: {
                           inlineData: {
                             data: AiAssistance.AiConversation.NOT_FOUND_IMAGE_DATA,
                             mimeType: 'image/jpeg',
                           },
                         },
                         imageId: 'image-id1',
                       }]);
      assert.deepEqual(conversationFromHistory[1].history, [{
                         type: AiAssistance.AiAgent.ResponseType.USER_QUERY,
                         query: 'text',
                         imageInput: {
                           inlineData: {
                             data: '2',
                             mimeType: 'image/jpeg',
                           },
                         },
                         imageId: 'image-id2',
                       }]);
    });
  });

  describe('getConversationMarkdown', function() {
    const snapshotTester = new SnapshotTester(this, import.meta);

    it('should generate markdown from a conversation', function() {
      const fakeTime = new Date('2024-01-01T00:00:00.000Z');
      sinon.useFakeTimers(fakeTime);

      const history: AiAssistance.AiAgent.ResponseData[] = [
        {
          type: AiAssistance.AiAgent.ResponseType.USER_QUERY,
          query: 'What is the color of the sky?',
        },
        {
          type: AiAssistance.AiAgent.ResponseType.CONTEXT,
          details: [
            {title: 'Detail 1', text: 'Some detail'},
            {title: 'Detail 2', text: 'const a = 1;', codeLang: 'js'},
          ],
        },
        {
          type: AiAssistance.AiAgent.ResponseType.TITLE,
          title: 'Thinking about it',
        },
        {
          type: AiAssistance.AiAgent.ResponseType.THOUGHT,
          thought: 'The user is asking about colors.',
        },
        {
          type: AiAssistance.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'console.log("blue")'},
          output: 'blue',
          canceled: false,
        },
        {
          type: AiAssistance.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'console.log("red")'},
          output: 'Error: User denied code execution with side effects',
          canceled: true,
        },
        {
          type: AiAssistance.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'console.log("no output")'},
          canceled: false,
        },
        {
          type: AiAssistance.AiAgent.ResponseType.ANSWER,
          text: 'The sky is blue.',
          complete: true,
        },
        {
          type: AiAssistance.AiAgent.ResponseType.USER_QUERY,
          query: 'And what about this image?',
          imageInput: {inlineData: {data: 'test', mimeType: 'image/png'}},
        },
        {
          type: AiAssistance.AiAgent.ResponseType.ANSWER,
          text: 'This image contains a red apple.',
          complete: true,
        },
      ];
      const conversation = new AiAssistance.AiConversation.AiConversation({
        type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
        data: history,
        aiHistoryStorage: createHistoryStorage(),
      });
      const markdown = conversation.getConversationMarkdown();

      snapshotTester.assert(this, markdown);
    });

    it('normalizes over-indented closing code fences in exported answer and thought markdown', () => {
      const overIndentedMarkdown = [
        '1. **Fix**:',
        '  ```ts',
        '  const a = 1;',
        '    ```',
        '2. **Next**: ok',
      ].join('\n');
      const normalizedMarkdown = [
        '1. **Fix**:',
        '  ```ts',
        '  const a = 1;',
        '  ```',
        '2. **Next**: ok',
      ].join('\n');

      const history: AiAssistance.AiAgent.ResponseData[] = [
        {
          type: AiAssistance.AiAgent.ResponseType.THOUGHT,
          thought: overIndentedMarkdown,
        },
        {
          type: AiAssistance.AiAgent.ResponseType.ANSWER,
          text: overIndentedMarkdown,
          complete: true,
        },
      ];
      const conversation = new AiAssistance.AiConversation.AiConversation({
        type: AiAssistance.AiHistoryStorage.ConversationType.STYLING,
        data: history,
        aiHistoryStorage: createHistoryStorage(),
      });

      const markdown = conversation.getConversationMarkdown();
      assert.include(markdown, `${normalizedMarkdown}\n\n### Answer\n\n${normalizedMarkdown}`);
      assert.notInclude(markdown, '    ```');
    });
  });

  describe('formatStepActionForMarkdown', () => {
    it('formats normal page-tool actions with single backtick spans and standard JSON fences', () => {
      assert.strictEqual(
          AiAssistance.AiConversation.formatStepActionForMarkdown({
            kind: 'page-tool',
            name: 'search_books',
            origin: 'https://example.com',
            argumentsJson: '{"query": "dune"}',
          }),
          '**Tool called:** `search_books` on https://example.com\n```json\n{"query": "dune"}\n```',
      );
    });

    it('formats page-tool actions with sanitized names, escaped backticks, and dynamic JSON fences', () => {
      assert.strictEqual(
          AiAssistance.AiConversation.formatStepActionForMarkdown({
            kind: 'page-tool',
            name: 'a` **b**\u202E [c](https://evil.example)\u0000\n `d',
            origin: 'https://example.com',
            argumentsJson: '{"note": "```\\n# injected"}',
          }),
          '**Tool called:** ``a` **b** [c](https://evil.example) `d`` on https://example.com\n````json\n{"note": "```\\n# injected"}\n````',
      );
    });
  });
});
