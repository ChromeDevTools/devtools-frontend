// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {after, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../core/common/common.js';
import * as Host from '../../../core/host/host.js';
import * as Platform from '../../../core/platform/platform.js';
import * as SDK from '../../../core/sdk/sdk.js';
import {mockAidaClient} from '../../../testing/AiAssistanceHelpers.js';
import {
  deinitializeGlobalVars,
  restoreUserAgentForTesting,
  setUserAgentForTesting,
  updateHostConfig,
} from '../../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {createNetworkRequest} from '../../../testing/NetworkRequestHelpers.js';
import {setupSettingsHooks} from '../../../testing/SettingsHelpers.js';
import {SnapshotTester} from '../../../testing/SnapshotTester.js';
import {TestUniverse} from '../../../testing/TestUniverse.js';
import {createContentProviderUISourceCodes} from '../../../testing/UISourceCodeHelpers.js';
import * as Bindings from '../../bindings/bindings.js';
import type * as LHModel from '../../lighthouse/lighthouse.js';
import * as Logs from '../../logs/logs.js';
import type * as Trace from '../../trace/trace.js';
import * as Workspace from '../../workspace/workspace.js';
import {
  AiAgent,
  ContextSelectionAgent,
  DOMNodeContext,
  FileContext,
  LighthouseContext,
  PerformanceTraceContext,
  RequestContext,
  StorageContext,
  StorageItem,
  Tool,
} from '../ai_assistance.js';

const {urlString} = Platform.DevToolsPath;

