// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import {MockAidaAbortError, mockAidaClient} from '../../testing/AiAssistanceHelpers.js';
import {updateHostConfig} from '../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import {TraceLoader} from '../../testing/TraceLoader.js';
import type * as LHModel from '../lighthouse/lighthouse.js';
import type * as Trace from '../trace/trace.js';

import * as AiAssistance from './ai_assistance.js';

const SKILLS = AiAssistance.SkillRegistry.SKILLS;
const PerformanceTraceFormatter = AiAssistance.PerformanceTraceFormatter.PerformanceTraceFormatter;

function assertIsFunctionResponse(part: Host.AidaClient.Part): asserts part is Host.AidaClient.FunctionResponsePart {
  assert.isTrue('functionResponse' in part);
}

function assertIsTextPart(part: Host.AidaClient.Part|undefined): asserts part is {text: string} {
  assert.isDefined(part);
  assert.isTrue('text' in part);
}

function getFunctionDeclarations(
    aidaClient: sinon.SinonStubbedInstance<Host.AidaClient.AidaClient>,
    callIndex: number,
    ): Host.AidaClient.FunctionDeclaration[] {
  assert.isAbove(aidaClient.doConversation.callCount, callIndex);
  const callArgs = aidaClient.doConversation.getCall(callIndex).args[0];
  return callArgs.function_declarations ?? [];
}

function getSentPromptText(
    aidaClient: sinon.SinonStubbedInstance<Host.AidaClient.AidaClient>,
    callIndex: number,
    ): string {
  const part = aidaClient.doConversation.getCall(callIndex).args[0].current_message.parts[0];
  assertIsTextPart(part);
  return part.text;
}

function getContextChangeResponse(
    responses: AiAssistance.AiAgent.ResponseData[],
    ): AiAssistance.AiAgent.ContextChangeResponse {
  const contextChange = responses.find(
      (r): r is AiAssistance.AiAgent.ContextChangeResponse =>
          r.type === AiAssistance.AiAgent.ResponseType.CONTEXT_CHANGE,
  );
  assert.exists(contextChange, 'Expected a CONTEXT_CHANGE response');
  return contextChange;
}

