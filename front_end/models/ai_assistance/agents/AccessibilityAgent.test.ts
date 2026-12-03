// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Platform from '../../../core/platform/platform.js';
import * as SDK from '../../../core/sdk/sdk.js';
import type * as Protocol from '../../../generated/protocol.js';
import {mockAidaClient} from '../../../testing/AiAssistanceHelpers.js';
import {deinitializeGlobalVars} from '../../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../../testing/TestUniverse.js';
import * as LHModel from '../../lighthouse/lighthouse.js';
import * as AiAssistance from '../ai_assistance.js';

describe('AccessibilityAgent', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;

  beforeEach(() => {
    universe = new TestUniverse();
    sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(universe.targetManager);
    LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true})
        .registerReportOrigin(mockReport, SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));
  });

  afterEach(async () => {
    LHModel.ReportOriginTracker.ReportOriginTracker.removeInstance();
    await deinitializeGlobalVars();
  });
  const mockReport = {
    lighthouseVersion: '1.0.0',
    userAgent: 'test user agent',
    fetchTime: '2026-03-12',
    timing: {total: 100},
    finalDisplayedUrl: 'https://example.com',
    artifacts: {Trace: {traceEvents: []}},
    audits: {
      'first-audit': {
        id: 'first-audit',
        title: 'First Audit',
        description: 'Description of first audit',
        score: 0.8,
        displayValue: '1.2s',
      },
      'accessibility-audit': {
        id: 'accessibility-audit',
        title: 'Accessibility Audit',
        description: 'Description of accessibility audit',
        score: 0.5,
        displayValue: 'Fail',
      },
    },
    categories: {
      performance: {
        title: 'Performance',
        score: 0.8,
        auditRefs: [{id: 'first-audit', score: 0.8, weight: 1}],
      },
      accessibility: {
        title: 'Accessibility',
        score: 0.5,
        auditRefs: [{id: 'accessibility-audit', score: 0.5, weight: 1}],
      },
    },
    categoryGroups: {},
  } as unknown as LHModel.ReporterTypes.ReportJSON;

  it('generates an answer', async () => {
    const aidaClient = mockAidaClient([[{
      explanation: 'This is the answer',
      metadata: {
        rpcGlobalId: 123,
      },
    }]]);
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
    });

    await Array.fromAsync(
        agent.run('test', {selected: new AiAssistance.LighthouseContext.LighthouseContext(mockReport)}));

    const call = aidaClient.doConversation.getCall(0);
    assert.exists(call);
    const request = call.args[0];
    const text = (request.current_message.parts[0] as {text: string}).text;
    assert.include(text, '# Lighthouse Report');
    assert.include(text, '# Audits for Accessibility');
    assert.include(text, '**Accessibility Audit**: 50 (Fail)');
  });

  it('yields context with LIGHTHOUSE_REPORT widget', async () => {
    const aidaClient = mockAidaClient([[{
      explanation: 'This is the answer',
      metadata: {
        rpcGlobalId: 123,
      },
    }]]);
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
    });
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);
    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const contextResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.CONTEXT);
    assert.exists(contextResponse);
    assert.deepEqual(contextResponse.widgets, [{
                       name: 'LIGHTHOUSE_REPORT',
                       data: {
                         report: mockReport,
                       },
                     }]);
  });

  it('can call the getLighthouseAudits method', async () => {
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls: [{name: 'getLighthouseAudits', args: {categoryId: 'accessibility'}}],
      metadata: {
        rpcGlobalId: 123,
      },
    }]]);
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
    });
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);
    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const titleResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.TITLE);
    assert.exists(titleResponse);
    assert.strictEqual(titleResponse.title, 'Getting Lighthouse audits for accessibility');

    const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(actionResponse);
    assert.exists(actionResponse.widgets);
    assert.lengthOf(actionResponse.widgets, 1);
    assert.strictEqual(actionResponse.widgets[0].name, 'LIGHTHOUSE_REPORT');
    assert.deepEqual(actionResponse.widgets[0].data, {report: mockReport});
  });

  it('can call the getStyles method', async () => {
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls:
          [{name: 'getStyles', args: {path: '1,HTML,1,BODY', styleProperties: ['color'], explanation: 'testing'}}],
      metadata: {
        rpcGlobalId: 123,
      },
    }]]);
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
    });
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);
    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const titleResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.TITLE);
    assert.exists(titleResponse);
    assert.strictEqual(titleResponse.title, 'Reading computed styles');
  });

  it('can call the getElementAccessibilityDetails method', async () => {
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls: [{name: 'getElementAccessibilityDetails', args: {path: '1,HTML,1,BODY', explanation: 'testing'}}],
      metadata: {
        rpcGlobalId: 123,
      },
    }]]);
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
    });
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);
    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const titleResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.TITLE);
    assert.exists(titleResponse);
    assert.strictEqual(titleResponse.title, 'Reading accessibility details');
  });

  it('getElementAccessibilityDetails yields a DomTreeAiWidget containing the node snapshot', async () => {
    const target = universe.createTarget();
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls: [{name: 'getElementAccessibilityDetails', args: {path: '1,HTML,1,BODY', explanation: 'testing'}}],
      metadata: {
        rpcGlobalId: 123,
      },
    }]]);
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
    });
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);

    const domModel = target.model(SDK.DOMModel.DOMModel)!;
    const accessibilityModel = target.model(SDK.AccessibilityModel.AccessibilityModel)!;
    const mockNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    mockNode.domModel.returns(domModel);
    mockNode.id = 42 as Protocol.DOM.NodeId;
    mockNode.backendNodeId.returns(100 as Protocol.DOM.BackendNodeId);
    mockNode.attributes.returns([]);
    mockNode.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));

    const mockSnapshot = sinon.createStubInstance(SDK.DOMModel.DOMNodeSnapshot);
    mockNode.takeSnapshot.resolves(mockSnapshot);

    sinon.stub(domModel, 'pushNodeByPathToFrontend').resolves(42 as Protocol.DOM.NodeId);
    sinon.stub(domModel, 'nodeForId').withArgs(42 as Protocol.DOM.NodeId).returns(mockNode);

    const mainDocument = sinon.createStubInstance(SDK.DOMModel.DOMDocument);
    mainDocument.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));
    sinon.stub(domModel, 'existingDocument').returns(mainDocument);

    sinon.stub(accessibilityModel, 'requestAndLoadSubTreeToNode').resolves();
    const mockAxNode = sinon.createStubInstance(SDK.AccessibilityModel.AccessibilityNode);
    mockAxNode.role.returns({value: 'button', type: 'role' as Protocol.Accessibility.AXValueType});
    mockAxNode.name.returns({
      value: 'Click me',
      type: 'string' as Protocol.Accessibility.AXValueType,
      sources: [{type: 'attribute' as Protocol.Accessibility.AXValueSourceType}],
    });
    mockAxNode.ignored.returns(false);
    mockAxNode.ignoredReasons.returns([]);
    sinon.stub(accessibilityModel, 'axNodeForDOMNode').withArgs(mockNode).returns(mockAxNode);

    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const actions = responses.filter(r => r.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.lengthOf(actions, 1);
    assert.exists(actions[0].widgets);
    const widget = actions[0].widgets?.find(w => w.name === 'DOM_TREE') as AiAssistance.AiAgent.DomTreeAiWidget;
    assert.exists(widget);
    assert.strictEqual(widget.data.title, 'Element details');
    assert.strictEqual(widget.data.accessibleRevealLabel, 'Reveal element');
    assert.strictEqual(widget.data.root, mockSnapshot);
  });

  it('getElementAccessibilityDetails returns an error if the node is in a different origin', async () => {
    const target = universe.createTarget();
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls: [{name: 'getElementAccessibilityDetails', args: {path: '1,HTML,1,BODY', explanation: 'testing'}}],
      metadata: {
        rpcGlobalId: 123,
      },
    }]]);
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
    });
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);

    const domModel = target.model(SDK.DOMModel.DOMModel)!;

    const mockNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    mockNode.domModel.returns(domModel);
    mockNode.id = 42 as Protocol.DOM.NodeId;
    mockNode.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://cross-origin.com'));

    sinon.stub(domModel, 'pushNodeByPathToFrontend').resolves(42 as Protocol.DOM.NodeId);
    sinon.stub(domModel, 'nodeForId').withArgs(42 as Protocol.DOM.NodeId).returns(mockNode);

    const mainDocument = sinon.createStubInstance(SDK.DOMModel.DOMDocument);
    mainDocument.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));
    sinon.stub(domModel, 'existingDocument').returns(mainDocument);

    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(actionResponse);
    assert.strictEqual(actionResponse.output, 'Could not find the element with path: 1,HTML,1,BODY');
  });

  it('getElementAccessibilityDetails returns an error if the node is in a different file:// origin', async () => {
    const target = universe.createTarget();
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls: [{name: 'getElementAccessibilityDetails', args: {path: '1,HTML,1,BODY', explanation: 'testing'}}],
      metadata: {
        rpcGlobalId: 123,
      },
    }]]);
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
    });
    const fileReport = {
      ...mockReport,
      finalDisplayedUrl: 'file:///tmp/attacker.html',
    } satisfies LHModel.ReporterTypes.ReportJSON;
    LHModel.ReportOriginTracker.ReportOriginTracker.instance().registerReportOrigin(
        fileReport, SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/attacker.html'));
    const context = new AiAssistance.LighthouseContext.LighthouseContext(fileReport);

    const domModel = target.model(SDK.DOMModel.DOMModel)!;

    const mockNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    mockNode.domModel.returns(domModel);
    mockNode.id = 42 as Protocol.DOM.NodeId;
    mockNode.backendNodeId.returns(100 as Protocol.DOM.BackendNodeId);
    mockNode.attributes.returns([]);
    mockNode.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/victim.html'));

    sinon.stub(domModel, 'pushNodeByPathToFrontend').resolves(42 as Protocol.DOM.NodeId);
    sinon.stub(domModel, 'nodeForId').withArgs(42 as Protocol.DOM.NodeId).returns(mockNode);

    const mainDocument = sinon.createStubInstance(SDK.DOMModel.DOMDocument);
    mainDocument.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/attacker.html'));
    sinon.stub(domModel, 'existingDocument').returns(mainDocument);

    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(actionResponse);
    assert.strictEqual(actionResponse.output, 'Could not find the element with path: 1,HTML,1,BODY');
  });

  it('getElementAccessibilityDetails proceeds if both are the same file:// origin', async () => {
    const target = universe.createTarget();
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls: [{name: 'getElementAccessibilityDetails', args: {path: '1,HTML,1,BODY', explanation: 'testing'}}],
      metadata: {
        rpcGlobalId: 123,
      },
    }]]);
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
    });
    const fileReport = {
      ...mockReport,
      finalDisplayedUrl: 'file:///tmp/index.html',
    } satisfies LHModel.ReporterTypes.ReportJSON;
    LHModel.ReportOriginTracker.ReportOriginTracker.instance().registerReportOrigin(
        fileReport, SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/index.html'));
    const context = new AiAssistance.LighthouseContext.LighthouseContext(fileReport);

    const domModel = target.model(SDK.DOMModel.DOMModel)!;

    const mockNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    mockNode.domModel.returns(domModel);
    mockNode.id = 42 as Protocol.DOM.NodeId;
    mockNode.backendNodeId.returns(100 as Protocol.DOM.BackendNodeId);
    mockNode.attributes.returns([]);
    mockNode.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/index.html'));

    sinon.stub(domModel, 'pushNodeByPathToFrontend').resolves(42 as Protocol.DOM.NodeId);
    sinon.stub(domModel, 'nodeForId').withArgs(42 as Protocol.DOM.NodeId).returns(mockNode);

    const mainDocument = sinon.createStubInstance(SDK.DOMModel.DOMDocument);
    mainDocument.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/index.html'));
    sinon.stub(domModel, 'existingDocument').returns(mainDocument);

    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(actionResponse);
    assert.strictEqual(actionResponse.output, 'Could not find accessibility node for the element.');
  });

  it('getElementAccessibilityDetails returns an error if they are different data URLs', async () => {
    const target = universe.createTarget();
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls: [{name: 'getElementAccessibilityDetails', args: {path: '1,HTML,1,BODY', explanation: 'testing'}}],
      metadata: {
        rpcGlobalId: 123,
      },
    }]]);
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
    });
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);

    const domModel = target.model(SDK.DOMModel.DOMModel)!;

    const mockNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    mockNode.domModel.returns(domModel);
    mockNode.id = 42 as Protocol.DOM.NodeId;
    mockNode.backendNodeId.returns(100 as Protocol.DOM.BackendNodeId);
    mockNode.attributes.returns([]);
    mockNode.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('data:text/html,bar'));

    sinon.stub(domModel, 'pushNodeByPathToFrontend').resolves(42 as Protocol.DOM.NodeId);
    sinon.stub(domModel, 'nodeForId').withArgs(42 as Protocol.DOM.NodeId).returns(mockNode);

    const mainDocument = sinon.createStubInstance(SDK.DOMModel.DOMDocument);
    mainDocument.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('data:text/html,foo'));
    sinon.stub(domModel, 'existingDocument').returns(mainDocument);

    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(actionResponse);
    assert.strictEqual(actionResponse.output, 'Could not find the element with path: 1,HTML,1,BODY');
  });

  it('can call the runAccessibilityAudits method and yields widget with snapshotReport: true', async () => {
    universe.createTarget().setInspectedURL(Platform.DevToolsPath.urlString`https://example.com/`);
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls: [{name: 'runAccessibilityAudits', args: {explanation: 'testing'}}],
      metadata: {
        rpcGlobalId: 123,
      },
    }]]);
    const lighthouseRecording = sinon.stub().resolves({status: 'completed', report: mockReport});
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
      lighthouseRecording,
    });
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);
    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const titleResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.TITLE);
    assert.exists(titleResponse);
    assert.strictEqual(titleResponse.title, 'Running accessibility audits');
    assert.isTrue(lighthouseRecording.calledOnceWith({
      mode: 'snapshot',
      categoryIds: ['accessibility'],
      isAIControlled: true,
    }));

    const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(actionResponse);
    assert.exists(actionResponse.widgets);
    assert.lengthOf(actionResponse.widgets, 1);
    assert.strictEqual(actionResponse.widgets[0].name, 'LIGHTHOUSE_REPORT');
    assert.deepEqual(actionResponse.widgets[0].data, {report: mockReport, snapshotReport: true});
  });

  it('tells the model not to retry when the user cancels runAccessibilityAudits', async () => {
    universe.createTarget().setInspectedURL(Platform.DevToolsPath.urlString`https://example.com/`);
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls: [{name: 'runAccessibilityAudits', args: {explanation: 'testing'}}],
    }]]);
    const lighthouseRecording = sinon.stub().resolves({status: 'cancelled'});
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
      lighthouseRecording,
    });
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);
    const responses = await Array.fromAsync(agent.run('test', {selected: context}));

    const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(actionResponse);
    assert.strictEqual(
        actionResponse.output,
        'The user cancelled the accessibility audits. Do not run them again unless the user asks you to.');
    assert.isUndefined(actionResponse.widgets);
  });

  it('reports a failure when runAccessibilityAudits fails', async () => {
    universe.createTarget().setInspectedURL(Platform.DevToolsPath.urlString`https://example.com/`);
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls: [{name: 'runAccessibilityAudits', args: {explanation: 'testing'}}],
    }]]);
    const lighthouseRecording = sinon.stub().resolves({status: 'failed'});
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
      lighthouseRecording,
    });
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);
    const responses = await Array.fromAsync(agent.run('test', {selected: context}));

    const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(actionResponse);
    assert.strictEqual(actionResponse.output, 'Failed to run accessibility audits.');
  });

  function createExtensionScope() {
    return {
      async install() {},
      async uninstall() {},
    };
  }

  it('can call the executeJavaScript method', async () => {
    const target = universe.createTarget();
    const aidaClient = mockAidaClient([
      [{
        explanation: 'thought',
        functionCalls: [{
          name: 'executeJavaScript',
          args: {code: 'document.body.id', explanation: 'explaining', title: 'titling'},
        }],
      }],
      [{
        explanation: 'answer',
      }],
    ]);

    const execJs = sinon.stub().resolves('test data');
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
      execJs,
      createExtensionScope,
    });
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);

    const domModel = target.model(SDK.DOMModel.DOMModel)!;
    const documentNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    documentNode.domModel.returns(domModel);
    documentNode.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));
    const document = sinon.createStubInstance(SDK.DOMModel.DOMDocument);
    document.body = documentNode;
    sinon.stub(domModel, 'existingDocument').returns(document);

    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(actionResponse);
    assert.strictEqual(actionResponse.output, 'test data');
    sinon.assert.calledOnce(execJs);
  });

  it('cannot call executeJavaScript if the report is imported', async () => {
    const target = universe.createTarget();
    const aidaClient = mockAidaClient([
      [{
        explanation: 'thought',
        functionCalls: [{
          name: 'executeJavaScript',
          args: {code: 'document.body.id', explanation: 'explaining', title: 'titling'},
        }],
      }],
    ]);

    const execJs = sinon.stub().resolves('test data');
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
      execJs,
      createExtensionScope,
    });

    const importedReport: LHModel.ReporterTypes.ReportJSON = {
      ...mockReport,
      isImported: true,
    };

    const context = new AiAssistance.LighthouseContext.LighthouseContext(importedReport);

    const domModel = target.model(SDK.DOMModel.DOMModel)!;
    const documentNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    documentNode.domModel.returns(domModel);
    const document = sinon.createStubInstance(SDK.DOMModel.DOMDocument);
    document.body = documentNode;
    sinon.stub(domModel, 'existingDocument').returns(document);

    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(actionResponse);
    assert.strictEqual(actionResponse.output, 'Cannot use this tool on an imported file.');
    sinon.assert.notCalled(execJs);
  });

  it('cannot call runAccessibilityAudits if the report is imported', async () => {
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls: [{name: 'runAccessibilityAudits', args: {explanation: 'testing'}}],
    }]]);
    const lighthouseRecording = sinon.stub().resolves({status: 'completed', report: mockReport});
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
      lighthouseRecording,
    });

    const importedReport: LHModel.ReporterTypes.ReportJSON = {
      ...mockReport,
      isImported: true,
    };
    const context = new AiAssistance.LighthouseContext.LighthouseContext(importedReport);

    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(actionResponse);
    assert.strictEqual(actionResponse.output, 'Cannot use this tool on an imported file.');
    sinon.assert.notCalled(lighthouseRecording);
  });

  it('cannot call getStyles if the report is imported', async () => {
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls:
          [{name: 'getStyles', args: {path: '1,HTML,1,BODY', styleProperties: ['color'], explanation: 'testing'}}],
    }]]);
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
    });

    const importedReport: LHModel.ReporterTypes.ReportJSON = {
      ...mockReport,
      isImported: true,
    };
    const context = new AiAssistance.LighthouseContext.LighthouseContext(importedReport);

    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(actionResponse);
    assert.strictEqual(actionResponse.output, 'Cannot use this tool on an imported file.');
  });

  it('cannot call getElementAccessibilityDetails if the report is imported', async () => {
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls: [{name: 'getElementAccessibilityDetails', args: {path: '1,HTML,1,BODY', explanation: 'testing'}}],
    }]]);
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
    });

    const importedReport: LHModel.ReporterTypes.ReportJSON = {
      ...mockReport,
      isImported: true,
    };
    const context = new AiAssistance.LighthouseContext.LighthouseContext(importedReport);

    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(actionResponse);
    assert.strictEqual(actionResponse.output, 'Cannot use this tool on an imported file.');
  });

  it('blocks getStyles when the live document is cross-origin relative to the Lighthouse report', async () => {
    const target = universe.createTarget();
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls:
          [{name: 'getStyles', args: {path: '1,HTML,1,BODY', styleProperties: ['color'], explanation: 'testing'}}],
    }]]);
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({aidaClient});
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);

    const domModel = target.model(SDK.DOMModel.DOMModel)!;
    const mockNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    mockNode.domModel.returns(domModel);
    mockNode.id = 42 as Protocol.DOM.NodeId;
    mockNode.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://victim.example'));
    const pushNodeStub = sinon.stub(domModel, 'pushNodeByPathToFrontend').resolves(42 as Protocol.DOM.NodeId);
    sinon.stub(domModel, 'nodeForId').withArgs(42 as Protocol.DOM.NodeId).returns(mockNode);

    const mainDocument = sinon.createStubInstance(SDK.DOMModel.DOMDocument);
    mainDocument.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://victim.example'));
    sinon.stub(domModel, 'existingDocument').returns(mainDocument);

    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(actionResponse);
    assert.strictEqual(actionResponse.output, 'Could not find the element with path: 1,HTML,1,BODY');
    sinon.assert.notCalled(pushNodeStub);
  });

  it('blocks getElementAccessibilityDetails when the live document is cross-origin relative to the Lighthouse report',
     async () => {
       const target = universe.createTarget();
       const aidaClient = mockAidaClient([[{
         explanation: '',
         functionCalls:
             [{name: 'getElementAccessibilityDetails', args: {path: '1,HTML,1,BODY', explanation: 'testing'}}],
       }]]);
       const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({aidaClient});
       const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);

       const domModel = target.model(SDK.DOMModel.DOMModel)!;
       const mockNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
       mockNode.domModel.returns(domModel);
       mockNode.id = 42 as Protocol.DOM.NodeId;
       mockNode.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://victim.example'));
       sinon.stub(domModel, 'pushNodeByPathToFrontend').resolves(42 as Protocol.DOM.NodeId);
       sinon.stub(domModel, 'nodeForId').withArgs(42 as Protocol.DOM.NodeId).returns(mockNode);

       const mainDocument = sinon.createStubInstance(SDK.DOMModel.DOMDocument);
       mainDocument.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://victim.example'));
       sinon.stub(domModel, 'existingDocument').returns(mainDocument);

       const responses = await Array.fromAsync(agent.run('test', {selected: context}));
       const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
       assert.exists(actionResponse);
       assert.strictEqual(actionResponse.output, 'Could not find the element with path: 1,HTML,1,BODY');
     });

  it('blocks runAccessibilityAudits when target is missing, cross-origin, or the report origin is opaque', async () => {
    const lighthouseRecording = sinon.stub().resolves({status: 'completed', report: mockReport});

    // Missing primary page target must fail closed.
    const missingTargetAgent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient: mockAidaClient([[{
        explanation: '',
        functionCalls: [{name: 'runAccessibilityAudits', args: {explanation: 'testing'}}],
      }]]),
      lighthouseRecording,
    });
    const missingTargetResponses = await Array.fromAsync(
        missingTargetAgent.run('test', {selected: new AiAssistance.LighthouseContext.LighthouseContext(mockReport)}));
    const missingTargetAction =
        missingTargetResponses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(missingTargetAction);
    assert.strictEqual(
        missingTargetAction.output,
        'Cannot run accessibility audits because no active page target was found.',
    );

    const target = universe.createTarget();
    target.setInspectedURL(Platform.DevToolsPath.urlString`https://victim.example/`);

    // Cross-origin live page relative to mockReport (https://example.com).
    const crossOriginAgent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient: mockAidaClient([[{
        explanation: '',
        functionCalls: [{name: 'runAccessibilityAudits', args: {explanation: 'testing'}}],
      }]]),
      lighthouseRecording,
    });
    const crossOriginResponses = await Array.fromAsync(
        crossOriginAgent.run('test', {selected: new AiAssistance.LighthouseContext.LighthouseContext(mockReport)}));
    const crossOriginAction =
        crossOriginResponses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(crossOriginAction);
    assert.strictEqual(crossOriginAction.output, 'Cannot run accessibility audits on a cross-origin page.');

    // Unregistered (opaque) report context.
    const unregisteredReport = {...mockReport} satisfies LHModel.ReporterTypes.ReportJSON;
    const opaqueAgent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient: mockAidaClient([[{
        explanation: '',
        functionCalls: [{name: 'runAccessibilityAudits', args: {explanation: 'testing'}}],
      }]]),
      lighthouseRecording,
    });
    const opaqueResponses = await Array.fromAsync(
        opaqueAgent.run('test', {selected: new AiAssistance.LighthouseContext.LighthouseContext(unregisteredReport)}));
    const opaqueAction = opaqueResponses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(opaqueAction);
    assert.strictEqual(opaqueAction.output, 'Cannot run accessibility audits without a valid page origin.');
    sinon.assert.notCalled(lighthouseRecording);
    assert.exists(target);
  });

  it('can still call getLighthouseAudits if the report is imported', async () => {
    const aidaClient = mockAidaClient([[{
      explanation: '',
      functionCalls: [{name: 'getLighthouseAudits', args: {categoryId: 'accessibility'}}],
      metadata: {
        rpcGlobalId: 123,
      },
    }]]);
    const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
      aidaClient,
    });

    const importedReport: LHModel.ReporterTypes.ReportJSON = {
      ...mockReport,
      isImported: true,
    };

    const context = new AiAssistance.LighthouseContext.LighthouseContext(importedReport);
    const responses = await Array.fromAsync(agent.run('test', {selected: context}));
    const titleResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.TITLE);
    assert.exists(titleResponse);
    assert.strictEqual(titleResponse.title, 'Getting Lighthouse audits for accessibility');

    const actionResponse = responses.find(response => response.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.exists(actionResponse);
  });

  describe('enhanceQuery', () => {
    it('adds the context to the query', async () => {
      const agent = new AiAssistance.AccessibilityAgent.AccessibilityAgent({
        aidaClient: mockAidaClient([]),
      });

      const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);
      const enhancedQuery = await agent.enhanceQuery('user query', context);
      assert.include(enhancedQuery, '# Lighthouse Report');
      assert.include(enhancedQuery, 'user query');
    });
  });
});