describe('ContextSelectionAgent', function() {
  const snapshotTester = new SnapshotTester(this, import.meta);

  setupLocaleHooks();
  setupSettingsHooks();

  function mockHostConfig() {
    updateHostConfig({
      devToolsAiAssistanceContextSelectionAgent: {
        enabled: true,
      },
      devToolsAiAssistanceStorageAgent: {
        enabled: true,
      },
    });
  }

  let universe: TestUniverse;

  function createSourceMapProject(originUrl: string, urls: Platform.DevToolsPath.UrlString[]) {
    const projectOrigin = SDK.SecurityOrigin.SecurityOrigin.create(originUrl);
    const {project, uiSourceCodes} = createContentProviderUISourceCodes({
      items: urls.map(url => ({
                        url,
                        mimeType: 'text/typescript',
                        resourceType: Common.ResourceType.resourceTypes.SourceMapScript,
                      })),
      projectId: `jsSourceMaps::target:${originUrl}`,
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });
    sinon.stub(project, 'securityOrigin').returns(projectOrigin);
    uiSourceCodes.forEach((file, index) => {
      ContextSelectionAgent.ContextSelectionAgent.uiSourceCodeId.set(file, index + 1);
    });
    return {projectOrigin, uiSourceCodes};
  }

  beforeEach(() => {
    universe = new TestUniverse();
    const {targetManager, workspace, settings, networkLog, ignoreListManager, debuggerWorkspaceBinding} = universe;

    sinon.stub(Workspace.Workspace.WorkspaceImpl, 'instance').returns(workspace);
    sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(targetManager);
    sinon.stub(Common.Settings.Settings, 'instance').returns(settings);
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(debuggerWorkspaceBinding);
    sinon.stub(Logs.NetworkLog.NetworkLog, 'instance').returns(networkLog);
    sinon.stub(Workspace.IgnoreListManager.IgnoreListManager, 'instance').returns(ignoreListManager);
  });

  after(async () => {
    await deinitializeGlobalVars();
  });

  describe('buildRequest', () => {
    it('structure matches the snapshot', async function() {
      mockHostConfig();
      sinon.stub(crypto, 'randomUUID').returns('sessionId' as `${string}-${string}-${string}-${string}-${string}`);
      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([[{explanation: 'answer'}]]),
        serverSideLogging: new AiAgent.ServerSideLoggingPolicy(true),
      });
      await Array.fromAsync(agent.run('question', {selected: null}));

      setUserAgentForTesting();
      const request = agent.buildRequest({text: 'test input'}, Host.AidaClient.Role.USER);
      snapshotTester.assert(this, JSON.stringify(request, null, 2));

      restoreUserAgentForTesting();
    });
  });

  describe('run', () => {
    it('generates an answer', async () => {
      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([[{
          explanation: 'This is the answer',
          metadata: {
            rpcGlobalId: 123,
          },
        }]]),
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));

      assert.deepEqual(responses, [
        {
          type: AiAgent.ResponseType.QUERYING,
        },
        {
          type: AiAgent.ResponseType.ANSWER,
          text: 'This is the answer',
          complete: true,
          suggestions: undefined,
          rpcId: 123,
        },
      ]);

      assert.deepEqual(agent.buildRequest({text: ''}, Host.AidaClient.Role.USER).historical_contexts, [
        {
          role: 1,
          parts: [{
            text: `test`,
          }],
        },
        {
          role: 2,
          parts: [{text: 'This is the answer'}],
        },
      ]);
    });

    it('can call the performanceRecordAndReload tool', async () => {
      const trace = {
        metadata: {},
        samples: {},
        insights: new Map(),
      } as unknown as Trace.TraceModel.ParsedTrace;
      const performanceRecordAndReload = sinon.stub().resolves(trace);
      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'performanceRecordAndReload',
              args: {},
            }],
            explanation: '',
          }],
          [{
            explanation: 'Performance recording completed',
          }],
        ]),
        performanceRecordAndReload,
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));

      sinon.assert.calledOnce(performanceRecordAndReload);
      const contextChange = responses.find(r => r.type === AiAgent.ResponseType.CONTEXT_CHANGE);
      assert.exists(contextChange);
      assert.instanceOf(contextChange.context, PerformanceTraceContext.PerformanceTraceContext);
      assert.strictEqual(contextChange.context.getItem().parsedTrace, trace);
    });

    it('selects the report recorded by the runLighthouseAudits tool', async () => {
      const report = {finalDisplayedUrl: 'https://example.com'} as LHModel.ReporterTypes.ReportJSON;
      const lighthouseRecording = sinon.stub().resolves({status: 'completed', report});
      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{functionCalls: [{name: 'runLighthouseAudits', args: {mode: 'snapshot'}}], explanation: ''}],
          [{explanation: 'Lighthouse audit completed'}],
        ]),
        lighthouseRecording,
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));

      sinon.assert.calledOnceWithExactly(lighthouseRecording, {mode: 'snapshot'});
      const contextChange = responses.find(r => r.type === AiAgent.ResponseType.CONTEXT_CHANGE);
      assert.exists(contextChange);
      assert.instanceOf(contextChange.context, LighthouseContext.LighthouseContext);
      assert.strictEqual(contextChange.context.getItem(), report);
    });

    it('tells the model not to retry when the user cancels runLighthouseAudits', async () => {
      const lighthouseRecording = sinon.stub().resolves({status: 'cancelled'});
      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{functionCalls: [{name: 'runLighthouseAudits', args: {mode: 'snapshot'}}], explanation: ''}],
          [{explanation: 'The audit was cancelled'}],
        ]),
        lighthouseRecording,
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));

      const actionResponse = responses.find(r => r.type === AiAgent.ResponseType.ACTION);
      assert.exists(actionResponse);
      assert.strictEqual(actionResponse.output,
                         'The user cancelled the Lighthouse audit. Do not run it again unless the user asks you to.');
      assert.isUndefined(responses.find(r => r.type === AiAgent.ResponseType.CONTEXT_CHANGE));
    });
  });

  describe('listNetworkRequests', () => {
    it('lists network requests', async () => {
      const request = createNetworkRequest({
        requestId: 'requestId',
        url: 'https://example.com/',
        documentURL: 'https://example.com/',
        statusCode: 200,
      });
      request.setIssueTime(0, 0);
      request.setTransferSize(3000);
      request.endTime = 2;

      const networkLog = universe.networkLog;
      sinon.stub(networkLog, 'requests').returns([request]);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'listNetworkRequests',
              args: {},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')}),
      });

      await Array.fromAsync(agent.run('test', {selected: null}));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      assert.deepEqual(requestToAida.historical_contexts, [
        {
          role: 1,
          parts: [{text: 'test'}],
        },
        {
          role: 2,
          parts: [{
            functionCall: {
              name: 'listNetworkRequests',
              args: {},
            },
          }],
        },
        {
          role: Host.AidaClient.Role.ROLE_UNSPECIFIED,
          parts: [{
            functionResponse: {
              name: 'listNetworkRequests',
              response: {
                result: [
                  {
                    id: 'requestId',
                    url: 'https://example.com/',
                    statusCode: 200,
                    duration: '2\xA0s',
                    transferSize: '3.0\xA0kB',
                  },
                ],
                widgets: undefined,
              },
            },
          }],
        },
        {
          role: 2,
          parts: [{text: 'Done'}],
        },
      ]);
    });

    it('fails to list network requests when origin is undefined', async () => {
      const request = createNetworkRequest({
        requestId: 'requestId',
        url: 'https://example.com/secret',
        documentURL: 'https://example.com/',
        statusCode: 200,
      });
      sinon.stub(universe.networkLog, 'requests').returns([request]);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'listNetworkRequests',
              args: {},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: undefined}),
      });

      await Array.fromAsync(agent.run('test', {selected: null}));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      const part = requestToAida.historical_contexts?.[2].parts[0];
      assert(part && 'functionResponse' in part);
      assert.deepEqual(part.functionResponse.response, {
        error: 'No requests recorded by DevTools',
        widgets: undefined,
      });
    });

    it('fails to list network requests for opaque origins', async () => {
      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'listNetworkRequests',
              args: {},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('null')}),
      });

      await Array.fromAsync(agent.run('test', {selected: null}));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      const part = requestToAida.historical_contexts?.[2].parts[0];
      assert(part && 'functionResponse' in part);
      assert.deepEqual(part.functionResponse.response, {
        error: 'No requests recorded by DevTools',
        widgets: undefined,
      });
    });

    it('fails to select network request for opaque origins', async () => {
      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'selectNetworkRequest',
              args: {id: 'req-1'},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('data:')}),
      });

      await Array.fromAsync(agent.run('test', {selected: null}));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      const part = requestToAida.historical_contexts?.[2].parts[0];
      assert(part && 'functionResponse' in part);
      assert.deepEqual(part.functionResponse.response, {
        error: 'No request found',
        widgets: undefined,
      });
    });

    it('filters network requests by origin', async () => {
      const request1 = createNetworkRequest({
        requestId: 'requestId1',
        url: 'https://example.com/',
        documentURL: 'https://example.com/',
        statusCode: 200,
      });
      request1.setIssueTime(0, 0);
      request1.endTime = 1;
      const request2 = createNetworkRequest({
        requestId: 'requestId2',
        url: 'https://another.com/',
        documentURL: 'https://another.com/',
        statusCode: 200,
      });
      request2.setIssueTime(0, 0);
      request2.endTime = 1;

      const networkLog = universe.networkLog;
      sinon.stub(networkLog, 'requests').returns([request1, request2]);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'listNetworkRequests',
              args: {},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')}),
      });

      await Array.fromAsync(agent.run('test', {selected: null}));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      assert.deepEqual(requestToAida.historical_contexts, [
        {
          role: 1,
          parts: [{text: 'test'}],
        },
        {
          role: 2,
          parts: [{
            functionCall: {
              name: 'listNetworkRequests',
              args: {},
            },
          }],
        },
        {
          role: Host.AidaClient.Role.ROLE_UNSPECIFIED,
          parts: [{
            functionResponse: {
              name: 'listNetworkRequests',
              response: {
                result: [
                  {
                    id: 'requestId1',
                    url: 'https://example.com/',
                    statusCode: 200,
                    duration: '1\xA0s',
                    transferSize: '0.0\xA0kB',
                  },
                ],
                widgets: undefined,
              },
            },
          }],
        },
        {
          role: 2,
          parts: [{text: 'Done'}],
        },
      ]);
    });

    it('returns error when all network requests are cross-origin', async () => {
      const request1 = createNetworkRequest({
        requestId: 'requestId1',
        url: 'https://another.com/',
        documentURL: 'https://another.com/',
        statusCode: 200,
      });

      const networkLog = universe.networkLog;
      sinon.stub(networkLog, 'requests').returns([request1]);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'listNetworkRequests',
              args: {},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')}),
      });

      await Array.fromAsync(agent.run('test', {selected: null}));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      assert.deepEqual(requestToAida.historical_contexts, [
        {
          role: 1,
          parts: [{text: 'test'}],
        },
        {
          role: 2,
          parts: [{
            functionCall: {
              name: 'listNetworkRequests',
              args: {},
            },
          }],
        },
        {
          role: Host.AidaClient.Role.ROLE_UNSPECIFIED,
          parts: [{
            functionResponse: {
              name: 'listNetworkRequests',
              response: {
                error: 'No requests showing with origin https://example.com. Tell the user to start a new chat',
                widgets: undefined,
              },
            },
          }],
        },
        {
          role: 2,
          parts: [{text: 'Done'}],
        },
      ]);
    });

    it('filters out HAR requests if the allowed origin is not the virtual HAR origin', async () => {
      const request = createNetworkRequest({
        withoutBackend: true,
        requestId: 'requestId1',
        url: 'https://example.com/',
        documentURL: 'https://example.com/',
        isImportedHar: true,
        statusCode: 200,
      });
      request.setIssueTime(0, 0);
      request.endTime = 1;

      const networkLog = universe.networkLog;
      sinon.stub(networkLog, 'requests').returns([request]);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'listNetworkRequests',
              args: {},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')}),
      });

      await Array.fromAsync(agent.run('test', {selected: null}));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      const part = requestToAida.historical_contexts?.[2].parts[0];
      assert(part && 'functionResponse' in part);
      assert.deepEqual(part.functionResponse.response, {
        error: 'No requests showing with origin https://example.com. Tell the user to start a new chat',
        widgets: undefined,
      });
    });

    it('includes HAR requests if the allowed origin is the virtual HAR origin', async () => {
      const request = createNetworkRequest({
        withoutBackend: true,
        requestId: 'requestId1',
        url: 'https://example.com/',
        documentURL: 'https://example.com/',
        isImportedHar: true,
        statusCode: 200,
      });
      request.setIssueTime(0, 0);
      request.endTime = 1;

      const networkLog = universe.networkLog;
      sinon.stub(networkLog, 'requests').returns([request]);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'listNetworkRequests',
              args: {},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('imported-har://example.com')}),
      });

      await Array.fromAsync(agent.run('test', {selected: null}));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      const part = requestToAida.historical_contexts?.[2].parts[0];
      assert(part && 'functionResponse' in part);
      assert.deepEqual(part.functionResponse.response, {
        result: [
          {
            id: 'requestId1',
            url: 'https://example.com/',
            statusCode: 200,
            duration: '1\xA0s',
            transferSize: '0.0\xA0kB',
          },
        ],
        widgets: undefined,
      });
    });

    it('returns error when there are no network requests', async () => {
      const networkLog = universe.networkLog;
      sinon.stub(networkLog, 'requests').returns([]);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'listNetworkRequests',
              args: {},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')}),
      });

      await Array.fromAsync(agent.run('test', {selected: null}));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      assert.deepEqual(requestToAida.historical_contexts, [
        {
          role: 1,
          parts: [{text: 'test'}],
        },
        {
          role: 2,
          parts: [{
            functionCall: {
              name: 'listNetworkRequests',
              args: {},
            },
          }],
        },
        {
          role: Host.AidaClient.Role.ROLE_UNSPECIFIED,
          parts: [{
            functionResponse: {
              name: 'listNetworkRequests',
              response: {
                error: 'No requests recorded by DevTools',
                widgets: undefined,
              },
            },
          }],
        },
        {
          role: 2,
          parts: [{text: 'Done'}],
        },
      ]);
    });

    it('handles invalid documentURL when listing network requests', async () => {
      const request = createNetworkRequest({
        requestId: 'requestId',
        url: 'https://example.com/',
        documentURL: 'invalid-url',
        statusCode: 200,
      });

      const networkLog = universe.networkLog;
      sinon.stub(networkLog, 'requests').returns([request]);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'listNetworkRequests',
              args: {},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')}),
      });

      await Array.fromAsync(agent.run('test', {selected: null}));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      assert.isOk(requestToAida.historical_contexts);
      assert.isOk(requestToAida.historical_contexts[2].parts);
      assert.deepEqual(requestToAida.historical_contexts[2].parts[0], {
        functionResponse: {
          name: 'listNetworkRequests',
          response: {
            error: 'No requests showing with origin https://example.com. Tell the user to start a new chat',
            widgets: undefined,
          },
        },
      });
    });

    it('lists network requests with different origins but same document origin', async () => {
      const request1 = createNetworkRequest({
        requestId: 'requestId1',
        url: 'https://example.com/',
        documentURL: 'https://example.com/',
        statusCode: 200,
      });
      request1.setIssueTime(0, 0);
      request1.endTime = 1;

      const request2 = createNetworkRequest({
        requestId: 'requestId2',
        url: 'https://another.com/script.js',
        documentURL: 'https://example.com/',
        statusCode: 200,
      });
      request2.setIssueTime(0, 0);
      request2.endTime = 1;

      const networkLog = universe.networkLog;
      sinon.stub(networkLog, 'requests').returns([request1, request2]);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'listNetworkRequests',
              args: {},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')}),
      });

      await Array.fromAsync(agent.run('test', {selected: null}));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      assert.isOk(requestToAida.historical_contexts);
      assert.isOk(requestToAida.historical_contexts[2].parts);
      assert.deepEqual(requestToAida.historical_contexts[2].parts[0], {
        functionResponse: {
          name: 'listNetworkRequests',
          response: {
            result: [
              {
                id: 'requestId1',
                url: 'https://example.com/',
                statusCode: 200,
                duration: '1\xA0s',
                transferSize: '0.0\xA0kB',
              },
              {
                id: 'requestId2',
                url: 'https://another.com/script.js',
                statusCode: 200,
                duration: '1\xA0s',
                transferSize: '0.0\xA0kB',
              },
            ],
            widgets: undefined,
          },
        },
      });
    });
  });

  describe('inspect_dom', () => {
    it('inspects DOM node', async () => {
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      const onInspectElement = sinon.stub().resolves(node);
      const sideEffectConfirmationPromise = Promise.withResolvers<Tool.PermissionDecision>();
      sideEffectConfirmationPromise.resolve(Tool.PermissionDecision.ALLOW_ONCE);
      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'inspectDom',
              args: {},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        onInspectElement,
        confirmSideEffectForTest: sinon.stub().returns(sideEffectConfirmationPromise),
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));
      const contextChange = responses.find(r => r.type === AiAgent.ResponseType.CONTEXT_CHANGE);

      sinon.assert.calledOnce(onInspectElement);
      assert.exists(contextChange);
      assert.instanceOf(contextChange.context, DOMNodeContext.DOMNodeContext);
      assert.strictEqual(contextChange.context.getItem(), node);
    });
  });

  describe('selectNetworkRequest', () => {
    it('selects a network request', async () => {
      const request = createNetworkRequest({
        requestId: 'requestId',
        url: 'https://example.com/',
        documentURL: 'https://example.com/',
        statusCode: 200,
      });

      const networkLog = universe.networkLog;
      sinon.stub(networkLog, 'requests').returns([request]);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'selectNetworkRequest',
              args: {
                id: 'requestId',
              },
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')}),
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));
      const contextChange = responses.find(r => r.type === AiAgent.ResponseType.CONTEXT_CHANGE);

      assert.exists(contextChange);
      assert.instanceOf(contextChange.context, RequestContext.RequestContext);
      assert.strictEqual(contextChange.context.getItem(), request);
      assert.exists(contextChange.widgets);
      assert.lengthOf(contextChange.widgets, 1);
      const widget = contextChange.widgets[0] as AiAgent.NetworkRequestGeneralHeadersAiWidget;
      assert.strictEqual(widget.name, 'NETWORK_REQUEST_GENERAL_HEADERS');
      assert.strictEqual(widget.data.request, request);
    });

    it('fails to select network request when origin is undefined', async () => {
      const request = createNetworkRequest({
        requestId: 'requestId',
        url: 'https://example.com/',
        documentURL: 'https://example.com/',
        statusCode: 200,
      });
      sinon.stub(universe.networkLog, 'requests').returns([request]);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'selectNetworkRequest',
              args: {id: 'requestId'},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: undefined}),
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));
      assert.isUndefined(responses.find(r => r.type === AiAgent.ResponseType.CONTEXT_CHANGE));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      const part = requestToAida.historical_contexts?.[2].parts[0];
      assert(part && 'functionResponse' in part);
      assert.deepEqual(part.functionResponse.response, {
        error: 'No request found',
        widgets: undefined,
      });
    });

    it('returns an error when selecting cross-origin network request', async () => {
      const request = createNetworkRequest({
        requestId: 'requestId',
        url: 'https://another.com/',
        documentURL: 'https://another.com/',
        statusCode: 200,
      });

      const networkLog = universe.networkLog;
      sinon.stub(networkLog, 'requests').returns([request]);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'selectNetworkRequest',
              args: {
                id: 'requestId',
              },
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')}),
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));
      // No context change because we didn't find a suitable nextwork request.
      assert.isUndefined(responses.find(r => r.type === AiAgent.ResponseType.CONTEXT_CHANGE));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      assert.isOk(requestToAida.historical_contexts);
      assert.isOk(requestToAida.historical_contexts[2].parts);
      assert.deepEqual(requestToAida.historical_contexts[2].parts[0], {
        functionResponse: {
          name: 'selectNetworkRequest',
          response: {
            error: 'No request found',
            widgets: undefined,
          },
        },
      });
    });

    it('handles invalid documentURL when selecting network request', async () => {
      const request = createNetworkRequest({
        requestId: 'requestId',
        url: 'https://example.com/',
        documentURL: 'invalid-url',
        statusCode: 200,
      });

      const networkLog = universe.networkLog;
      sinon.stub(networkLog, 'requests').returns([request]);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'selectNetworkRequest',
              args: {
                id: 'requestId',
              },
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')}),
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));
      assert.isUndefined(responses.find(r => r.type === AiAgent.ResponseType.CONTEXT_CHANGE));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      assert.isOk(requestToAida.historical_contexts);
      assert.isOk(requestToAida.historical_contexts[2].parts);
      assert.deepEqual(requestToAida.historical_contexts[2].parts[0], {
        functionResponse: {
          name: 'selectNetworkRequest',
          response: {
            error: 'No request found',
            widgets: undefined,
          },
        },
      });
    });
  });

  describe('selectSourceFile', () => {
    it('selects a source file', async () => {
      const workspace = universe.workspace;
      const project = {
        id: () => 'test-project',
        type: () => Workspace.Workspace.projectTypes.Network,
        uiSourceCodes: () => [file],
        fullDisplayName: () => 'script.js',
      } as unknown as Workspace.Workspace.Project;
      const file = new Workspace.UISourceCode.UISourceCode(
          project, urlString`https://example.com/script.js`, Common.ResourceType.resourceTypes.Script);
      sinon.stub(workspace, 'projects').returns([project]);
      // Populate the ID mapping.
      ContextSelectionAgent.ContextSelectionAgent.uiSourceCodeId.set(file, 1);
      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'selectSourceFile',
              args: {
                id: 1,
              },
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')}),
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));
      const contextChange = responses.find(r => r.type === AiAgent.ResponseType.CONTEXT_CHANGE);
      assert.exists(contextChange);
      assert.instanceOf(contextChange.context, FileContext.FileContext);
      assert.strictEqual(contextChange.context.getItem(), file);
      assert.exists(contextChange.widgets);
      assert.lengthOf(contextChange.widgets, 1);
      const widget = contextChange.widgets[0] as AiAgent.SourceFileAiWidget;
      assert.strictEqual(widget.name, 'SOURCE_FILE');
      assert.strictEqual(widget.data.uiSourceCode, file);
    });

    it('fails to select source file when origin is undefined', async () => {
      const workspace = universe.workspace;
      const project = {
        id: () => 'test-project',
        type: () => Workspace.Workspace.projectTypes.Network,
        uiSourceCodes: () => [file],
        fullDisplayName: () => 'script.js',
      } as unknown as Workspace.Workspace.Project;
      const file = new Workspace.UISourceCode.UISourceCode(project, urlString`https://example.com/script.js`,
                                                           Common.ResourceType.resourceTypes.Script);
      sinon.stub(workspace, 'projects').returns([project]);
      ContextSelectionAgent.ContextSelectionAgent.uiSourceCodeId.set(file, 1);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'selectSourceFile',
              args: {id: 1},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: undefined}),
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));
      assert.isUndefined(responses.find(r => r.type === AiAgent.ResponseType.CONTEXT_CHANGE));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      const part = requestToAida.historical_contexts?.[2].parts[0];
      assert(part && 'functionResponse' in part);
      assert.deepEqual(part.functionResponse.response, {
        error: 'Unable to find file.',
        widgets: undefined,
      });
    });

    it('returns an error when selecting cross-origin source file', async () => {
      const workspace = universe.workspace;
      const project = {
        id: () => 'test-project',
        type: () => Workspace.Workspace.projectTypes.Network,
        uiSourceCodes: () => [file],
        fullDisplayName: () => 'script.js',
      } as unknown as Workspace.Workspace.Project;
      const file = new Workspace.UISourceCode.UISourceCode(
          project, urlString`https://another.com/script.js`, Common.ResourceType.resourceTypes.Script);
      sinon.stub(workspace, 'projects').returns([project]);
      ContextSelectionAgent.ContextSelectionAgent.uiSourceCodeId.set(file, 1);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'selectSourceFile',
              args: {
                id: 1,
              },
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')}),
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));
      assert.isUndefined(responses.find(r => r.type === AiAgent.ResponseType.CONTEXT_CHANGE));

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      assert.isOk(requestToAida.historical_contexts);
      assert.isOk(requestToAida.historical_contexts[2].parts);
      assert.deepEqual(requestToAida.historical_contexts[2].parts[0], {
        functionResponse: {
          name: 'selectSourceFile',
          response: {
            error: 'Unable to find file.',
            widgets: undefined,
          },
        },
      });
    });

    it('rejects selecting a cross-origin fetchable source-mapped file in a same-origin project', async () => {
      const {projectOrigin, uiSourceCodes} =
          createSourceMapProject('https://attacker.com', [urlString`https://victim.example/api/account`]);
      const requestContentDataSpy = sinon.spy(uiSourceCodes[0], 'requestContentData');

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'selectSourceFile',
              args: {id: 1},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: projectOrigin}),
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));
      assert.isUndefined(responses.find(r => r.type === AiAgent.ResponseType.CONTEXT_CHANGE));
      sinon.assert.notCalled(requestContentDataSpy);

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      const part = requestToAida.historical_contexts?.[2].parts[0];
      assert.isOk(part && 'functionResponse' in part);
      assert.deepEqual(part.functionResponse.response, {
        error: 'Unable to find file.',
        widgets: undefined,
      });
    });
  });

  describe('listSourceFiles', () => {
    it('lists source files', async () => {
      const workspace = universe.workspace;
      const project = {
        id: () => 'test-project',
        type: () => Workspace.Workspace.projectTypes.Network,
        uiSourceCodes: () => [file],
        fullDisplayName: () => 'script.js',
      } as unknown as Workspace.Workspace.Project;
      const file = new Workspace.UISourceCode.UISourceCode(
          project, urlString`https://example.com/script.js`, Common.ResourceType.resourceTypes.Script);
      sinon.stub(workspace, 'projects').returns([project]);
      ContextSelectionAgent.ContextSelectionAgent.uiSourceCodeId.set(file, 1);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'listSourceFiles',
              args: {},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')}),
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));

      const actionResponse = responses.find(response => response.type === AiAgent.ResponseType.ACTION);
      assert.exists(actionResponse);
      const {callId, ...actionWithoutCallId} = actionResponse;
      assert.isString(callId);
      assert.deepEqual(actionWithoutCallId, {
        type: AiAgent.ResponseType.ACTION,
        action: {kind: 'call', code: 'listSourceFiles()'},
        output: '[{"file":"script.js","id":1}]',
        toolName: 'listSourceFiles',
        widgets: [{
          name: 'SOURCE_FILES_LIST',
          data: {
            uiSourceCodes: [file],
          },
        }],
        canceled: false,
        autoApproved: false,
      });

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      assert.isOk(requestToAida.historical_contexts);
      assert.isOk(requestToAida.historical_contexts[2].parts);
      assert.deepEqual(requestToAida.historical_contexts[2].parts[0], {
        functionResponse: {
          name: 'listSourceFiles',
          response: {
            result: [
              {
                file: 'script.js',
                id: 1,
              },
            ],
            widgets: undefined,
          },
        },
      });
    });

    it('returns empty list for listSourceFiles when origin is undefined', async () => {
      const workspace = universe.workspace;
      const project = {
        id: () => 'test-project',
        type: () => Workspace.Workspace.projectTypes.Network,
        uiSourceCodes: () => [file],
        fullDisplayName: () => 'script.js',
      } as unknown as Workspace.Workspace.Project;
      const file = new Workspace.UISourceCode.UISourceCode(project, urlString`https://example.com/script.js`,
                                                           Common.ResourceType.resourceTypes.Script);
      sinon.stub(workspace, 'projects').returns([project]);
      ContextSelectionAgent.ContextSelectionAgent.uiSourceCodeId.set(file, 1);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'listSourceFiles',
              args: {},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: undefined}),
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));
      const actionResponse = responses.find(response => response.type === AiAgent.ResponseType.ACTION);
      assert.exists(actionResponse);
      assert.isUndefined(actionResponse.widgets);

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      const part = requestToAida.historical_contexts?.[2].parts[0];
      assert(part && 'functionResponse' in part);
      assert.deepEqual(part.functionResponse.response, {
        result: [],
        widgets: undefined,
      });
    });

    it('filters source files by origin', async () => {
      const workspace = universe.workspace;
      const project = {
        id: () => 'test-project',
        type: () => Workspace.Workspace.projectTypes.Network,
        uiSourceCodes: () => [file1, file2],
        fullDisplayName: () => 'script.js',
      } as unknown as Workspace.Workspace.Project;
      const file1 = new Workspace.UISourceCode.UISourceCode(
          project, urlString`https://example.com/script.js`, Common.ResourceType.resourceTypes.Script);
      const file2 = new Workspace.UISourceCode.UISourceCode(
          project, urlString`https://another.com/script.js`, Common.ResourceType.resourceTypes.Script);
      sinon.stub(workspace, 'projects').returns([project]);
      ContextSelectionAgent.ContextSelectionAgent.uiSourceCodeId.set(file1, 1);
      ContextSelectionAgent.ContextSelectionAgent.uiSourceCodeId.set(file2, 2);

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'listSourceFiles',
              args: {},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')}),
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));

      const actionResponse = responses.find(response => response.type === AiAgent.ResponseType.ACTION);
      assert.exists(actionResponse);
      const {callId, ...actionWithoutCallId} = actionResponse;
      assert.isString(callId);
      assert.deepEqual(actionWithoutCallId, {
        type: AiAgent.ResponseType.ACTION,
        action: {kind: 'call', code: 'listSourceFiles()'},
        output: '[{"file":"script.js","id":1}]',
        toolName: 'listSourceFiles',
        widgets: [{
          name: 'SOURCE_FILES_LIST',
          data: {
            uiSourceCodes: [file1],
          },
        }],
        canceled: false,
        autoApproved: false,
      });

      const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
      assert.isOk(requestToAida.historical_contexts);
      assert.isOk(requestToAida.historical_contexts[2].parts);
      assert.deepEqual(requestToAida.historical_contexts[2].parts[0], {
        functionResponse: {
          name: 'listSourceFiles',
          response: {
            result: [
              {
                file: 'script.js',
                id: 1,
              },
            ],
            widgets: undefined,
          },
        },
      });
    });

    it('excludes cross-origin fetchable source-mapped files in a same-origin project while keeping non-fetchable ones',
       async () => {
         const {projectOrigin} = createSourceMapProject('https://attacker.com', [
           urlString`https://victim.example/api/account`,
           urlString`webpack:///./src/app.ts`,
           urlString`https://attacker.com/src/util.ts`,
         ]);

         const agent = new ContextSelectionAgent.ContextSelectionAgent({
           aidaClient: mockAidaClient([
             [{
               functionCalls: [{
                 name: 'listSourceFiles',
                 args: {},
               }],
               explanation: '',
             }],
             [{explanation: 'Done'}],
           ]),
           allowedOrigin: () => ({origin: projectOrigin}),
         });

         await Array.fromAsync(agent.run('test', {selected: null}));

         const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
         const part = requestToAida.historical_contexts?.[2].parts[0];
         assert.isOk(part && 'functionResponse' in part);
         assert.deepEqual(part.functionResponse.response, {
           result: [
             {
               file: 'webpack:///./src/app.ts',
               id: 2,
             },
             {
               file: 'attacker.com/src/util.ts',
               id: 3,
             },
           ],
           widgets: undefined,
         });
       });

    it('delegates to StorageAgent via analyzeStorage', async () => {
      updateHostConfig({
        devToolsAiAssistanceContextSelectionAgent: {
          enabled: true,
        },
        devToolsAiAssistanceStorageAgent: {
          enabled: true,
        },
      });

      const agent = new ContextSelectionAgent.ContextSelectionAgent({
        aidaClient: mockAidaClient([
          [{
            functionCalls: [{
              name: 'analyzeStorage',
              args: {},
            }],
            explanation: '',
          }],
          [{explanation: 'Done'}],
        ]),
        allowedOrigin: () => ({origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')}),
      });

      const responses = await Array.fromAsync(agent.run('test', {selected: null}));

      const contextChange = responses.find(response => response.type === AiAgent.ResponseType.CONTEXT_CHANGE);
      assert.exists(contextChange);
      assert.instanceOf(contextChange.context, StorageContext.StorageContext);
      const storageContext = contextChange.context as StorageContext.StorageContext;
      assert.strictEqual(storageContext.getItem().constructor, StorageItem.StorageItem);
      assert.strictEqual(storageContext.getItem().origin, 'https://example.com');
      assert.strictEqual(storageContext.getItem().primaryTargetOrigin, 'https://example.com');
      assert.strictEqual(contextChange.description, 'User selected page storage');
    });

    it('fails to analyzeStorage when origin is undefined or opaque', async () => {
      updateHostConfig({
        devToolsAiAssistanceContextSelectionAgent: {
          enabled: true,
        },
        devToolsAiAssistanceStorageAgent: {
          enabled: true,
        },
      });

      for (const origin of [undefined, SDK.SecurityOrigin.SecurityOrigin.create('about:blank')]) {
        const agent = new ContextSelectionAgent.ContextSelectionAgent({
          aidaClient: mockAidaClient([
            [{
              functionCalls: [{
                name: 'analyzeStorage',
                args: {},
              }],
              explanation: '',
            }],
            [{explanation: 'Done'}],
          ]),
          allowedOrigin: () => ({origin}),
        });

        const responses = await Array.fromAsync(agent.run('test', {selected: null}));
        assert.isUndefined(responses.find(response => response.type === AiAgent.ResponseType.CONTEXT_CHANGE));

        const requestToAida = agent.buildRequest({text: ''}, Host.AidaClient.Role.USER);
        const part = requestToAida.historical_contexts?.[2].parts[0];
        assert(part && 'functionResponse' in part);
        assert.deepEqual(part.functionResponse.response, {
          error: 'Unable to find page storage.',
          widgets: undefined,
        });
      }
    });
  });

  describe('getSourceById', () => {
    let file: Workspace.UISourceCode.UISourceCode;
    const sameOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');

    beforeEach(() => {
      const workspace = universe.workspace;
      const project = {
        id: () => 'test-project',
        type: () => Workspace.Workspace.projectTypes.Network,
        uiSourceCodes: () => [file],
        fullDisplayName: () => 'script.js',
      } as unknown as Workspace.Workspace.Project;
      file = new Workspace.UISourceCode.UISourceCode(project, urlString`https://example.com/script.js`,
                                                     Common.ResourceType.resourceTypes.Script);
      sinon.stub(workspace, 'projects').returns([project]);
      ContextSelectionAgent.ContextSelectionAgent.uiSourceCodeId.set(file, 42);
    });

    it('returns source matching ID and established origin', () => {
      const found = ContextSelectionAgent.ContextSelectionAgent.getSourceById(42, sameOrigin, universe.workspace);
      assert.strictEqual(found, file);
    });

    it('returns source matching ID using default workspace parameter', () => {
      const found = ContextSelectionAgent.ContextSelectionAgent.getSourceById(42, sameOrigin);
      assert.strictEqual(found, file);
    });

    it('returns undefined when origin is undefined', () => {
      const found = ContextSelectionAgent.ContextSelectionAgent.getSourceById(42, undefined, universe.workspace);
      assert.isUndefined(found);
    });

    it('returns undefined when origin does not match', () => {
      const crossOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://attacker.com');
      const found = ContextSelectionAgent.ContextSelectionAgent.getSourceById(42, crossOrigin, universe.workspace);
      assert.isUndefined(found);
    });

    it('returns undefined when origin is opaque', () => {
      const opaqueOrigin = SDK.SecurityOrigin.SecurityOrigin.create('about:blank');
      const found = ContextSelectionAgent.ContextSelectionAgent.getSourceById(42, opaqueOrigin, universe.workspace);
      assert.isUndefined(found);
    });

    it('returns undefined when source ID is not found', () => {
      const found = ContextSelectionAgent.ContextSelectionAgent.getSourceById(999, sameOrigin, universe.workspace);
      assert.isUndefined(found);
    });

    it('returns undefined when source ID is non-positive or not an integer', () => {
      assert.isUndefined(ContextSelectionAgent.ContextSelectionAgent.getSourceById(0, sameOrigin, universe.workspace));
      assert.isUndefined(ContextSelectionAgent.ContextSelectionAgent.getSourceById(-1, sameOrigin, universe.workspace));
      assert.isUndefined(
          ContextSelectionAgent.ContextSelectionAgent.getSourceById(1.5, sameOrigin, universe.workspace));
      assert.isUndefined(
          ContextSelectionAgent.ContextSelectionAgent.getSourceById(NaN, sameOrigin, universe.workspace));
    });
  });
});