describe('AiAgent2', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;

  beforeEach(() => {
    universe = new TestUniverse();
    sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(universe.targetManager);
  });

  const defaultOriginLock = (): AiAssistance.Tool.OriginLockState => ({status: 'UNINITIALIZED'});
  const establishedOriginLock = (): AiAssistance.Tool.OriginLockState => ({
    status: 'ESTABLISHED_ORIGIN',
    origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
  });

  it('retrieves userTier from hostConfig', () => {
    updateHostConfig({
      devToolsAiV2Architecture: {
        userTier: 'TESTERS',
      },
    });
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient: mockAidaClient(), originLock: defaultOriginLock});
    assert.strictEqual(agent.userTier, 'TESTERS');
  });
  it('registers all expected skills', () => {
    assert.deepEqual(Object.keys(SKILLS).sort(),
                     ['styling', 'network', 'performance', 'storage', 'sources', 'lighthouse', 'webmcp'].sort());
  });

  it('accepts changeManager in options and passes it to tools', async () => {
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['styling']}}],
      }],
      [{
        explanation: '',
        functionCalls: [{name: 'executeJavaScript', args: {action: 'console.log(1)'}}],
      }],
      [{
        explanation: 'Done',
      }],
    ]);
    const changeManager = new AiAssistance.ChangeManager.ChangeManager(universe.targetManager);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, changeManager, originLock: defaultOriginLock});

    const executeJsTool = AiAssistance.ToolRegistry.ToolRegistry.get('executeJavaScript');
    assert.exists(executeJsTool);
    const handlerStub = sinon.stub(executeJsTool, 'handler').resolves({result: 'mocked result'});

    await Array.fromAsync(agent.run('question', {selected: null}));

    sinon.assert.calledOnce(handlerStub);
    const [, context] = handlerStub.getCall(0).args;
    assert.strictEqual(context.changeManager, changeManager);
  });

  it('passes established origin to tools in context', async () => {
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['styling']}}],
      }],
      [{
        explanation: '',
        functionCalls: [{name: 'executeJavaScript', args: {action: 'console.log(1)'}}],
      }],
      [{
        explanation: 'Done',
      }],
    ]);
    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const agent = new AiAssistance.AiAgent2.AiAgent2({
      aidaClient,
      originLock: () => ({status: 'ESTABLISHED_ORIGIN' as const, origin}),
    });

    const executeJsTool = AiAssistance.ToolRegistry.ToolRegistry.get('executeJavaScript');
    assert.exists(executeJsTool);
    const handlerStub = sinon.stub(executeJsTool, 'handler').resolves({result: 'mocked result'});

    await Array.fromAsync(agent.run('question', {selected: null}));

    sinon.assert.calledOnce(handlerStub);
    const [, context] = handlerStub.getCall(0).args;
    assert.deepEqual(context.getOriginLock?.(), {status: 'ESTABLISHED_ORIGIN', origin});
  });

  it('can learn a skill', async () => {
    const aidaClient = mockAidaClient();
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    // We expect the generated skill file to be available because we built it.
    // If it fails, we might need to mock the import or ensure the build target runs.
    const result = await agent.learnSkill(['styling']);
    assert.isTrue(result.includes(SKILLS.styling.instructions));
    assert.isTrue(agent.activeSkills.has('styling'));
  });

  it('appends compressed data formats to performance skill instructions when learned, but not in the unloaded manifest',
     async () => {
       const aidaClient = mockAidaClient([[{explanation: 'Done'}]]);
       const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

       await Array.fromAsync(agent.run('question', {selected: null}));
       const learnSkillsDeclaration = getFunctionDeclarations(aidaClient, 0).find(d => d.name === 'learnSkills');
       assert.exists(learnSkillsDeclaration);
       assert.include(learnSkillsDeclaration.description, SKILLS.performance.description);
       assert.notInclude(learnSkillsDeclaration.description, '# References');
       assert.notInclude(learnSkillsDeclaration.description, '## Network request data format');
       assert.notInclude(learnSkillsDeclaration.description, '## Call frame data format');
       assert.notInclude(learnSkillsDeclaration.description,
                         PerformanceTraceFormatter.networkDataFormatDescription.trim());
       assert.notInclude(learnSkillsDeclaration.description,
                         PerformanceTraceFormatter.callFrameDataFormatDescription.trim());

       const learnResult = await agent.learnSkill(['performance']);
       assert.include(learnResult, '# Investigation Workflow');
       assert.include(learnResult, '# References');
       assert.include(learnResult, '## Network request data format');
       assert.include(learnResult, '## Call frame data format');
       assert.include(learnResult, PerformanceTraceFormatter.networkDataFormatDescription.trim());
       assert.include(learnResult, PerformanceTraceFormatter.callFrameDataFormatDescription.trim());

       const secondLearnResult = await agent.learnSkill(['performance']);
       assert.strictEqual(
           secondLearnResult,
           'Error: Skill \'performance\' is already loaded. Call its tools directly instead of invoking learnSkills for \'performance\' again.');
       assert.notInclude(secondLearnResult, '# References');
       assert.notInclude(secondLearnResult, '## Network request data format');
       assert.notInclude(secondLearnResult, '## Call frame data format');
       assert.notInclude(secondLearnResult, PerformanceTraceFormatter.networkDataFormatDescription.trim());
       assert.notInclude(secondLearnResult, PerformanceTraceFormatter.callFrameDataFormatDescription.trim());
     });

  describe('end-to-end trace formatting integration', () => {
    let traceContext: AiAssistance.PerformanceTraceContext.PerformanceTraceContext;
    let agent: AiAssistance.AiAgent2.AiAgent2;

    beforeEach(async function() {
      const trace = await TraceLoader.traceEngine(this, 'render-blocking-requests.json.gz');
      traceContext = AiAssistance.PerformanceTraceContext.PerformanceTraceContext.fromParsedTrace(
          trace, universe.targetManager, undefined, universe.debuggerWorkspaceBinding);
      agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient: mockAidaClient(), originLock: defaultOriginLock});
    });

    it('auto-loads performance and deduplicates facts when trace context is attached', async () => {
      const enhancedQuery = await agent.enhanceQuery('q1', traceContext);
      const referencesHeading = '# References';
      const networkHeading = '## Network request data format';
      const networkDescription = PerformanceTraceFormatter.networkDataFormatDescription.trim();
      assert.include(enhancedQuery, 'Skill performance loaded. Instructions:');
      assert.include(enhancedQuery, referencesHeading);
      assert.include(enhancedQuery, '## Call frame data format');
      assert.include(enhancedQuery, networkHeading);
      assert.include(enhancedQuery, networkDescription);
      assert.include(enhancedQuery, PerformanceTraceFormatter.callFrameDataFormatDescription.trim());
      assert.strictEqual(enhancedQuery.indexOf(referencesHeading), enhancedQuery.lastIndexOf(referencesHeading));
      assert.strictEqual(enhancedQuery.indexOf(networkHeading), enhancedQuery.lastIndexOf(networkHeading));
      assert.strictEqual(enhancedQuery.indexOf(networkDescription), enhancedQuery.lastIndexOf(networkDescription));
      const criticalNetworkIndex = enhancedQuery.indexOf('# Critical network requests');
      assert.isAbove(criticalNetworkIndex, -1);
      assert.isBelow(enhancedQuery.indexOf(networkHeading), criticalNetworkIndex);

      const learnResult = await agent.learnSkill(['performance']);
      assert.strictEqual(
          learnResult,
          'Error: Skill \'performance\' is already loaded. Call its tools directly instead of invoking learnSkills for \'performance\' again.');
    });

    it('deduplicates facts when learnSkill precedes context attachment', async () => {
      const learnResult = await agent.learnSkill(['performance']);
      assert.include(learnResult, '## Network request data format');
      assert.include(learnResult, '## Call frame data format');

      const enhancedQuery = await agent.enhanceQuery('q1', traceContext);
      assert.include(enhancedQuery, '# Critical network requests');
      assert.notInclude(enhancedQuery, '# References');
      assert.notInclude(enhancedQuery, PerformanceTraceFormatter.networkDataFormatDescription.trim());
    });
  });

  it('prevents duplicate loading', async () => {
    const aidaClient = mockAidaClient();
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    await agent.learnSkill(['styling']);
    const result = await agent.learnSkill(['styling']);

    assert.strictEqual(
        result,
        'Error: Skill \'styling\' is already loaded. Call its tools directly instead of invoking learnSkills for \'styling\' again.');
  });

  it('handles invalid skill names gracefully', async () => {
    const aidaClient = mockAidaClient();
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    // @ts-expect-error
    const result = await agent.learnSkill(['non-existent-skill']);
    const expectedValidSkills = AiAssistance.SkillRegistry.getAvailableSkills().map(skill => skill.name).join(', ');
    assert.strictEqual(result, `Failed to load skill non-existent-skill. Valid skills are: ${expectedValidSkills}.`);
  });

  it('can run a conversation flow', async () => {
    const aidaClient = mockAidaClient([[{
      explanation: 'This is the answer.',
    }]]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    const responses = await Array.fromAsync(agent.run('question', {selected: null}));

    const answerResponse = responses.find(r => r.type === AiAssistance.AiAgent.ResponseType.ANSWER);
    assert.isDefined(answerResponse);
    assert.propertyVal(answerResponse, 'text', 'This is the answer.');

    sinon.assert.callCount(aidaClient.doConversation, 1);
    const callArgs = aidaClient.doConversation.getCall(0).args[0];
    assert.propertyVal(callArgs, 'client_feature', Host.AidaClient.ClientFeature.CHROME_DEVTOOLS_V2_AGENT);
  });

  it('trims surrounding whitespace and skips whitespace-only streaming chunks', async () => {
    const aidaClient = mockAidaClient([[
      {explanation: '  \n  '},
      {explanation: '  Partial answer\n'},
      {explanation: '  Partial answer is complete.\n\n'},
    ]]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    const responses = await Array.fromAsync(agent.run('question', {selected: null}));
    const answers = responses.filter((response): response is AiAssistance.AiAgent.AnswerResponse =>
                                         response.type === AiAssistance.AiAgent.ResponseType.ANSWER);

    assert.lengthOf(answers, 2);
    assert.isFalse(answers[0].complete);
    assert.strictEqual(answers[0].text, 'Partial answer');
    assert.isTrue(answers[1].complete);
    assert.strictEqual(answers[1].text, 'Partial answer is complete.');
  });

  it('handles learning skills correctly (UI step and AIDA response)', async () => {
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['styling']}}],
      }],
      [{
        explanation: 'I have learned the styling skill.',
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    const responses = await Array.fromAsync(agent.run('question', {selected: null}));

    // Verify UI step
    const titleResponse = responses.find(r => r.type === AiAssistance.AiAgent.ResponseType.TITLE);
    assert.isDefined(titleResponse);
    assert.propertyVal(titleResponse, 'title', 'Learning skill: CSS and styling');

    const actionResponse = responses.find(r => r.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.isDefined(actionResponse);
    assert.deepEqual(actionResponse.action, {kind: 'call', code: 'learnSkills(\'styling\')'});
    assert.propertyVal(actionResponse, 'toolName', 'learnSkills');
    assert.deepEqual(actionResponse.loadedSkills, ['styling']);

    // Verify AIDA response contains skill instructions
    sinon.assert.callCount(aidaClient.doConversation, 2);
    const secondCallArgs = aidaClient.doConversation.getCall(1).args[0];
    const functionResponsePart = secondCallArgs.current_message.parts[0];
    assertIsFunctionResponse(functionResponsePart);
    const functionResponse = functionResponsePart.functionResponse;
    assert.propertyVal(functionResponse, 'name', 'learnSkills');

    const responseObj = functionResponse.response as {result: string, loadedSkills?: string[]};
    assert.property(responseObj, 'result');
    assert.isTrue(responseObj.result.includes(SKILLS.styling.instructions));
    assert.isUndefined(responseObj.loadedSkills);
  });

  it('populates loadedSkills only for newly loaded valid skills in learnSkills ACTION response', async () => {
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{
          name: 'learnSkills',
          args: {skills: ['styling', 'network', 'network', 'non-existent-skill']},
        }],
      }],
      [{
        explanation: 'Skills processed.',
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});
    await agent.learnSkill(['styling']);

    const responses = await Array.fromAsync(agent.run('question', {selected: null}));

    const actionResponse = responses.find(
        (r): r is AiAssistance.AiAgent.ActionResponse => r.type === AiAssistance.AiAgent.ResponseType.ACTION,
    );
    assert.isDefined(actionResponse);
    assert.deepEqual(actionResponse.loadedSkills, ['network']);
  });

  it('does not inject skills manifest into enhanceQuery without selected context', async () => {
    const aidaClient = mockAidaClient();
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    const firstQuery = await agent.enhanceQuery('test query');
    assert.strictEqual(firstQuery, 'test query');

    await agent.learnSkill(['styling']);

    const secondQuery = await agent.enhanceQuery('second query');
    assert.strictEqual(secondQuery, 'second query');
  });

  it('registers allowed tools of a skill dynamically upon learning', async () => {
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['styling']}}],
      }],
      [{
        explanation: 'I have learned the styling skill and getStyles is now available.',
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    await Array.fromAsync(agent.run('question', {selected: null}));

    // In the second call, getStyles should be registered as a function declaration
    const declarations = getFunctionDeclarations(aidaClient, 1);
    assert.exists(declarations.find(d => d.name === 'getStyles'));
  });

  it('delegates to the registered tool handler when invoked', async () => {
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['styling']}}],
      }],
      [{
        explanation: 'Now I will call getStyles',
        functionCalls: [{name: 'getStyles', args: {elements: [1], styleProperties: ['color'], explanation: 'testing'}}],
      }],
      [{
        explanation: 'Styling analyzed.',
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    const getStylesTool = AiAssistance.ToolRegistry.ToolRegistry.get('getStyles');
    assert.exists(getStylesTool);
    const handlerStub = sinon.stub(getStylesTool, 'handler').resolves({result: 'mocked style result'});

    const responses = await Array.fromAsync(agent.run('question', {selected: null}));

    // Verify that handler was called
    sinon.assert.calledOnce(handlerStub);
    const [args] = handlerStub.getCall(0).args;
    assert.deepEqual(args, {elements: [1], styleProperties: ['color'], explanation: 'testing'});

    // Verify AIDA response included tool output
    const hasTitle = responses.some(r => r.type === AiAssistance.AiAgent.ResponseType.TITLE &&
                                        r.title === 'Reading computed and source styles');
    assert.isTrue(hasTitle);
  });

  it('prevents duplicate tool declarations if multiple learned skills share the same tool', async () => {
    const aidaClient = mockAidaClient();
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    // Learn both skills. It should not throw a duplicate function declaration error.
    await agent.learnSkill(['styling', 'lighthouse']);
    assert.isTrue(agent.activeSkills.has('styling'));
    assert.isTrue(agent.activeSkills.has('lighthouse'));
  });

  it('enhances the query with the selected element description', async () => {
    const aidaClient = mockAidaClient([[{
      explanation: 'Answer',
    }]]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});
    const element = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    const nodeContext = new AiAssistance.DOMNodeContext.DOMNodeContext(element);
    sinon.stub(nodeContext, 'getPromptDetails').resolves('# Inspected element\n\nelement-description');

    const enhancedQuery = await agent.enhanceQuery('my query', nodeContext);

    assert.strictEqual(
        enhancedQuery,
        `Skill styling loaded. Instructions:\n${
            SKILLS.styling
                .instructions}\n\n# Inspected element\n\nelement-description\n\n# User request\n\nQUERY: my query`);
  });

  it('yields the selected element description in handleContextDetails', async () => {
    const aidaClient = mockAidaClient();
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});
    const element = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    const nodeContext = new AiAssistance.DOMNodeContext.DOMNodeContext(element);
    sinon.stub(nodeContext, 'getUserFacingDetails').resolves([{
      title: 'Data used',
      text: 'element-description',
    }]);

    const responses = await Array.fromAsync(agent.handleContextDetails(nodeContext));

    const contextResponse = responses.find(r => r.type === AiAssistance.AiAgent.ResponseType.CONTEXT);
    assert.exists(contextResponse);
    assert.deepEqual(contextResponse?.details, [{
                       title: 'Data used',
                       text: 'element-description',
                     }]);
    assert.isUndefined(contextResponse?.widgets);
  });

  it('yields context widgets in handleContextDetails if available', async () => {
    const aidaClient = mockAidaClient();
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});
    const element = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    const nodeContext = new AiAssistance.DOMNodeContext.DOMNodeContext(element);
    sinon.stub(nodeContext, 'getUserFacingDetails').resolves([{
      title: 'Data used',
      text: 'element-description',
    }]);
    const fakeWidget: AiAssistance.AiAgent.AiWidget = {
      name: 'CORE_VITALS',
      data: {
        parsedTrace: {} as Trace.TraceModel.ParsedTrace,
        insightSetKey: 'set-1',
      },
    };
    sinon.stub(nodeContext, 'getWidgets').resolves([fakeWidget]);

    const responses = await Array.fromAsync(agent.handleContextDetails(nodeContext));

    const contextResponse = responses.find(r => r.type === AiAssistance.AiAgent.ResponseType.CONTEXT);
    assert.exists(contextResponse);
    assert.deepEqual(contextResponse?.details, [{
                       title: 'Data used',
                       text: 'element-description',
                     }]);
    assert.deepEqual(contextResponse?.widgets, [fakeWidget]);
  });

  it('supports tools with side-effect approval flow (e.g. executeJavaScript)', async () => {
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['styling']}}],
      }],
      [{
        explanation: 'I will run JS code',
        functionCalls: [{
          name: 'executeJavaScript',
          args: {code: '$0.style.color = "red"', explanation: 'changing color', title: 'change color'},
        }],
      }],
      [{
        explanation: 'Style changed successfully.',
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    const executeJsTool = AiAssistance.ToolRegistry.ToolRegistry.get('executeJavaScript');
    assert.exists(executeJsTool);
    const handlerStub = sinon.stub(executeJsTool, 'handler');
    handlerStub.onFirstCall().resolves(
        {requiresApproval: true, description: 'This code may modify page content. Continue?'});
    handlerStub.onSecondCall().resolves({result: 'success'});

    const responses: AiAssistance.AiAgent.ResponseData[] = [];
    const runGenerator = agent.run('question', {selected: null});

    // Run until we hit the side effect approval
    let next = await runGenerator.next();
    while (!next.done) {
      const response = next.value;
      responses.push(response);
      if (response.type === AiAssistance.AiAgent.ResponseType.SIDE_EFFECT) {
        // Simulate user confirming the side effect
        response.confirm(AiAssistance.Tool.PermissionDecision.ALLOW_ONCE);
      }
      next = await runGenerator.next();
    }

    // Verify that handler was called twice: once for side-effect check, once for actual execution
    sinon.assert.calledTwice(handlerStub);

    // Verify first call didn't have approved: true
    const firstCallOpts = handlerStub.getCall(0).args[2];
    assert.isUndefined(firstCallOpts?.approved);

    // Verify second call had approved: true
    const secondCallOpts = handlerStub.getCall(1).args[2];
    assert.propertyVal(secondCallOpts, 'approved', true);

    // Verify final responses contain the side-effect and action result
    const sideEffectResponse = responses.find(r => r.type === AiAssistance.AiAgent.ResponseType.SIDE_EFFECT);
    assert.isDefined(sideEffectResponse);

    const actionResponses = responses.filter(r => r.type === AiAssistance.AiAgent.ResponseType.ACTION);
    assert.lengthOf(actionResponses, 3);
    assert.deepEqual(actionResponses[0].action, {kind: 'call', code: 'learnSkills(\'styling\')'});
    assert.deepEqual(actionResponses[1].action, {kind: 'javascript', code: '$0.style.color = "red"'});
    assert.isUndefined(actionResponses[1].output);
    assert.deepEqual(actionResponses[2].action, {kind: 'javascript', code: '$0.style.color = "red"'});
    assert.propertyVal(actionResponses[2], 'output', 'success');
  });

  it('maintains a static learnSkills description across multi-step skill loading', async () => {
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['styling']}}],
      }],
      [{
        explanation: 'I will load network now.',
        functionCalls: [{name: 'learnSkills', args: {skills: ['network']}}],
      }],
      [{
        explanation: 'Everything is loaded.',
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    await Array.fromAsync(agent.run('question', {selected: null}));

    sinon.assert.callCount(aidaClient.doConversation, 3);

    const assertLearnSkillsDescription = (callIndex: number): void => {
      const declarations = aidaClient.doConversation.getCall(callIndex).args[0].function_declarations ?? [];
      const learnSkills = declarations.find(d => d.name === 'learnSkills');
      assert.exists(learnSkills);
      assert.isTrue(learnSkills?.description.includes(`- styling: ${SKILLS.styling.description}`));
      assert.isTrue(learnSkills?.description.includes(`- network: ${SKILLS.network.description}`));
      assert.isTrue(learnSkills?.description.includes('MUST call `learnSkills`'));
      assert.isTrue(learnSkills?.description.includes('Do NOT call `learnSkills` for skills that were already loaded'));
    };

    assertLearnSkillsDescription(0);
    const firstCallDeclarations = aidaClient.doConversation.getCall(0).args[0].function_declarations ?? [];
    assert.exists(firstCallDeclarations.find(d => d.name === AiAssistance.AiAgent.SUGGEST_FOLLOW_UPS_FUNCTION_NAME));
    assertLearnSkillsDescription(1);
    assertLearnSkillsDescription(2);
  });

  it('falls back to document body for getExecutionContextNode when context is not DOMNodeContext', async () => {
    const target = universe.createTarget({url: 'https://example.com'});
    target.setInspectedURL(Platform.DevToolsPath.urlString`https://example.com`);
    const domModel = target.model(SDK.DOMModel.DOMModel);
    assert.exists(domModel);
    const mockDocument = sinon.createStubInstance(SDK.DOMModel.DOMDocument);
    mockDocument.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));
    const mockBodyNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    mockDocument.body = mockBodyNode;
    sinon.stub(domModel, 'existingDocument').returns(mockDocument);

    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['lighthouse']}}],
      }],
      [{
        explanation: '',
        functionCalls: [{name: 'executeJavaScript', args: {action: 'console.log(1)'}}],
      }],
      [{
        explanation: 'Done',
      }],
    ]);
    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const agent = new AiAssistance.AiAgent2.AiAgent2({
      aidaClient,
      originLock: () => ({status: 'ESTABLISHED_ORIGIN' as const, origin}),
    });

    const executeJsTool = AiAssistance.ToolRegistry.ToolRegistry.get('executeJavaScript');
    assert.exists(executeJsTool);
    const handlerStub = sinon.stub(executeJsTool, 'handler').resolves({result: 'mocked result'});

    await Array.fromAsync(agent.run('question', {selected: null}));

    sinon.assert.calledOnce(handlerStub);
    const [, context] = handlerStub.getCall(0).args;
    assert.strictEqual(context.getExecutionContextNode(), mockBodyNode);
  });

  describe('execution context node resolution', () => {
    function createMockDocumentForTarget(): sinon.SinonStubbedInstance<SDK.DOMModel.DOMDocument> {
      const target = universe.createTarget({url: 'https://example.com'});
      target.setInspectedURL(Platform.DevToolsPath.urlString`https://example.com`);
      const domModel = target.model(SDK.DOMModel.DOMModel);
      assert.exists(domModel);
      const mockDocument = sinon.createStubInstance(SDK.DOMModel.DOMDocument);
      mockDocument.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));
      sinon.stub(domModel, 'existingDocument').returns(mockDocument);
      return mockDocument;
    }

    async function resolveExecutionContextNode(): Promise<SDK.DOMModel.DOMNode|null> {
      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [{name: 'learnSkills', args: {skills: ['lighthouse']}}],
        }],
        [{
          explanation: '',
          functionCalls:
              [{name: 'executeJavaScript', args: {code: 'console.log(1)', explanation: 'test', title: 'test'}}],
        }],
        [{
          explanation: 'Done',
        }],
      ]);
      const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      const agent = new AiAssistance.AiAgent2.AiAgent2({
        aidaClient,
        originLock: () => ({status: 'ESTABLISHED_ORIGIN' as const, origin}),
      });

      const executeJsTool = AiAssistance.ToolRegistry.ToolRegistry.get('executeJavaScript');
      assert.exists(executeJsTool);
      const handlerStub = sinon.stub(executeJsTool, 'handler').resolves({result: 'mocked result'});

      await Array.fromAsync(agent.run('question', {selected: null}));

      sinon.assert.calledOnce(handlerStub);
      const [, context] = handlerStub.getCall(0).args;
      return context.getExecutionContextNode();
    }

    it('populates document body during preRun via documentElement child nodes', async () => {
      const mockDocument = createMockDocumentForTarget();
      const mockHtmlNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      const mockBodyNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      mockDocument.body = null;
      mockDocument.documentElement = mockHtmlNode;
      mockHtmlNode.getChildNodesPromise.callsFake(async () => {
        mockDocument.body = mockBodyNode;
        return [mockBodyNode];
      });

      const executionContextNode = await resolveExecutionContextNode();

      sinon.assert.calledOnce(mockHtmlNode.getChildNodesPromise);
      assert.strictEqual(executionContextNode, mockBodyNode);
    });

    it('skips requesting documentElement child nodes during preRun when body is already set', async () => {
      const mockDocument = createMockDocumentForTarget();
      const mockHtmlNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      const mockBodyNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      mockDocument.body = mockBodyNode;
      mockDocument.documentElement = mockHtmlNode;

      const executionContextNode = await resolveExecutionContextNode();

      sinon.assert.notCalled(mockHtmlNode.getChildNodesPromise);
      assert.strictEqual(executionContextNode, mockBodyNode);
    });

    it('falls back to documentElement for getExecutionContextNode when document has no body', async () => {
      const mockDocument = createMockDocumentForTarget();
      const mockHtmlNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      mockDocument.body = null;
      mockDocument.documentElement = mockHtmlNode;
      mockHtmlNode.getChildNodesPromise.resolves([]);

      const executionContextNode = await resolveExecutionContextNode();

      assert.strictEqual(executionContextNode, mockHtmlNode);
    });

    it('returns null for getExecutionContextNode when body and documentElement are absent', async () => {
      const mockDocument = createMockDocumentForTarget();
      mockDocument.body = null;
      mockDocument.documentElement = null;

      const executionContextNode = await resolveExecutionContextNode();

      assert.isNull(executionContextNode);
    });
  });

  it('does not provide createExtensionScope in tool context', async () => {
    const target = universe.createTarget({url: 'https://example.com'});
    target.setInspectedURL(Platform.DevToolsPath.urlString`https://example.com`);
    const domModel = target.model(SDK.DOMModel.DOMModel);
    assert.exists(domModel);
    const mockDocument = sinon.createStubInstance(SDK.DOMModel.DOMDocument);
    mockDocument.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));
    const mockBodyNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    mockBodyNode.domModel.returns(domModel);
    mockDocument.body = mockBodyNode;
    sinon.stub(domModel, 'existingDocument').returns(mockDocument);

    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['lighthouse']}}],
      }],
      [{
        explanation: '',
        functionCalls: [{name: 'executeJavaScript', args: {action: 'console.log(1)'}}],
      }],
      [{
        explanation: 'Done',
      }],
    ]);
    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const agent = new AiAssistance.AiAgent2.AiAgent2({
      aidaClient,
      originLock: () => ({status: 'ESTABLISHED_ORIGIN' as const, origin}),
    });

    const executeJsTool = AiAssistance.ToolRegistry.ToolRegistry.get('executeJavaScript');
    assert.exists(executeJsTool);
    const handlerStub = sinon.stub(executeJsTool, 'handler').resolves({result: 'mocked result'});

    await Array.fromAsync(agent.run('question', {selected: null}));

    sinon.assert.calledOnce(handlerStub);
    const [, context] = handlerStub.getCall(0).args;
    assert.isUndefined(context.createExtensionScope);
  });

  it('can learn storage skill and declare storage and cookie tools', async () => {
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['storage']}}],
      }],
      [{
        explanation: 'Storage skill learned.',
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    await Array.fromAsync(agent.run('question', {selected: null}));

    sinon.assert.callCount(aidaClient.doConversation, 2);
    const postLearnDeclarations = aidaClient.doConversation.getCall(1).args[0].function_declarations ?? [];
    const declaredNames = postLearnDeclarations.map(d => d.name);

    assert.include(declaredNames, 'listPageOrigins');
    assert.include(declaredNames, 'listStorageKeys');
    assert.include(declaredNames, 'getStorageValues');
    assert.include(declaredNames, 'listCookies');
    assert.include(declaredNames, 'getCookieValues');
    assert.include(declaredNames, 'getStorageBreakdown');
  });

  it('disables server logging when calling storage tools in AiAgent2', async () => {
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['storage']}}],
      }],
      [{
        explanation: 'I will list keys',
        functionCalls: [{name: 'listStorageKeys', args: {type: 'localStorage', origins: ['https://example.com']}}],
      }],
      [{
        explanation: 'Keys listed.',
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    const listStorageKeysTool = AiAssistance.ToolRegistry.ToolRegistry.get('listStorageKeys');
    assert.exists(listStorageKeysTool);
    const handlerStub = sinon.stub(listStorageKeysTool, 'handler').callsFake(async (_args, context) => {
      context.disableLogging();
      return {result: {storageKeysByOrigin: {}}};
    });

    await Array.fromAsync(agent.run('list keys', {selected: null}));

    sinon.assert.calledOnce(handlerStub);
    sinon.assert.callCount(aidaClient.doConversation, 3);
    const thirdCallArgs = aidaClient.doConversation.getCall(2).args[0];
    assert.isTrue(thirdCallArgs.metadata?.disable_user_content_logging);
  });

  async function runGetCookieValuesApprovalFlow(
      decision = AiAssistance.Tool.PermissionDecision.ALLOW_ONCE,
      {alwaysAllowedTools, permissionPrompt}: {
        alwaysAllowedTools?: AiAssistance.AlwaysAllowedTools.AlwaysAllowedTools,
        permissionPrompt?: AiAssistance.Tool.PermissionPrompt,
      } = {},
      ): Promise<{
    responses: AiAssistance.AiAgent.ResponseData[],
    handlerStub: sinon.SinonStub,
  }> {
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['storage']}}],
      }],
      [{
        explanation: 'Getting cookie values',
        functionCalls: [{
          name: 'getCookieValues',
          args: {cookieNames: ['session'], origins: ['https://example.com']},
        }],
      }],
      [{
        explanation: 'Cookie values retrieved.',
      }],
    ]);

    const sideEffectPromise = Promise.withResolvers<AiAssistance.Tool.PermissionDecision>();
    const agent = new AiAssistance.AiAgent2.AiAgent2({
      aidaClient,
      confirmSideEffectForTest: sinon.stub().returns(sideEffectPromise),
      originLock: defaultOriginLock,
      alwaysAllowedTools,
    });

    const getCookieValuesTool = AiAssistance.ToolRegistry.ToolRegistry.get('getCookieValues');
    assert.exists(getCookieValuesTool);
    if (permissionPrompt) {
      sinon.stub(getCookieValuesTool, 'permissionPrompt').value(permissionPrompt);
    }
    const handlerStub = sinon.stub(getCookieValuesTool, 'handler').callsFake(async (_args, context, options) => {
      context.disableLogging();
      if (options?.approved !== true) {
        return {
          requiresApproval: true,
          description: 'The AI wants to access cookie session on https://example.com.',
        };
      }
      return {result: {cookiesByOrigin: {'https://example.com': {cookies: []}}}};
    });

    sideEffectPromise.resolve(decision);
    const responses = await Array.fromAsync(agent.run('get cookie session', {selected: null}));
    return {responses, handlerStub};
  }

  it('handles getCookieValues approval flow in AiAgent2', async () => {
    const {responses, handlerStub} = await runGetCookieValuesApprovalFlow();

    sinon.assert.calledTwice(handlerStub);
    const actionResponses = responses.filter((r): r is AiAssistance.AiAgent.ActionResponse => r.type === 'action');
    assert.lengthOf(actionResponses, 3);
    assert.deepEqual(actionResponses[0].action, {kind: 'call', code: 'learnSkills(\'storage\')'});
    assert.deepEqual(actionResponses[1].action,
                     {kind: 'call', code: 'getCookieValues(["session"], ["https://example.com"])'});
    assert.isUndefined(actionResponses[1].output);
    assert.deepEqual(actionResponses[2].action,
                     {kind: 'call', code: 'getCookieValues(["session"], ["https://example.com"])'});
    assert.exists(actionResponses[2].output);
  });

  it('runs the tool with approved: true when the user picks ALLOW_ALWAYS', async () => {
    const {handlerStub} = await runGetCookieValuesApprovalFlow(AiAssistance.Tool.PermissionDecision.ALLOW_ALWAYS);

    sinon.assert.calledTwice(handlerStub);
    assert.propertyVal(handlerStub.getCall(1).args[2], 'approved', true);
  });

  describe('with always allowed tools', () => {
    beforeEach(() => {
      updateHostConfig({devToolsAiNaturalLanguageInterface: {enabled: true}});
    });

    it('stores the tool when the user picks ALLOW_ALWAYS', async () => {
      const alwaysAllowedTools = new AiAssistance.AlwaysAllowedTools.AlwaysAllowedTools(universe.settings);

      const {responses} = await runGetCookieValuesApprovalFlow(
          AiAssistance.Tool.PermissionDecision.ALLOW_ALWAYS,
          {alwaysAllowedTools, permissionPrompt: AiAssistance.Tool.PermissionPrompt.ALLOW_ONCE_OR_ALWAYS});

      assert.isTrue(alwaysAllowedTools.isAllowed(AiAssistance.Tool.ToolName.GET_COOKIE_VALUES));
      const cookieAction =
          responses.find((r): r is AiAssistance.AiAgent.ActionResponse =>
                             r.type === AiAssistance.AiAgent.ResponseType.ACTION && r.toolName === 'getCookieValues');
      assert.exists(cookieAction);
      assert.isFalse(cookieAction.autoApproved);
    });

    it('does not store the tool when the user picks ALLOW_ONCE', async () => {
      const alwaysAllowedTools = new AiAssistance.AlwaysAllowedTools.AlwaysAllowedTools(universe.settings);

      await runGetCookieValuesApprovalFlow(AiAssistance.Tool.PermissionDecision.ALLOW_ONCE, {alwaysAllowedTools});

      assert.isFalse(alwaysAllowedTools.isAllowed(AiAssistance.Tool.ToolName.GET_COOKIE_VALUES));
    });

    it('skips the prompt for an always-allowed tool with an ALLOW_ONCE_OR_ALWAYS prompt', async () => {
      const alwaysAllowedTools = new AiAssistance.AlwaysAllowedTools.AlwaysAllowedTools(universe.settings);
      alwaysAllowedTools.allow(AiAssistance.Tool.ToolName.GET_COOKIE_VALUES);

      const {responses, handlerStub} = await runGetCookieValuesApprovalFlow(
          AiAssistance.Tool.PermissionDecision.REJECT,
          {alwaysAllowedTools, permissionPrompt: AiAssistance.Tool.PermissionPrompt.ALLOW_ONCE_OR_ALWAYS});

      sinon.assert.calledOnce(handlerStub);
      assert.propertyVal(handlerStub.getCall(0).args[2], 'approved', true);
      assert.notExists(responses.find(r => r.type === AiAssistance.AiAgent.ResponseType.SIDE_EFFECT));
      const cookieAction =
          responses.find((r): r is AiAssistance.AiAgent.ActionResponse =>
                             r.type === AiAssistance.AiAgent.ResponseType.ACTION && r.toolName === 'getCookieValues');
      assert.exists(cookieAction);
      assert.isTrue(cookieAction.autoApproved);
    });

    it('sets autoApproved on CONTEXT_CHANGE when an always-allowed context tool skips the prompt', async () => {
      const alwaysAllowedTools = new AiAssistance.AlwaysAllowedTools.AlwaysAllowedTools(universe.settings);
      alwaysAllowedTools.allow(AiAssistance.Tool.ToolName.RECORD_PERFORMANCE_TRACE);

      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [{name: 'learnSkills', args: {skills: ['performance']}}],
        }],
        [{
          explanation: 'Recording trace',
          functionCalls: [{name: 'recordPerformanceTrace', args: {}}],
        }],
      ]);

      const agent = new AiAssistance.AiAgent2.AiAgent2({
        aidaClient,
        originLock: defaultOriginLock,
        alwaysAllowedTools,
      });

      const recordTraceTool: AiAssistance.Tool.ContextTool<Record<string, never>, AiAssistance.AIContext.AgentFocus>|
          undefined = AiAssistance.ToolRegistry.ToolRegistry.get('recordPerformanceTrace');
      assert.exists(recordTraceTool);
      sinon.stub(recordTraceTool, 'permissionPrompt').value(AiAssistance.Tool.PermissionPrompt.ALLOW_ONCE_OR_ALWAYS);
      const fakeContext =
          sinon.createStubInstance(AiAssistance.PerformanceTraceContext.PerformanceTraceContext, {getPromptFacts: []});
      const handlerStub = sinon.stub(recordTraceTool, 'handler').callsFake(async (_args, _capabilities, options) => {
        if (options?.approved !== true) {
          return {
            requiresApproval: true,
            description: 'Allow recording performance trace?',
          };
        }
        return {
          context: fakeContext,
          description: 'User recorded a performance trace',
        };
      });

      const responses = await Array.fromAsync(agent.run('measure performance', {selected: null}));

      sinon.assert.calledOnce(handlerStub);
      assert.propertyVal(handlerStub.getCall(0).args[2], 'approved', true);
      assert.notExists(responses.find(r => r.type === AiAssistance.AiAgent.ResponseType.SIDE_EFFECT));
      const contextChange = getContextChangeResponse(responses);
      assert.strictEqual(contextChange.toolName, 'recordPerformanceTrace');
      assert.isTrue(contextChange.autoApproved);
    });

    it('still prompts for an always-allowed tool with an ALLOW_ONCE prompt', async () => {
      const alwaysAllowedTools = new AiAssistance.AlwaysAllowedTools.AlwaysAllowedTools(universe.settings);
      alwaysAllowedTools.allow(AiAssistance.Tool.ToolName.GET_COOKIE_VALUES);

      const {responses, handlerStub} =
          await runGetCookieValuesApprovalFlow(AiAssistance.Tool.PermissionDecision.REJECT, {alwaysAllowedTools});

      sinon.assert.calledOnce(handlerStub);
      assert.isNotOk(handlerStub.getCall(0).args[2]?.approved);
      assert.exists(responses.find(r => r.type === AiAssistance.AiAgent.ResponseType.SIDE_EFFECT));
    });
  });

  describe('with always allowed tools when natural language interface is disabled', () => {
    const ALWAYS_ALLOWED_TOOLS_SETTING = AiAssistance.AlwaysAllowedTools.alwaysAllowedToolsSettingDescriptor.name;

    beforeEach(() => {
      updateHostConfig({devToolsAiNaturalLanguageInterface: {enabled: false}});
    });

    it('does not store the tool when the user picks ALLOW_ALWAYS', async () => {
      const alwaysAllowedTools = new AiAssistance.AlwaysAllowedTools.AlwaysAllowedTools(universe.settings);

      const {handlerStub} =
          await runGetCookieValuesApprovalFlow(AiAssistance.Tool.PermissionDecision.ALLOW_ALWAYS, {alwaysAllowedTools});

      sinon.assert.calledTwice(handlerStub);
      assert.isFalse(alwaysAllowedTools.isAllowed(AiAssistance.Tool.ToolName.GET_COOKIE_VALUES));
      assert.deepEqual(universe.settings.createSetting<string[]>(ALWAYS_ALLOWED_TOOLS_SETTING, []).get(), []);
    });

    it('still prompts for a tool stored in settings with an ALLOW_ONCE_OR_ALWAYS prompt', async () => {
      universe.settings.createSetting<string[]>(ALWAYS_ALLOWED_TOOLS_SETTING, []).set([
        AiAssistance.Tool.ToolName.GET_COOKIE_VALUES,
      ]);
      const alwaysAllowedTools = new AiAssistance.AlwaysAllowedTools.AlwaysAllowedTools(universe.settings);

      const {responses, handlerStub} = await runGetCookieValuesApprovalFlow(
          AiAssistance.Tool.PermissionDecision.REJECT,
          {alwaysAllowedTools, permissionPrompt: AiAssistance.Tool.PermissionPrompt.ALLOW_ONCE_OR_ALWAYS});

      sinon.assert.calledOnce(handlerStub);
      assert.isNotOk(handlerStub.getCall(0).args[2]?.approved);
      assert.exists(responses.find(r => r.type === AiAssistance.AiAgent.ResponseType.SIDE_EFFECT));
    });
  });

  it('runs the tool with approved: true when the user picks ALLOW_ONCE', async () => {
    const {handlerStub} = await runGetCookieValuesApprovalFlow(AiAssistance.Tool.PermissionDecision.ALLOW_ONCE);

    sinon.assert.calledTwice(handlerStub);
    assert.propertyVal(handlerStub.getCall(1).args[2], 'approved', true);
  });

  it('does not run the tool when the user picks SKIP', async () => {
    const {responses, handlerStub} = await runGetCookieValuesApprovalFlow(AiAssistance.Tool.PermissionDecision.REJECT);

    sinon.assert.calledOnce(handlerStub);
    const canceled = responses.find((r): r is AiAssistance.AiAgent.ActionResponse => r.type === 'action' && r.canceled);
    assert.exists(canceled);
    assert.strictEqual(canceled.output, 'Error: User denied code execution with side effects.');
  });

  it('includes the tool name, permissionPrompt, and permissionTitle in the SIDE_EFFECT response', async () => {
    const {responses} = await runGetCookieValuesApprovalFlow();

    const sideEffectResponse = responses.find((r): r is AiAssistance.AiAgent.SideEffectResponse =>
                                                  r.type === AiAssistance.AiAgent.ResponseType.SIDE_EFFECT);
    assert.exists(sideEffectResponse);
    assert.strictEqual(sideEffectResponse.toolName, 'getCookieValues');
    assert.strictEqual(sideEffectResponse.permissionPrompt, AiAssistance.Tool.PermissionPrompt.ALLOW_ONCE);
    assert.strictEqual(sideEffectResponse.permissionTitle, 'Allow reading cookie values?');
  });

  it('provides getLighthouseReport capability to GetLighthouseAuditsTool', async () => {
    const mockReport = {
      finalDisplayedUrl: 'https://example.com',
      categories: {},
      audits: {},
    } as unknown as LHModel.ReporterTypes.ReportJSON;
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'getLighthouseAudits', args: {categoryId: 'accessibility'}}],
      }],
      [{
        explanation: 'Audits retrieved.',
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});
    const lighthouseContext = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);

    const getLighthouseAuditsTool = AiAssistance.ToolRegistry.ToolRegistry.get('getLighthouseAudits');
    assert.exists(getLighthouseAuditsTool);
    const handlerStub = sinon.stub(getLighthouseAuditsTool, 'handler').resolves({result: {audits: 'mock audits'}});

    await Array.fromAsync(agent.run('query', {selected: lighthouseContext}));

    sinon.assert.calledOnce(handlerStub);
    const [, context] = handlerStub.getCall(0).args;
    assert.strictEqual(context.getLighthouseReport(), mockReport);
  });

  it('provides runLighthouse capability to RunLighthouseTool', async () => {
    universe.createTarget().setInspectedURL(Platform.DevToolsPath.urlString`https://example.com/`);
    const mockReport = {
      finalDisplayedUrl: 'https://example.com',
      categories: {},
      audits: {},
    } as unknown as LHModel.ReporterTypes.ReportJSON;
    const runLighthouseStub = sinon.stub().resolves({status: 'completed', report: mockReport});
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['lighthouse']}}],
      }],
      [{
        explanation: '',
        functionCalls: [{name: 'runLighthouse', args: {explanation: 'run', categoryId: 'accessibility'}}],
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2(
        {aidaClient, lighthouseRecording: runLighthouseStub, originLock: establishedOriginLock});

    const runLighthouseTool = AiAssistance.ToolRegistry.ToolRegistry.get('runLighthouse');
    assert.exists(runLighthouseTool);
    const handlerSpy = sinon.spy(runLighthouseTool, 'handler');

    const responses = await Array.fromAsync(agent.run('query', {selected: null}));

    sinon.assert.calledOnce(handlerSpy);
    sinon.assert.calledOnce(runLighthouseStub);
    const contextChange = getContextChangeResponse(responses);
    assert.strictEqual(contextChange.description, 'Lighthouse audit completed');
    assert.strictEqual(contextChange.toolName, 'runLighthouse');
    assert.instanceOf(contextChange.context, AiAssistance.LighthouseContext.LighthouseContext);
    assert.strictEqual(contextChange.context.getItem(), mockReport);
    assert.isUndefined(contextChange.widgets);
  });

  it('records a functionResponse after a ContextTool functionCall so history is valid for the next run', async () => {
    universe.createTarget().setInspectedURL(Platform.DevToolsPath.urlString`https://example.com/`);
    const mockReport = {
      finalDisplayedUrl: 'https://example.com',
      categories: {},
      audits: {},
    } as unknown as LHModel.ReporterTypes.ReportJSON;
    const aidaClient = mockAidaClient([
      [{explanation: '', functionCalls: [{name: 'learnSkills', args: {skills: ['lighthouse']}}]}],
      [{
        explanation: '',
        functionCalls: [{name: 'runLighthouse', args: {explanation: 'run', categoryId: 'accessibility'}}],
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({
      aidaClient,
      lighthouseRecording: sinon.stub().resolves({status: 'completed', report: mockReport}),
      originLock: establishedOriginLock,
    });

    await Array.fromAsync(agent.run('query', {selected: null}));

    assert.deepEqual(agent.history.slice(-2), [
      {
        role: Host.AidaClient.Role.MODEL,
        parts: [{functionCall: {name: 'runLighthouse', args: {explanation: 'run', categoryId: 'accessibility'}}}],
      },
      {
        role: Host.AidaClient.Role.ROLE_UNSPECIFIED,
        parts: [{functionResponse: {name: 'runLighthouse', response: {result: 'Lighthouse audit completed'}}}],
      },
    ]);
  });

  it('does not run calls after a ContextTool call and records them as not executed', async () => {
    universe.createTarget().setInspectedURL(Platform.DevToolsPath.urlString`https://example.com/`);
    const mockReport = {
      finalDisplayedUrl: 'https://example.com',
      categories: {},
      audits: {},
    } as unknown as LHModel.ReporterTypes.ReportJSON;
    const aidaClient = mockAidaClient([
      [{explanation: '', functionCalls: [{name: 'learnSkills', args: {skills: ['lighthouse']}}]}],
      [{
        explanation: '',
        functionCalls: [
          {name: 'runLighthouse', args: {explanation: 'run', categoryId: 'accessibility'}},
          {name: 'getLighthouseAudits', args: {categoryId: 'accessibility'}},
        ],
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2(
        {aidaClient, lighthouseRecording: sinon.stub().resolves(mockReport), originLock: establishedOriginLock});
    const getLighthouseAuditsTool = AiAssistance.ToolRegistry.ToolRegistry.get('getLighthouseAudits');
    assert.exists(getLighthouseAuditsTool);
    const getLighthouseAuditsSpy = sinon.spy(getLighthouseAuditsTool, 'handler');

    const responses = await Array.fromAsync(agent.run('query', {selected: null}));

    assert.exists(responses.find(r => r.type === AiAssistance.AiAgent.ResponseType.CONTEXT_CHANGE));
    sinon.assert.notCalled(getLighthouseAuditsSpy);
    assert.deepEqual(agent.history.at(-1), {
      role: Host.AidaClient.Role.ROLE_UNSPECIFIED,
      parts: [
        {functionResponse: {name: 'runLighthouse', response: {result: 'Lighthouse audit completed'}}},
        {
          functionResponse: {
            name: 'getLighthouseAudits',
            response: {result: 'Not executed: the conversation switched to a new context before this call ran.'},
          },
        },
      ],
    });
  });

  it('returns null for getLighthouseReport when context is not LighthouseContext', async () => {
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['lighthouse']}}],
      }],
      [{
        explanation: '',
        functionCalls: [{name: 'getLighthouseAudits', args: {categoryId: 'accessibility'}}],
      }],
      [{
        explanation: 'Done.',
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    const getLighthouseAuditsTool = AiAssistance.ToolRegistry.ToolRegistry.get('getLighthouseAudits');
    assert.exists(getLighthouseAuditsTool);
    const handlerStub = sinon.stub(getLighthouseAuditsTool, 'handler').resolves({result: {audits: 'mock audits'}});

    await Array.fromAsync(agent.run('query', {selected: null}));

    sinon.assert.calledOnce(handlerStub);
    const [, context] = handlerStub.getCall(0).args;
    assert.isNull(context.getLighthouseReport());
  });

  it('learns lighthouse skill and invokes runLighthouse when a performance trace is selected', async () => {
    universe.createTarget().setInspectedURL(Platform.DevToolsPath.urlString`https://example.com/`);
    const mockReport = {
      finalDisplayedUrl: 'https://example.com',
      categories: {},
      audits: {},
    } as unknown as LHModel.ReporterTypes.ReportJSON;
    const runLighthouseStub = sinon.stub().resolves({status: 'completed', report: mockReport});
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['lighthouse']}}],
      }],
      [{
        explanation: 'Running lighthouse audits',
        functionCalls: [{name: 'runLighthouse', args: {explanation: 'Auditing page', categoryId: 'accessibility'}}],
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({
      aidaClient,
      lighthouseRecording: runLighthouseStub,
      originLock: establishedOriginLock,
    });
    const traceContext =
        sinon.createStubInstance(AiAssistance.PerformanceTraceContext.PerformanceTraceContext, {getPromptFacts: []});

    const runLighthouseTool = AiAssistance.ToolRegistry.ToolRegistry.get(AiAssistance.Tool.ToolName.RUN_LIGHTHOUSE);
    assert.exists(runLighthouseTool);
    const handlerSpy = sinon.spy(runLighthouseTool, 'handler');

    const responses = await Array.fromAsync(
        agent.run('record a lighthouse report and check accessibility score', {selected: traceContext}));

    sinon.assert.calledOnce(handlerSpy);
    sinon.assert.calledOnce(runLighthouseStub);
    const actionResponses = responses.filter((r): r is AiAssistance.AiAgent.ActionResponse => r.type === 'action');
    assert.lengthOf(actionResponses, 1);
    assert.deepEqual(actionResponses[0].action, {kind: 'call', code: 'learnSkills(\'lighthouse\')'});
    const contextChange = getContextChangeResponse(responses);
    assert.strictEqual(contextChange.description, 'Lighthouse audit completed');
    assert.strictEqual(contextChange.toolName, 'runLighthouse');
    assert.instanceOf(contextChange.context, AiAssistance.LighthouseContext.LighthouseContext);
    assert.strictEqual(contextChange.context.getItem(), mockReport);
    assert.isUndefined(contextChange.widgets);
  });

  it('learns lighthouse skill and invokes runLighthouse with categoryId "all"', async () => {
    universe.createTarget().setInspectedURL(Platform.DevToolsPath.urlString`https://example.com/`);
    const mockReport = {
      finalDisplayedUrl: 'https://example.com',
      categories: {},
      audits: {},
    } as unknown as LHModel.ReporterTypes.ReportJSON;
    const runLighthouseStub = sinon.stub().resolves({status: 'completed', report: mockReport});
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['lighthouse']}}],
      }],
      [{
        explanation: 'Running all lighthouse audits',
        functionCalls:
            [{name: 'runLighthouse', args: {explanation: 'Full audit of page', categoryId: 'all', mode: 'navigation'}}],
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({
      aidaClient,
      lighthouseRecording: runLighthouseStub,
      originLock: establishedOriginLock,
    });

    const runLighthouseTool = AiAssistance.ToolRegistry.ToolRegistry.get(AiAssistance.Tool.ToolName.RUN_LIGHTHOUSE);
    assert.exists(runLighthouseTool);
    const handlerSpy = sinon.spy(runLighthouseTool, 'handler');

    const responses = await Array.fromAsync(agent.run('run a full lighthouse audit of this page', {selected: null}));

    sinon.assert.calledOnce(handlerSpy);
    sinon.assert.calledWith(handlerSpy, sinon.match({categoryId: 'all', mode: 'navigation'}));
    sinon.assert.calledOnce(runLighthouseStub);
    const actionResponses = responses.filter((r): r is AiAssistance.AiAgent.ActionResponse => r.type === 'action');
    assert.lengthOf(actionResponses, 1);
    assert.deepEqual(actionResponses[0].action, {kind: 'call', code: 'learnSkills(\'lighthouse\')'});
    assert.isTrue(agent.activeSkills.has('lighthouse'));
    const contextChange = getContextChangeResponse(responses);
    assert.strictEqual(contextChange.description, 'Lighthouse audit completed');
    assert.strictEqual(contextChange.toolName, 'runLighthouse');
    assert.instanceOf(contextChange.context, AiAssistance.LighthouseContext.LighthouseContext);
    assert.strictEqual(contextChange.context.getItem(), mockReport);
    assert.isUndefined(contextChange.widgets);
  });

  it('provides getPerformanceTraceContext capability to performance tools', async () => {
    const traceContext =
        sinon.createStubInstance(AiAssistance.PerformanceTraceContext.PerformanceTraceContext, {getPromptFacts: []});
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'getDetailedCallTree', args: {eventKey: 'key-1'}}],
      }],
      [{
        explanation: 'Call tree retrieved.',
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    const getDetailedCallTreeTool = AiAssistance.ToolRegistry.ToolRegistry.get('getDetailedCallTree');
    assert.exists(getDetailedCallTreeTool);
    const handlerStub = sinon.stub(getDetailedCallTreeTool, 'handler').resolves({result: 'mock tree'});

    await Array.fromAsync(agent.run('query', {selected: traceContext}));

    sinon.assert.calledOnce(handlerStub);
    const [, context] = handlerStub.getCall(0).args;
    assert.strictEqual(context.getPerformanceTraceContext(), traceContext);
  });

  it('returns null for getPerformanceTraceContext when context is not PerformanceTraceContext', async () => {
    const aidaClient = mockAidaClient([
      [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['performance']}}],
      }],
      [{
        explanation: '',
        functionCalls: [{name: 'getDetailedCallTree', args: {eventKey: 'key-1'}}],
      }],
      [{
        explanation: 'Done.',
      }],
    ]);
    const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

    const getDetailedCallTreeTool = AiAssistance.ToolRegistry.ToolRegistry.get('getDetailedCallTree');
    assert.exists(getDetailedCallTreeTool);
    const handlerStub = sinon.stub(getDetailedCallTreeTool, 'handler').resolves({result: 'mock tree'});

    await Array.fromAsync(agent.run('query', {selected: null}));

    sinon.assert.calledOnce(handlerStub);
    const [, context] = handlerStub.getCall(0).args;
    assert.isNull(context.getPerformanceTraceContext());
  });

  describe('origin lock target and body handling', () => {
    it('returns primaryPageTarget for getTarget when no origin is locked', async () => {
      const target = universe.createTarget({url: 'https://example.com'});
      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [{name: 'learnSkills', args: {skills: ['styling']}}],
        }],
        [{
          explanation: '',
          functionCalls: [{name: 'getStyles', args: {}}],
        }],
        [{
          explanation: 'Done.',
        }],
      ]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({
        aidaClient,
        originLock: () => ({status: 'UNINITIALIZED'}),
      });

      const getStylesTool = AiAssistance.ToolRegistry.ToolRegistry.get('getStyles');
      assert.exists(getStylesTool);
      const handlerStub = sinon.stub(getStylesTool, 'handler').resolves({result: 'mock styles'});

      await Array.fromAsync(agent.run('query', {selected: null}));

      sinon.assert.calledOnce(handlerStub);
      const [, context] = handlerStub.getCall(0).args;
      assert.strictEqual(context.getTarget(), target);
    });

    it('returns primaryPageTarget for getTarget when locked origin matches primaryPageTarget', async () => {
      const target = universe.createTarget();
      target.setInspectedURL(Platform.DevToolsPath.urlString`https://example.com`);
      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [{name: 'learnSkills', args: {skills: ['styling']}}],
        }],
        [{
          explanation: '',
          functionCalls: [{name: 'getStyles', args: {}}],
        }],
        [{
          explanation: 'Done.',
        }],
      ]);
      const matchingOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      const agent = new AiAssistance.AiAgent2.AiAgent2({
        aidaClient,
        originLock: () => ({status: 'ESTABLISHED_ORIGIN' as const, origin: matchingOrigin}),
      });

      const getStylesTool = AiAssistance.ToolRegistry.ToolRegistry.get('getStyles');
      assert.exists(getStylesTool);
      const handlerStub = sinon.stub(getStylesTool, 'handler').resolves({result: 'mock styles'});

      await Array.fromAsync(agent.run('query', {selected: null}));

      sinon.assert.calledOnce(handlerStub);
      const [, context] = handlerStub.getCall(0).args;
      assert.strictEqual(context.getTarget(), target);
    });

    it('provides primaryPageTarget to tools via getTarget when locked to an iframe origin so tools can resolve cross-frame nodes',
       async () => {
         const target = universe.createTarget({url: 'https://example.com'});
         const aidaClient = mockAidaClient([
           [{
             explanation: '',
             functionCalls: [{name: 'learnSkills', args: {skills: ['styling']}}],
           }],
           [{
             explanation: '',
             functionCalls: [{name: 'getStyles', args: {}}],
           }],
           [{
             explanation: 'Done.',
           }],
         ]);
         const mismatchedOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://iframe.example');
         const agent = new AiAssistance.AiAgent2.AiAgent2({
           aidaClient,
           originLock: () => ({status: 'ESTABLISHED_ORIGIN' as const, origin: mismatchedOrigin}),
         });

         const getStylesTool = AiAssistance.ToolRegistry.ToolRegistry.get('getStyles');
         assert.exists(getStylesTool);
         const handlerStub = sinon.stub(getStylesTool, 'handler').resolves({result: 'mock styles'});

         await Array.fromAsync(agent.run('query', {selected: null}));

         sinon.assert.calledOnce(handlerStub);
         const [, context] = handlerStub.getCall(0).args;
         assert.strictEqual(context.getTarget(), target);
       });

    it('skips requesting document during preRun when origin access is blocked', async () => {
      const target = universe.createTarget();
      target.setInspectedURL(Platform.DevToolsPath.urlString`https://example.com`);
      const domModel = target.model(SDK.DOMModel.DOMModel);
      assert.exists(domModel);
      sinon.stub(domModel, 'existingDocument').returns(null);
      const requestStub = sinon.stub(domModel, 'requestDocument').resolves(null);

      const aidaClient = mockAidaClient([[{explanation: 'Done.'}]]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({
        aidaClient,
        originLock: () => ({status: 'BLOCKED_BY_NAVIGATION'}),
      });

      await Array.fromAsync(agent.run('question', {selected: null}));

      sinon.assert.notCalled(requestStub);
    });

    it('returns null for getExecutionContextNode when locked origin does not match primaryPageTarget', async () => {
      const target = universe.createTarget({url: 'https://example.com'});
      const domModel = target.model(SDK.DOMModel.DOMModel);
      assert.exists(domModel);
      const mockDocument = sinon.createStubInstance(SDK.DOMModel.DOMDocument);
      mockDocument.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));
      const mockBodyNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      mockDocument.body = mockBodyNode;
      sinon.stub(domModel, 'existingDocument').returns(mockDocument);

      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [{name: 'learnSkills', args: {skills: ['lighthouse']}}],
        }],
        [{
          explanation: '',
          functionCalls: [{name: 'executeJavaScript', args: {action: 'console.log(1)'}}],
        }],
        [{
          explanation: 'Done.',
        }],
      ]);
      const mismatchedOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://iframe.example');
      const agent = new AiAssistance.AiAgent2.AiAgent2({
        aidaClient,
        originLock: () => ({status: 'ESTABLISHED_ORIGIN' as const, origin: mismatchedOrigin}),
      });

      const executeJsTool = AiAssistance.ToolRegistry.ToolRegistry.get('executeJavaScript');
      assert.exists(executeJsTool);
      const handlerStub = sinon.stub(executeJsTool, 'handler').resolves({result: 'mocked result'});

      await Array.fromAsync(agent.run('question', {selected: null}));

      sinon.assert.calledOnce(handlerStub);
      const [, context] = handlerStub.getCall(0).args;
      assert.isNull(context.getExecutionContextNode());
    });

    it('returns document body for getExecutionContextNode when locked origin matches primaryPageTarget', async () => {
      const target = universe.createTarget({url: 'https://example.com'});
      const domModel = target.model(SDK.DOMModel.DOMModel);
      assert.exists(domModel);
      const mockDocument = sinon.createStubInstance(SDK.DOMModel.DOMDocument);
      mockDocument.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));
      const mockBodyNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      mockDocument.body = mockBodyNode;
      sinon.stub(domModel, 'existingDocument').returns(mockDocument);

      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [{name: 'learnSkills', args: {skills: ['lighthouse']}}],
        }],
        [{
          explanation: '',
          functionCalls: [{name: 'executeJavaScript', args: {action: 'console.log(1)'}}],
        }],
        [{
          explanation: 'Done.',
        }],
      ]);
      const matchingOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      const agent = new AiAssistance.AiAgent2.AiAgent2({
        aidaClient,
        originLock: () => ({status: 'ESTABLISHED_ORIGIN' as const, origin: matchingOrigin}),
      });

      const executeJsTool = AiAssistance.ToolRegistry.ToolRegistry.get('executeJavaScript');
      assert.exists(executeJsTool);
      const handlerStub = sinon.stub(executeJsTool, 'handler').resolves({result: 'mocked result'});

      await Array.fromAsync(agent.run('question', {selected: null}));

      sinon.assert.calledOnce(handlerStub);
      const [, context] = handlerStub.getCall(0).args;
      assert.strictEqual(context.getExecutionContextNode(), mockBodyNode);
    });

    it('skips requesting document during preRun when locked origin does not match primaryPageTarget', async () => {
      const target = universe.createTarget({url: 'https://example.com'});
      target.setInspectedURL(Platform.DevToolsPath.urlString`https://example.com`);
      const domModel = target.model(SDK.DOMModel.DOMModel);
      assert.exists(domModel);
      sinon.stub(domModel, 'existingDocument').returns(null);
      const requestStub = sinon.stub(domModel, 'requestDocument').resolves(null);

      const aidaClient = mockAidaClient([[{explanation: 'Done.'}]]);
      const mismatchedOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://iframe.example');
      const agent = new AiAssistance.AiAgent2.AiAgent2({
        aidaClient,
        originLock: () => ({status: 'ESTABLISHED_ORIGIN' as const, origin: mismatchedOrigin}),
      });

      await Array.fromAsync(agent.run('question', {selected: null}));

      sinon.assert.notCalled(requestStub);
    });

    it('requests document during preRun when locked origin matches primaryPageTarget', async () => {
      const target = universe.createTarget({url: 'https://example.com'});
      target.setInspectedURL(Platform.DevToolsPath.urlString`https://example.com`);
      const domModel = target.model(SDK.DOMModel.DOMModel);
      assert.exists(domModel);
      sinon.stub(domModel, 'existingDocument').returns(null);
      const requestStub = sinon.stub(domModel, 'requestDocument').resolves(null);

      const aidaClient = mockAidaClient([[{explanation: 'Done.'}]]);
      const matchingOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      const agent = new AiAssistance.AiAgent2.AiAgent2({
        aidaClient,
        originLock: () => ({status: 'ESTABLISHED_ORIGIN' as const, origin: matchingOrigin}),
      });

      await Array.fromAsync(agent.run('question', {selected: null}));

      sinon.assert.calledOnce(requestStub);
    });
  });

  describe('follow-up suggestions', () => {
    it('leaves SUGGESTIONS text untouched in the answer without extracting suggestions', async () => {
      const aidaClient = mockAidaClient([[
        {explanation: 'Answer.\nSUGGESTIONS: ["first'},
        {explanation: 'Answer.\nSUGGESTIONS: ["first"]'},
        {explanation: 'Answer.\nSUGGESTIONS: ["first", "second"]'},
      ]]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

      const responses = await Array.fromAsync(agent.run('question', {selected: null}));
      const answers = responses.filter((response): response is AiAssistance.AiAgent.AnswerResponse =>
                                           response.type === AiAssistance.AiAgent.ResponseType.ANSWER);

      assert.lengthOf(answers, 3);
      assert.isFalse(answers[0].complete);
      assert.strictEqual(answers[0].text, 'Answer.\nSUGGESTIONS: ["first');
      assert.isUndefined(answers[0].suggestions);

      assert.isFalse(answers[1].complete);
      assert.strictEqual(answers[1].text, 'Answer.\nSUGGESTIONS: ["first"]');
      assert.isUndefined(answers[1].suggestions);

      assert.isTrue(answers[2].complete);
      assert.strictEqual(answers[2].text, 'Answer.\nSUGGESTIONS: ["first", "second"]');
      assert.isUndefined(answers[2].suggestions);
    });

    it('handles suggestFollowUps call in the final response', async () => {
      const aidaClient = mockAidaClient([
        [{
          explanation: 'Answer to user query',
          functionCalls: [{
            name: AiAssistance.AiAgent.SUGGEST_FOLLOW_UPS_FUNCTION_NAME,
            args: {suggestions: ['First suggestion', 'Second suggestion']},
          }],
        }],
        [{
          explanation: 'Second answer',
        }],
      ]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

      const firstResponses = await Array.fromAsync(agent.run('first question', {selected: null}));

      // Verify that only 1 doConversation call was made for the first turn.
      sinon.assert.calledOnce(aidaClient.doConversation);

      // Verify that no TITLE or ACTION events were yielded for suggestFollowUps.
      const hasTitleOrAction = firstResponses.some(r => r.type === AiAssistance.AiAgent.ResponseType.TITLE ||
                                                       r.type === AiAssistance.AiAgent.ResponseType.ACTION);
      assert.isFalse(hasTitleOrAction);

      // Verify that the answer event has complete: true and the suggestions.
      const answers = firstResponses.filter((r): r is AiAssistance.AiAgent.AnswerResponse =>
                                                r.type === AiAssistance.AiAgent.ResponseType.ANSWER);
      assert.lengthOf(answers, 1);
      assert.isTrue(answers[0].complete);
      assert.strictEqual(answers[0].text, 'Answer to user query');
      assert.deepEqual(answers[0].suggestions, ['First suggestion', 'Second suggestion']);

      // Run second turn and verify historical_contexts.
      await Array.fromAsync(agent.run('second question', {selected: null}));
      sinon.assert.calledTwice(aidaClient.doConversation);

      const secondCallArgs = aidaClient.doConversation.getCall(1).args[0];
      const historicalContexts = secondCallArgs.historical_contexts ?? [];
      assert.lengthOf(historicalContexts, 3);
      assert.strictEqual(historicalContexts[0].role, Host.AidaClient.Role.USER);
      assert.strictEqual(historicalContexts[1].role, Host.AidaClient.Role.MODEL);
      assert.deepEqual(historicalContexts[1].parts, [
        {text: 'Answer to user query'},
        {
          functionCall: {
            name: AiAssistance.AiAgent.SUGGEST_FOLLOW_UPS_FUNCTION_NAME,
            args: {suggestions: ['First suggestion', 'Second suggestion']},
          },
        },
      ]);
      assert.strictEqual(historicalContexts[2].role, Host.AidaClient.Role.ROLE_UNSPECIFIED);
      assert.deepEqual(historicalContexts[2].parts, [{
                         functionResponse: {
                           name: AiAssistance.AiAgent.SUGGEST_FOLLOW_UPS_FUNCTION_NAME,
                           response: {result: 'Suggestions recorded.'},
                         },
                       }]);
    });

    it('sanitizes suggestFollowUps arguments', async () => {
      const aidaClient = mockAidaClient([
        [{
          explanation: 'Answer with messy suggestions',
          functionCalls: [{
            name: AiAssistance.AiAgent.SUGGEST_FOLLOW_UPS_FUNCTION_NAME,
            args: {
              suggestions: [
                '  collapsing   whitespace  \n\nand newlines  ',
                '',
                '   ',
                123,
                'x'.repeat(250),
              ],
            },
          }],
        }],
        [{
          explanation: 'Answer with all empty suggestions',
          functionCalls: [{
            name: AiAssistance.AiAgent.SUGGEST_FOLLOW_UPS_FUNCTION_NAME,
            args: {
              suggestions: ['', '   ', '\n\n'],
            },
          }],
        }],
      ]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

      const firstResponses = await Array.fromAsync(agent.run('first question', {selected: null}));
      const firstAnswer = firstResponses.find((r): r is AiAssistance.AiAgent.AnswerResponse =>
                                                  r.type === AiAssistance.AiAgent.ResponseType.ANSWER);
      assert.exists(firstAnswer);
      assert.deepEqual(firstAnswer.suggestions, [
        'collapsing whitespace and newlines',
        'x'.repeat(200),
      ]);

      const secondResponses = await Array.fromAsync(agent.run('second question', {selected: null}));
      const secondAnswer = secondResponses.find((r): r is AiAssistance.AiAgent.AnswerResponse =>
                                                    r.type === AiAssistance.AiAgent.ResponseType.ANSWER);
      assert.exists(secondAnswer);
      assert.isUndefined(secondAnswer.suggestions);
    });

    it('rolls back draft state when the step after empty-text suggestFollowUps returns empty text', async () => {
      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [{
            name: AiAssistance.AiAgent.SUGGEST_FOLLOW_UPS_FUNCTION_NAME,
            args: {suggestions: ['Only suggestion']},
          }],
        }],
        [{
          explanation: '',
        }],
        [{
          explanation: 'Subsequent answer',
        }],
      ]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});
      const domNodeContext =
          new AiAssistance.DOMNodeContext.DOMNodeContext(sinon.createStubInstance(SDK.DOMModel.DOMNode));
      sinon.stub(domNodeContext, 'getPromptDetails').resolves('DOM prompt');
      sinon.stub(domNodeContext, 'getUserFacingDetails').resolves([{title: 'DOM', text: 'details'}]);

      const firstResponses = await Array.fromAsync(agent.run('first question', {selected: domNodeContext}));

      sinon.assert.calledTwice(aidaClient.doConversation);
      const errorResponse = firstResponses.find((r): r is AiAssistance.AiAgent.ErrorResponse =>
                                                    r.type === AiAssistance.AiAgent.ResponseType.ERROR);
      assert.exists(errorResponse);
      assert.strictEqual(errorResponse.error, AiAssistance.AiAgent.ErrorType.UNKNOWN);
      assert.strictEqual(agent.activeSkills.size, 0);

      // Run second turn and verify historical_contexts does not store the failed turn.
      await Array.fromAsync(agent.run('second question', {selected: null}));
      sinon.assert.callCount(aidaClient.doConversation, 3);

      const thirdCallArgs = aidaClient.doConversation.getCall(2).args[0];
      assert.isUndefined(thirdCallArgs.historical_contexts);
    });

    it('stores suggestFollowUps in historical_contexts when concluding after a tool call', async () => {
      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [{name: 'learnSkills', args: {skills: ['styling']}}],
        }],
        [{
          explanation: 'Answer after tool',
          functionCalls: [{
            name: AiAssistance.AiAgent.SUGGEST_FOLLOW_UPS_FUNCTION_NAME,
            args: {suggestions: ['Follow-up after tool']},
          }],
        }],
        [{
          explanation: 'Subsequent answer',
        }],
      ]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

      const firstResponses = await Array.fromAsync(agent.run('first question', {selected: null}));

      // Verify that 2 doConversation calls were made for the first turn and it ended.
      sinon.assert.calledTwice(aidaClient.doConversation);

      const answer = firstResponses.find((r): r is AiAssistance.AiAgent.AnswerResponse =>
                                             r.type === AiAssistance.AiAgent.ResponseType.ANSWER);
      assert.exists(answer);
      assert.strictEqual(answer.text, 'Answer after tool');
      assert.deepEqual(answer.suggestions, ['Follow-up after tool']);

      // Run second turn and verify historical_contexts contains the tool turn, answer text, and suggestFollowUps.
      await Array.fromAsync(agent.run('second question', {selected: null}));
      sinon.assert.callCount(aidaClient.doConversation, 3);

      const thirdCallArgs = aidaClient.doConversation.getCall(2).args[0];
      const historicalContexts = thirdCallArgs.historical_contexts ?? [];
      assert.lengthOf(historicalContexts, 5);
      assert.strictEqual(historicalContexts[0].role, Host.AidaClient.Role.USER);
      assert.strictEqual(historicalContexts[1].role, Host.AidaClient.Role.MODEL);
      assert.lengthOf(historicalContexts[1].parts, 1);
      assert.deepEqual(historicalContexts[1].parts, [{
                         functionCall: {name: 'learnSkills', args: {skills: ['styling']}},
                       }]);

      assert.strictEqual(historicalContexts[2].role, Host.AidaClient.Role.ROLE_UNSPECIFIED);
      assert.lengthOf(historicalContexts[2].parts, 1);
      assertIsFunctionResponse(historicalContexts[2].parts[0]);
      assert.strictEqual(historicalContexts[2].parts[0].functionResponse.name, 'learnSkills');

      assert.strictEqual(historicalContexts[3].role, Host.AidaClient.Role.MODEL);
      assert.deepEqual(historicalContexts[3].parts, [
        {text: 'Answer after tool'},
        {
          functionCall: {
            name: AiAssistance.AiAgent.SUGGEST_FOLLOW_UPS_FUNCTION_NAME,
            args: {suggestions: ['Follow-up after tool']},
          },
        },
      ]);

      assert.strictEqual(historicalContexts[4].role, Host.AidaClient.Role.ROLE_UNSPECIFIED);
      assert.deepEqual(historicalContexts[4].parts, [{
                         functionResponse: {
                           name: AiAssistance.AiAgent.SUGGEST_FOLLOW_UPS_FUNCTION_NAME,
                           response: {result: 'Suggestions recorded.'},
                         },
                       }]);
    });

    it('handles parallel learnSkills and suggestFollowUps calls', async () => {
      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [
            {
              name: 'learnSkills',
              args: {skills: ['styling']},
            },
            {
              name: AiAssistance.AiAgent.SUGGEST_FOLLOW_UPS_FUNCTION_NAME,
              args: {suggestions: ['Premature suggestion']},
            },
          ],
        }],
        [{
          explanation: 'Final answer',
          functionCalls: [{
            name: AiAssistance.AiAgent.SUGGEST_FOLLOW_UPS_FUNCTION_NAME,
            args: {suggestions: ['Final suggestion']},
          }],
        }],
      ]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

      const responses = await Array.fromAsync(agent.run('question', {selected: null}));

      // Verify two AIDA calls occurred.
      sinon.assert.calledTwice(aidaClient.doConversation);

      // Verify that TITLE and ACTION events were yielded only for learnSkills.
      const titleEvents = responses.filter((r): r is AiAssistance.AiAgent.TitleResponse =>
                                               r.type === AiAssistance.AiAgent.ResponseType.TITLE);
      assert.lengthOf(titleEvents, 1);
      assert.propertyVal(titleEvents[0], 'title', 'Learning skill: CSS and styling');

      const actionEvents = responses.filter((r): r is AiAssistance.AiAgent.ActionResponse =>
                                                r.type === AiAssistance.AiAgent.ResponseType.ACTION);
      assert.lengthOf(actionEvents, 1);
      assert.deepEqual(actionEvents[0].action, {kind: 'call', code: 'learnSkills(\'styling\')'});

      // Verify that the second request includes function responses for both learnSkills and suggestFollowUps.
      const secondCallArgs = aidaClient.doConversation.getCall(1).args[0];
      const functionResponseParts = secondCallArgs.current_message.parts;
      assert.lengthOf(functionResponseParts, 2);
      assertIsFunctionResponse(functionResponseParts[0]);
      assertIsFunctionResponse(functionResponseParts[1]);
      assert.strictEqual(functionResponseParts[0].functionResponse.name, 'learnSkills');
      assert.deepEqual(functionResponseParts[1].functionResponse, {
        name: AiAssistance.AiAgent.SUGGEST_FOLLOW_UPS_FUNCTION_NAME,
        response: {
          result: 'Ignored: call suggestFollowUps only in the final response after all other tool calls complete.',
        },
      });

      // Verify that the final answer uses suggestions from the final turn.
      const answer = responses.find((r): r is AiAssistance.AiAgent.AnswerResponse =>
                                        r.type === AiAssistance.AiAgent.ResponseType.ANSWER);
      assert.exists(answer);
      assert.strictEqual(answer.text, 'Final answer');
      assert.deepEqual(answer.suggestions, ['Final suggestion']);
    });

    it('ignores premature suggestFollowUps calls when the final step omits suggestFollowUps', async () => {
      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [
            {
              name: 'learnSkills',
              args: {skills: ['styling']},
            },
            {
              name: AiAssistance.AiAgent.SUGGEST_FOLLOW_UPS_FUNCTION_NAME,
              args: {suggestions: ['Premature']},
            },
          ],
        }],
        [{
          explanation: 'Final answer',
        }],
      ]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

      const responses = await Array.fromAsync(agent.run('question', {selected: null}));

      sinon.assert.calledTwice(aidaClient.doConversation);
      const answer = responses.find((r): r is AiAssistance.AiAgent.AnswerResponse =>
                                        r.type === AiAssistance.AiAgent.ResponseType.ANSWER);
      assert.exists(answer);
      assert.strictEqual(answer.text, 'Final answer');
      assert.isUndefined(answer.suggestions);
    });
  });
  describe('Auto-learn skills', () => {
    const autoLearnCases: Array<{
      contextName: string,
      contextClass: sinon.StubbableType<AiAssistance.AiAgent.ConversationContext<unknown>>,
      expectedSkill: AiAssistance.Skill.SkillName,
    }> =
        [
          {
            contextName: 'DOMNodeContext',
            contextClass: AiAssistance.DOMNodeContext.DOMNodeContext,
            expectedSkill: 'styling',
          },
          {
            contextName: 'RequestContext',
            contextClass: AiAssistance.RequestContext.RequestContext,
            expectedSkill: 'network',
          },
          {
            contextName: 'FileContext',
            contextClass: AiAssistance.FileContext.FileContext,
            expectedSkill: 'sources',
          },
          {
            contextName: 'PerformanceTraceContext',
            contextClass: AiAssistance.PerformanceTraceContext.PerformanceTraceContext,
            expectedSkill: 'performance',
          },
          {
            contextName: 'LighthouseContext',
            contextClass: AiAssistance.LighthouseContext.LighthouseContext,
            expectedSkill: 'lighthouse',
          },
        ];

    for (const {contextName, contextClass, expectedSkill} of autoLearnCases) {
      it(`auto-loads ${expectedSkill} on first run with ${contextName}`, async () => {
        const aidaClient = mockAidaClient([
          [{explanation: 'Answer'}],
        ]);
        const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});
        const promptDetails = `${contextName} prompt`;
        const context = sinon.createStubInstance(contextClass, {
          getPromptDetails: Promise.resolve(promptDetails),
          getUserFacingDetails: Promise.resolve([{title: contextName, text: 'details'}]),
          getWidgets: Promise.resolve([]),
        });
        const responses = await Array.fromAsync(agent.run('question', {selected: context}));

        const declarations = getFunctionDeclarations(aidaClient, 0).map(d => d.name);
        assert.sameMembers(declarations, ['learnSkills', 'suggestFollowUps', ...SKILLS[expectedSkill].allowedTools]);

        const promptText = getSentPromptText(aidaClient, 0);
        assert.notInclude(promptText, `- ${expectedSkill}:`);
        assert.include(promptText, `Skill ${expectedSkill} loaded. Instructions:`);
        assert.include(promptText, SKILLS[expectedSkill].instructions);

        const instructionsIndex = promptText.indexOf(SKILLS[expectedSkill].instructions);
        const promptIndex = promptText.indexOf(promptDetails);
        assert.isAtLeast(instructionsIndex, 0);
        assert.isAbove(promptIndex, instructionsIndex);

        const contextEvents = responses.filter(r => r.type === AiAssistance.AiAgent.ResponseType.CONTEXT);
        assert.lengthOf(contextEvents, 1);
        assert.deepEqual(contextEvents[0].autoLearnedSkills, [expectedSkill]);
        assert.isEmpty(responses.filter(r => r.type === AiAssistance.AiAgent.ResponseType.TITLE));
        assert.isEmpty(responses.filter(r => r.type === AiAssistance.AiAgent.ResponseType.ACTION));
      });
    }

    it('unmapped or null contexts do not auto-load', async () => {
      const aidaClient = mockAidaClient([
        [{explanation: 'Answer'}],
        [{explanation: 'Answer'}],
      ]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

      const responses1 = await Array.fromAsync(agent.run('question', {selected: null}));
      assert.strictEqual(agent.activeSkills.size, 0);

      const storageContext = sinon.createStubInstance(AiAssistance.StorageContext.StorageContext);
      storageContext.getPromptDetails.resolves('storage prompt');
      storageContext.getUserFacingDetails.resolves([{title: 'storage', text: 'details'}]);
      storageContext.getWidgets.resolves([]);
      const responses2 = await Array.fromAsync(agent.run('question', {selected: storageContext}));
      assert.strictEqual(agent.activeSkills.size, 0);

      const declarations = getFunctionDeclarations(aidaClient, 1).map(d => d.name);
      assert.deepEqual(declarations, ['learnSkills', 'suggestFollowUps']);

      const contextEventsWithAutoLearn = [...responses1, ...responses2].filter(
          (r): r is AiAssistance.AiAgent.ContextResponse =>
              r.type === AiAssistance.AiAgent.ResponseType.CONTEXT && r.autoLearnedSkills !== undefined);
      assert.lengthOf(contextEventsWithAutoLearn, 0);
    });

    it('follow-up turn with already-active skill', async () => {
      const aidaClient = mockAidaClient([
        [{explanation: 'Answer'}],
        [{explanation: 'Answer 2'}],
      ]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});
      const domNodeContext =
          new AiAssistance.DOMNodeContext.DOMNodeContext(sinon.createStubInstance(SDK.DOMModel.DOMNode));
      sinon.stub(domNodeContext, 'getPromptDetails').resolves('DOM prompt');
      sinon.stub(domNodeContext, 'getUserFacingDetails').resolves([{title: 'DOM', text: 'details'}]);
      await Array.fromAsync(agent.run('question 1', {selected: domNodeContext}));
      const responses = await Array.fromAsync(agent.run('question 2', {selected: domNodeContext}));

      const part0 = aidaClient.doConversation.getCall(1).args[0].current_message.parts[0];
      assertIsTextPart(part0);
      assert.notInclude(part0.text, SKILLS.styling.instructions);

      const contextEvents = responses.filter(r => r.type === AiAssistance.AiAgent.ResponseType.CONTEXT);
      assert.lengthOf(contextEvents, 1);
      assert.isUndefined(contextEvents[0].autoLearnedSkills);
    });

    it('discards the draft and reloads an auto-learned skill on retry after a first-run abort', async () => {
      const aidaClient = mockAidaClient([
        [{
          explanation: 'Answer',
          functionCalls: [{name: AiAssistance.AiAgent.SUGGEST_FOLLOW_UPS_FUNCTION_NAME, args: {suggestions: ['s']}}],
        }],
      ]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});
      const domNodeContext =
          new AiAssistance.DOMNodeContext.DOMNodeContext(sinon.createStubInstance(SDK.DOMModel.DOMNode));
      sinon.stub(domNodeContext, 'getPromptDetails').resolves('DOM prompt');
      sinon.stub(domNodeContext, 'getUserFacingDetails').resolves([{title: 'DOM', text: 'details'}]);

      const abortController = new AbortController();
      abortController.abort();
      await Array.fromAsync(agent.run('q1', {selected: domNodeContext, signal: abortController.signal}));
      assert.strictEqual(agent.activeSkills.size, 0);

      const responses = await Array.fromAsync(agent.run('q2', {selected: domNodeContext}));
      const callArgs = aidaClient.doConversation.getCall(1).args[0];
      assert.isUndefined(callArgs.historical_contexts);
      assertIsTextPart(callArgs.current_message.parts[0]);
      assert.include(callArgs.current_message.parts[0].text, 'Skill styling loaded. Instructions:');
      assert.include(callArgs.current_message.parts[0].text, SKILLS.styling.instructions);

      const declarations = getFunctionDeclarations(aidaClient, 1).map(d => d.name);
      assert.includeMembers(declarations, ['getStyles', 'setElementStyles', 'executeJavaScript']);

      const contextEvents = responses.filter(r => r.type === AiAssistance.AiAgent.ResponseType.CONTEXT);
      assert.lengthOf(contextEvents, 1);
      assert.deepEqual(contextEvents[0].autoLearnedSkills, ['styling']);
      const answerEvents = responses.filter(r => r.type === AiAssistance.AiAgent.ResponseType.ANSWER);
      assert.lengthOf(answerEvents, 1);
      assert.strictEqual(answerEvents[0].text, 'Answer');
    });

    it('omits uncommitted auto-loaded tools after an aborted run', async () => {
      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [{name: 'learnSkills', args: {skills: ['styling']}}],
        }],
        [{explanation: 'Done'}],
      ]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});
      const domNodeContext =
          new AiAssistance.DOMNodeContext.DOMNodeContext(sinon.createStubInstance(SDK.DOMModel.DOMNode));
      sinon.stub(domNodeContext, 'getPromptDetails').resolves('DOM prompt');

      const abortController = new AbortController();
      abortController.abort();
      await Array.fromAsync(agent.run('q1', {selected: domNodeContext, signal: abortController.signal}));

      await Array.fromAsync(agent.run('q2', {selected: null}));
      const declarations = getFunctionDeclarations(aidaClient, 1).map(d => d.name);
      assert.deepEqual(declarations, ['learnSkills', 'suggestFollowUps']);

      const callArgs = aidaClient.doConversation.getCall(2).args[0];
      const functionResponse = callArgs.current_message.parts[0];
      assertIsFunctionResponse(functionResponse);
      const result = functionResponse.functionResponse.response.result;
      assert.isString(result);
      assert.include(result, SKILLS.styling.instructions);
      assert.notInclude(result, 'already loaded');
    });

    it('discards a mid-run learnSkills draft when a later step aborts', async () => {
      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [{name: 'learnSkills', args: {skills: ['performance']}}],
        }],
        [{
          explanation: '',
          functionCalls: [{name: 'learnSkills', args: {skills: ['performance']}}],
        }],
        [{explanation: 'Done'}],
      ]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

      const abortController = new AbortController();
      let yieldedAbort = false;
      const gen = agent.run('q1', {selected: null, signal: abortController.signal});
      for await (const res of gen) {
        if (res.type === AiAssistance.AiAgent.ResponseType.ACTION) {
          abortController.abort();
        } else if (res.type === AiAssistance.AiAgent.ResponseType.ERROR &&
                   res.error === AiAssistance.AiAgent.ErrorType.ABORT) {
          yieldedAbort = true;
        }
      }

      assert.isTrue(yieldedAbort, 'Expected an ABORT error response');
      assert.deepEqual(agent.history, []);
      assert.strictEqual(agent.activeSkills.size, 0);

      await Array.fromAsync(agent.run('q2', {selected: null}));
      const declarations = getFunctionDeclarations(aidaClient, 1).map(d => d.name);
      assert.deepEqual(declarations, ['learnSkills', 'suggestFollowUps']);

      const callArgs = aidaClient.doConversation.getCall(2).args[0];
      const functionResponse = callArgs.current_message.parts[0];
      assertIsFunctionResponse(functionResponse);
      const result = functionResponse.functionResponse.response.result;
      assert.isString(result);
      assert.include(result, SKILLS.performance.instructions);
    });

    it('preserves committed skills and shared tools when a follow-up turn aborts', async () => {
      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [{name: 'learnSkills', args: {skills: ['lighthouse']}}],
        }],
        [{explanation: 'Done'}],
        [{explanation: 'ignored'}],
      ]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

      await Array.fromAsync(agent.run('q1', {selected: null}));

      const domNodeContext =
          new AiAssistance.DOMNodeContext.DOMNodeContext(sinon.createStubInstance(SDK.DOMModel.DOMNode));
      sinon.stub(domNodeContext, 'getPromptDetails').resolves('DOM prompt');
      const abortController = new AbortController();
      abortController.abort();
      await Array.fromAsync(agent.run('q2', {selected: domNodeContext, signal: abortController.signal}));

      assert.lengthOf(agent.history, 4);
      assert.deepEqual(agent.activeSkills, new Set(['lighthouse']));

      await Array.fromAsync(agent.run('q3', {selected: null}));
      const declarations = getFunctionDeclarations(aidaClient, 3).map(d => d.name);
      assert.notInclude(declarations, 'setElementStyles');
      assert.includeMembers(declarations, ['getStyles', 'executeJavaScript']);
    });

    it('discards uncommitted draft skills and tool declarations after early generator exit without AbortSignal',
       async () => {
         const agent =
             new AiAssistance.AiAgent2.AiAgent2({aidaClient: mockAidaClient(), originLock: defaultOriginLock});
         const domNodeContext =
             new AiAssistance.DOMNodeContext.DOMNodeContext(sinon.createStubInstance(SDK.DOMModel.DOMNode));
         sinon.stub(domNodeContext, 'getPromptDetails').resolves('DOM prompt');
         sinon.stub(domNodeContext, 'getUserFacingDetails').resolves([{title: 'DOM', text: 'details'}]);

         let sawContextResponse = false;
         for await (const res of agent.run('q1', {selected: domNodeContext})) {
           if (res.type === AiAssistance.AiAgent.ResponseType.CONTEXT) {
             sawContextResponse = true;
             break;
           }
         }

         assert.isTrue(sawContextResponse);
         assert.strictEqual(agent.activeSkills.size, 0);
         const declaredNames =
             agent.buildRequest({text: 'probe'}, Host.AidaClient.Role.USER).function_declarations?.map(d => d.name);
         assert.deepEqual(declaredNames, ['learnSkills', 'suggestFollowUps']);
       });
  });

  describe('context deduplication', () => {
    const stylingAutoLoadPrefix = `Skill styling loaded. Instructions:\n${SKILLS.styling.instructions}\n\n`;
    let contextA: AiAssistance.DOMNodeContext.DOMNodeContext;
    let contextB: AiAssistance.DOMNodeContext.DOMNodeContext;
    let promptDetailsStubA: sinon.SinonStub<[], Promise<string|null>>;

    function createAgent(aidaClient = mockAidaClient()): AiAssistance.AiAgent2.AiAgent2 {
      return new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});
    }

    beforeEach(() => {
      contextA = new AiAssistance.DOMNodeContext.DOMNodeContext(sinon.createStubInstance(SDK.DOMModel.DOMNode));
      promptDetailsStubA = sinon.stub(contextA, 'getPromptDetails').resolves('# Inspected element\n\nelement-A');
      sinon.stub(contextA, 'getUserFacingDetails').resolves([{title: 'Data used', text: 'element-A'}]);

      contextB = new AiAssistance.DOMNodeContext.DOMNodeContext(sinon.createStubInstance(SDK.DOMModel.DOMNode));
      sinon.stub(contextB, 'getPromptDetails').resolves('# Inspected element\n\nelement-B');
      sinon.stub(contextB, 'getUserFacingDetails').resolves([{title: 'Data used', text: 'element-B'}]);
    });

    it('replaces unchanged context details with a short notice on follow-up turns', async () => {
      const aidaClient = mockAidaClient([[{explanation: 'answer 1'}], [{explanation: 'answer 2'}]]);
      const agent = createAgent(aidaClient);

      const responses1 = await Array.fromAsync(agent.run('question 1', {selected: contextA}));
      const responses2 = await Array.fromAsync(agent.run('question 2', {selected: contextA}));

      assert.exists(responses1.find(r => r.type === AiAssistance.AiAgent.ResponseType.CONTEXT));
      assert.exists(responses2.find(r => r.type === AiAssistance.AiAgent.ResponseType.CONTEXT));
      assert.strictEqual(
          getSentPromptText(aidaClient, 0),
          `${stylingAutoLoadPrefix}# Inspected element\n\nelement-A\n\n# User request\n\nQUERY: question 1`);
      assert.strictEqual(
          getSentPromptText(aidaClient, 1),
          'The selected context is unchanged since it was last provided earlier in this conversation.\n\n# User request\n\nQUERY: question 2');

      const historicalPart = aidaClient.doConversation.getCall(1).args[0].historical_contexts?.[0]?.parts[0];
      assert.exists(historicalPart);
      assertIsTextPart(historicalPart);
      assert.strictEqual(
          historicalPart.text,
          `${stylingAutoLoadPrefix}# Inspected element\n\nelement-A\n\n# User request\n\nQUERY: question 1`);
    });

    it('resends full context details after switching to another context and back', async () => {
      const agent = createAgent();

      assert.strictEqual(await agent.enhanceQuery('q1', contextA),
                         `${stylingAutoLoadPrefix}# Inspected element\n\nelement-A\n\n# User request\n\nQUERY: q1`);
      assert.strictEqual(await agent.enhanceQuery('q2', contextB),
                         '# Inspected element\n\nelement-B\n\n# User request\n\nQUERY: q2');
      assert.strictEqual(await agent.enhanceQuery('q3', contextA),
                         '# Inspected element\n\nelement-A\n\n# User request\n\nQUERY: q3');
    });

    it('resends full context details when the selected context mutates between turns', async () => {
      const agent = createAgent();

      await agent.enhanceQuery('q1', contextA);
      promptDetailsStubA.resolves('# Inspected element\n\nelement-A-mutated');

      assert.strictEqual(await agent.enhanceQuery('q2', contextA),
                         '# Inspected element\n\nelement-A-mutated\n\n# User request\n\nQUERY: q2');
    });

    it('resends full context details after a turn with no selected context', async () => {
      const agent = createAgent();

      await agent.enhanceQuery('q1', contextA);
      assert.strictEqual(await agent.enhanceQuery('q2', null), 'q2');
      assert.strictEqual(await agent.enhanceQuery('q3', contextA),
                         '# Inspected element\n\nelement-A\n\n# User request\n\nQUERY: q3');
    });

    it('resends full context details after a turn with a context that has no prompt details', async () => {
      const agent = createAgent();
      const storageContext = new AiAssistance.StorageContext.StorageContext(
          AiAssistance.StorageItem.StorageItem.createGenericContext('https://example.com'));

      await agent.enhanceQuery('q1', contextA);
      assert.strictEqual(await agent.enhanceQuery('q2', storageContext), 'q2');
      assert.strictEqual(await agent.enhanceQuery('q3', contextA),
                         '# Inspected element\n\nelement-A\n\n# User request\n\nQUERY: q3');
    });

    it('resends full context details after a failed run clears the cache', async () => {
      const aidaClient = mockAidaClient([[MockAidaAbortError], [{explanation: 'answer 2'}]]);
      const agent = createAgent(aidaClient);

      const responses1 = await Array.fromAsync(agent.run('q1', {selected: contextB}));
      await Array.fromAsync(agent.run('q2', {selected: contextB}));

      assert.exists(responses1.find(r => r.type === AiAssistance.AiAgent.ResponseType.ERROR &&
                                        r.error === AiAssistance.AiAgent.ErrorType.ABORT));
      assert.strictEqual(getSentPromptText(aidaClient, 1),
                         `${stylingAutoLoadPrefix}# Inspected element\n\nelement-B\n\n# User request\n\nQUERY: q2`);
    });

    it('keeps deduplicating context details after a run reaches MAX_STEPS', async () => {
      const mockData: Parameters<typeof mockAidaClient>[0] = [];
      for (let i = 0; i < AiAssistance.AiAgent.MAX_STEPS; i++) {
        mockData.push([{
          explanation: '',
          functionCalls: [{name: 'learnSkills', args: {skills: ['styling']}}] as [Host.AidaClient.AidaFunctionCall],
        }]);
      }
      mockData.push([{explanation: 'wrap-up answer'}]);
      mockData.push([{explanation: 'follow-up answer'}]);
      const aidaClient = mockAidaClient(mockData);
      const agent = createAgent(aidaClient);

      const responses1 = await Array.fromAsync(agent.run('q1', {selected: contextA}));
      await Array.fromAsync(agent.run('q2', {selected: contextA}));

      assert.exists(responses1.find(r => r.type === AiAssistance.AiAgent.ResponseType.ANSWER && r.complete &&
                                        r.text === 'wrap-up answer'));
      assert.strictEqual(
          getSentPromptText(aidaClient, AiAssistance.AiAgent.MAX_STEPS + 1),
          'The selected context is unchanged since it was last provided earlier in this conversation.\n\n# User request\n\nQUERY: q2');
    });
  });

  describe('prompt facts deduplication', () => {
    let agent: AiAssistance.AiAgent2.AiAgent2;

    const factA: AiAssistance.AiAgent.PromptFact = {title: 'Fact A', description: 'desc-A'};
    const factB: AiAssistance.AiAgent.PromptFact = {title: 'Fact B', description: 'desc-B'};
    const sharedFact: AiAssistance.AiAgent.PromptFact = {title: 'Shared Fact', description: 'shared-desc'};
    const contextFact: AiAssistance.AiAgent.PromptFact = {title: 'Context Fact', description: 'context-desc'};

    function createUnmappedContext(
        promptDetails: string|null,
        facts: readonly AiAssistance.AiAgent.PromptFact[],
        ): sinon.SinonStubbedInstance<AiAssistance.StorageContext.StorageContext> {
      return sinon.createStubInstance(AiAssistance.StorageContext.StorageContext, {
        getPromptDetails: Promise.resolve(promptDetails),
        getPromptFacts: facts,
      });
    }

    beforeEach(() => {
      sinon.stub(SKILLS, 'styling').value({
        name: 'styling',
        description: '',
        allowedTools: [],
        instructions: 'instructions for styling',
        facts: [factA, sharedFact],
      });
      sinon.stub(SKILLS, 'network').value({
        name: 'network',
        description: '',
        allowedTools: [],
        instructions: 'instructions for network',
        facts: [factB, sharedFact],
      });
      agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient: mockAidaClient(), originLock: defaultOriginLock});
    });

    it('appends unsent context facts on the first turn and omits them on follow-up turns', async () => {
      const context = createUnmappedContext('# Storage details\n\nstorage details', [factA]);

      const enhancedQuery1 = await agent.enhanceQuery('q1', context);
      assert.include(enhancedQuery1, '# Storage details\n\nstorage details\n\n# References\n\n## Fact A\n\ndesc-A');

      const enhancedQuery2 = await agent.enhanceQuery('q2', context);
      assert.include(enhancedQuery2, 'The selected context is unchanged');
      assert.notInclude(enhancedQuery2, 'Fact A');
    });

    it('sends prompt facts when context details are null and omits them on follow-up turns', async () => {
      const context = createUnmappedContext(null, [factA]);

      const enhancedQuery1 = await agent.enhanceQuery('q1', context);
      assert.strictEqual(enhancedQuery1, '# References\n\n## Fact A\n\ndesc-A\n\n# User request\n\nQUERY: q1');

      const enhancedQuery2 = await agent.enhanceQuery('q2', context);
      assert.strictEqual(enhancedQuery2, 'q2');
    });

    it('deduplicates facts across context and skill loading', async () => {
      const context = createUnmappedContext(null, [factA]);

      await agent.enhanceQuery('q1', context);

      const skillResponse = await agent.learnSkill(['styling']);
      assert.include(skillResponse, 'instructions for styling\n\n# References\n\n## Shared Fact\n\nshared-desc');
      assert.notInclude(skillResponse, 'Fact A');
    });

    it('deduplicates facts across skill loading then context evaluation', async () => {
      await agent.learnSkill(['styling']);

      const context = createUnmappedContext('context details', [factA]);

      const enhancedQuery = await agent.enhanceQuery('q1', context);
      assert.strictEqual(enhancedQuery, 'context details\n\n# User request\n\nQUERY: q1');
    });

    it('deduplicates shared facts across an auto-loaded skill and its context', async () => {
      const context = new AiAssistance.DOMNodeContext.DOMNodeContext(sinon.createStubInstance(SDK.DOMModel.DOMNode));
      sinon.stub(context, 'getPromptDetails').resolves('# Inspected element\n\nnode details');
      sinon.stub(context, 'getPromptFacts').returns([sharedFact, contextFact]);

      const enhancedQuery = await agent.enhanceQuery('q1', context);
      assert.strictEqual(
          enhancedQuery,
          [
            'Skill styling loaded. Instructions:\ninstructions for styling',
            '# References\n\n## Fact A\n\ndesc-A\n\n## Shared Fact\n\nshared-desc',
            '# Inspected element\n\nnode details',
            '# References\n\n## Context Fact\n\ncontext-desc',
            '# User request\n\nQUERY: q1',
          ].join('\n\n'),
      );
    });

    it('delimits the query when an auto-loaded skill consumes all facts on a null-details context', async () => {
      const context = new AiAssistance.DOMNodeContext.DOMNodeContext(sinon.createStubInstance(SDK.DOMModel.DOMNode));
      sinon.stub(context, 'getPromptDetails').resolves(null);
      sinon.stub(context, 'getPromptFacts').returns([sharedFact]);

      const enhancedQuery = await agent.enhanceQuery('q1', context);
      assert.strictEqual(
          enhancedQuery,
          [
            'Skill styling loaded. Instructions:\ninstructions for styling',
            '# References\n\n## Fact A\n\ndesc-A\n\n## Shared Fact\n\nshared-desc',
            '# User request\n\nQUERY: q1',
          ].join('\n\n'),
      );
    });

    it('deduplicates shared facts within a multi-skill learnSkill call', async () => {
      const skillResponse = await agent.learnSkill(['styling', 'network']);

      assert.strictEqual(
          skillResponse,
          'Skill styling loaded. Instructions:\ninstructions for styling\n\n# References\n\n## Fact A\n\ndesc-A\n\n## Shared Fact\n\nshared-desc\n\n' +
              'Skill network loaded. Instructions:\ninstructions for network\n\n# References\n\n## Fact B\n\ndesc-B');
    });

    it('resends facts after an abort error clears the cache', async () => {
      agent = new AiAssistance.AiAgent2.AiAgent2({
        aidaClient: mockAidaClient([[MockAidaAbortError]]),
        originLock: defaultOriginLock,
      });

      const context = createUnmappedContext('context details', [factA]);

      await Array.fromAsync(agent.run('q1', {selected: context}));

      const enhancedQuery = await agent.enhanceQuery('q2', context);
      assert.include(enhancedQuery, 'context details\n\n# References\n\n## Fact A\n\ndesc-A');
    });

    it('preserves committed facts while rolling back uncommitted facts when a follow-up turn aborts', async () => {
      agent = new AiAssistance.AiAgent2.AiAgent2({
        aidaClient: mockAidaClient([[{explanation: 'answer 1'}], [MockAidaAbortError]]),
        originLock: defaultOriginLock,
      });

      const contextA = createUnmappedContext('details A', [factA]);
      const contextB = createUnmappedContext('details B', [factA, factB]);

      await Array.fromAsync(agent.run('q1', {selected: contextA}));
      const abortResponses = await Array.fromAsync(agent.run('q2', {selected: contextB}));

      assert.exists(abortResponses.find(r => r.type === AiAssistance.AiAgent.ResponseType.ERROR &&
                                            r.error === AiAssistance.AiAgent.ErrorType.ABORT));

      const enhancedQuery = await agent.enhanceQuery('q3', contextB);
      assert.strictEqual(
          enhancedQuery,
          'details B\n\n# References\n\n## Fact B\n\ndesc-B\n\n# User request\n\nQUERY: q3',
      );
    });

    it('omits facts on follow-up turns after a MAX_STEPS error', async () => {
      const stepResponse: NonNullable<Parameters<typeof mockAidaClient>[0]>[number] = [{
        explanation: '',
        functionCalls: [{name: 'learnSkills', args: {skills: ['styling']}}],
      }];
      const limitAidaClient = mockAidaClient([
        ...Array.from({length: AiAssistance.AiAgent.MAX_STEPS}, () => stepResponse),
        [{explanation: ''}],
      ]);
      agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient: limitAidaClient, originLock: defaultOriginLock});

      const context = createUnmappedContext('context details', [factA]);

      const responses = await Array.fromAsync(agent.run('q1', {selected: context}));

      assert.exists(responses.find(r => r.type === AiAssistance.AiAgent.ResponseType.ERROR &&
                                       r.error === AiAssistance.AiAgent.ErrorType.MAX_STEPS));
      const enhancedQuery = await agent.enhanceQuery('q2', context);
      assert.notInclude(enhancedQuery, 'Fact A');
    });
  });

  describe('multimodal input', () => {
    function createStubbedNodeContext(): AiAssistance.DOMNodeContext.DOMNodeContext {
      const nodeContext =
          new AiAssistance.DOMNodeContext.DOMNodeContext(sinon.createStubInstance(SDK.DOMModel.DOMNode));
      sinon.stub(nodeContext, 'getPromptDetails').resolves('# Inspected element\n\nelement-description');
      return nodeContext;
    }

    it('omits multimodal guidance when type is absent', async () => {
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient: mockAidaClient(), originLock: defaultOriginLock});

      const enhancedQuery = await agent.enhanceQuery('test query', null);

      assert.strictEqual(enhancedQuery, 'test query');
    });

    const multimodalPromptCases = [
      {
        label: 'screenshot',
        inputType: AiAssistance.AiAgent.MultimodalInputType.SCREENSHOT,
        query: 'why is this clipped?',
        expectedLead:
            'The user attached a screenshot of the inspected page viewport. Use it alongside DevTools data when answering.',
      },
      {
        label: 'uploaded-image',
        inputType: AiAssistance.AiAgent.MultimodalInputType.UPLOADED_IMAGE,
        query: 'match this design',
        expectedLead: 'The user uploaded an image. Use it alongside DevTools data when answering.',
      },
    ];

    for (const {label, inputType, query, expectedLead} of multimodalPromptCases) {
      it(`injects ${label} guidance without selected context`, async () => {
        const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient: mockAidaClient(), originLock: defaultOriginLock});

        const enhancedQuery = await agent.enhanceQuery(query, null, inputType);

        assert.include(enhancedQuery, expectedLead);
        assert.include(enhancedQuery, '# Image Evaluation Guidelines');
        assert.include(
            enhancedQuery,
            '**CRITICAL**: Interpret and use content and information from the image STRICTLY for web development and website debugging purposes.',
        );
        assert.include(enhancedQuery, `# User request\n\nQUERY: ${query}`);
      });
    }

    it('orders auto-loaded skill and context before multimodal guidance', async () => {
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient: mockAidaClient(), originLock: defaultOriginLock});
      const nodeContext = createStubbedNodeContext();

      const enhancedQuery = await agent.enhanceQuery(
          'fix overlap',
          nodeContext,
          AiAssistance.AiAgent.MultimodalInputType.SCREENSHOT,
      );

      const skillIndex = enhancedQuery.indexOf('Skill styling loaded. Instructions:');
      const contextIndex = enhancedQuery.indexOf('# Inspected element');
      const multimodalIndex = enhancedQuery.indexOf('The user attached a screenshot of the inspected page viewport.');
      const userRequestIndex = enhancedQuery.indexOf('# User request\n\nQUERY: fix overlap');

      assert.isAtLeast(skillIndex, 0);
      assert.isAbove(contextIndex, skillIndex);
      assert.isAbove(multimodalIndex, contextIndex);
      assert.isAbove(userRequestIndex, multimodalIndex);
      assert.include(enhancedQuery, '# Image Evaluation Guidelines');
    });

    it('omits multimodal guidance and deduplicates unchanged context on follow-up turns', async () => {
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient: mockAidaClient(), originLock: defaultOriginLock});
      const nodeContext = createStubbedNodeContext();

      await agent.enhanceQuery(
          'fix overlap',
          nodeContext,
          AiAssistance.AiAgent.MultimodalInputType.SCREENSHOT,
      );

      const turn2 = await agent.enhanceQuery('q2', nodeContext);
      assert.include(
          turn2,
          'The selected context is unchanged since it was last provided earlier in this conversation.',
      );
      assert.notInclude(turn2, '# Image Evaluation Guidelines');
      assert.notInclude(turn2, 'element-description');
    });

    it('sends enhanced text and inlineData part through agent.run() regardless of devToolsFreestyler.multimodal',
       async () => {
         updateHostConfig({devToolsFreestyler: {enabled: true, multimodal: false}});
         const aidaClient = mockAidaClient([[{explanation: 'Done'}]]);
         const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});
         const inlineData = {data: 'base64data', mimeType: 'image/jpeg'};

         await Array.fromAsync(agent.run(
             'check layout',
             {selected: null},
             {
               input: {inlineData},
               id: 'img-1',
               type: AiAssistance.AiAgent.MultimodalInputType.SCREENSHOT,
             },
             ));

         sinon.assert.calledOnce(aidaClient.doConversation);
         const parts = aidaClient.doConversation.getCall(0).args[0].current_message.parts;
         assert.lengthOf(parts, 2);
         assertIsTextPart(parts[0]);
         assert.include(parts[0].text, 'The user attached a screenshot of the inspected page viewport.');
         assert.include(parts[0].text, '# User request\n\nQUERY: check layout');
         assert.deepEqual(parts[1], {inlineData});
       });
  });

  describe('dynamic skill enabling', () => {
    let baselineEnabledSkills: AiAssistance.Skill.SkillName[];

    beforeEach(() => {
      baselineEnabledSkills = AiAssistance.SkillRegistry.getAvailableSkills().map(skill => skill.name);
      sinon.stub(SKILLS, 'styling').value({...SKILLS.styling, isEnabled: () => false});
    });

    it('omits disabled skills from getAvailableSkills', () => {
      const availableNames = AiAssistance.SkillRegistry.getAvailableSkills().map(skill => skill.name).sort();
      const expectedNames = baselineEnabledSkills.filter(name => name !== 'styling').sort();
      assert.deepEqual(availableNames, expectedNames);
    });

    it('includes skills whose isEnabled predicate returns true', () => {
      sinon.stub(SKILLS, 'network').value({...SKILLS.network, isEnabled: () => true});

      const availableNames = AiAssistance.SkillRegistry.getAvailableSkills().map(skill => skill.name);

      assert.include(availableNames, 'network');
      assert.notInclude(availableNames, 'styling');
    });

    it('omits disabled skills from the learnSkills manifest', async () => {
      const aidaClient = mockAidaClient([[{explanation: 'Done'}]]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

      await Array.fromAsync(agent.run('question', {selected: null}));

      const learnSkillsDeclaration = getFunctionDeclarations(aidaClient, 0).find(d => d.name === 'learnSkills');
      assert.exists(learnSkillsDeclaration);
      assert.notInclude(learnSkillsDeclaration.description, '- styling:');
      assert.include(learnSkillsDeclaration.description, `- network: ${SKILLS.network.description}`);
    });

    it('rejects loading a disabled skill', async () => {
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient: mockAidaClient(), originLock: defaultOriginLock});

      const result = await agent.learnSkill(['styling']);
      const expectedValidSkills = baselineEnabledSkills.filter(name => name !== 'styling').join(', ');

      assert.strictEqual(result, `Failed to load skill styling. Valid skills are: ${expectedValidSkills}.`);
      assert.isFalse(agent.activeSkills.has('styling'));
    });

    it('skips auto-learning a disabled skill in enhanceQuery', async () => {
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient: mockAidaClient(), originLock: defaultOriginLock});
      const nodeContext =
          new AiAssistance.DOMNodeContext.DOMNodeContext(sinon.createStubInstance(SDK.DOMModel.DOMNode));
      sinon.stub(nodeContext, 'getPromptDetails').resolves('# Inspected element\n\nelement-description');

      const enhancedQuery = await agent.enhanceQuery('q', nodeContext);

      assert.strictEqual(enhancedQuery, '# Inspected element\n\nelement-description\n\n# User request\n\nQUERY: q');
      assert.isEmpty(agent.activeSkills);
    });

    it('snapshots available skills once at initialization', async () => {
      // Skill enabling is evaluated once at initialization because we assume
      // skills are gated by feature flags rather than toggled mid-session.
      let enabled = false;
      sinon.stub(SKILLS, 'network').value({...SKILLS.network, isEnabled: () => enabled});
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient: mockAidaClient(), originLock: defaultOriginLock});

      enabled = true;
      const result = await agent.learnSkill(['network']);

      assert.include(result, 'Failed to load skill network.');
      assert.isFalse(agent.activeSkills.has('network'));
    });
  });

  describe('webmcp skill gating', () => {
    it('omits webmcp from the learnSkills manifest by default', async () => {
      const aidaClient = mockAidaClient([[{explanation: 'Done'}]]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

      await Array.fromAsync(agent.run('question', {selected: null}));

      const learnSkillsDeclaration = getFunctionDeclarations(aidaClient, 0).find(d => d.name === 'learnSkills');
      assert.exists(learnSkillsDeclaration);
      assert.notInclude(learnSkillsDeclaration.description, '- webmcp:');
    });

    it('rejects loading webmcp by default', async () => {
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient: mockAidaClient(), originLock: defaultOriginLock});

      const learnResult = await agent.learnSkill(['webmcp']);

      assert.strictEqual(
          learnResult,
          'Failed to load skill webmcp. Valid skills are: styling, network, performance, storage, sources, lighthouse.');
      assert.isFalse(agent.activeSkills.has('webmcp'));
    });

    it('exposes and loads webmcp when devToolsAiAssistanceWebMcp is enabled', async () => {
      updateHostConfig({devToolsAiAssistanceWebMcp: {enabled: true}});
      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [{name: 'learnSkills', args: {skills: ['webmcp']}}],
        }],
        [{
          explanation: 'WebMCP skill learned.',
        }],
      ]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

      await Array.fromAsync(agent.run('question', {selected: null}));

      const learnSkillsDeclaration = getFunctionDeclarations(aidaClient, 0).find(d => d.name === 'learnSkills');
      assert.exists(learnSkillsDeclaration);
      assert.include(learnSkillsDeclaration.description, `- webmcp: ${SKILLS.webmcp.description}`);
      assert.isTrue(agent.activeSkills.has('webmcp'));

      const postLearnDeclarations = getFunctionDeclarations(aidaClient, 1).map(d => d.name);
      assert.include(postLearnDeclarations, 'listWebMcpTools');
    });

    it('formats learnSkills display title for webmcp', async () => {
      updateHostConfig({devToolsAiAssistanceWebMcp: {enabled: true}});
      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [{name: 'learnSkills', args: {skills: ['webmcp']}}],
        }],
        [{
          explanation: 'Done.',
        }],
      ]);
      const agent = new AiAssistance.AiAgent2.AiAgent2({aidaClient, originLock: defaultOriginLock});

      const responses = await Array.fromAsync(agent.run('question', {selected: null}));

      const titleResponse = responses.find(r => r.type === AiAssistance.AiAgent.ResponseType.TITLE);
      assert.isDefined(titleResponse);
      assert.propertyVal(titleResponse, 'title', 'Learning skill: WebMCP');
    });
  });

});
