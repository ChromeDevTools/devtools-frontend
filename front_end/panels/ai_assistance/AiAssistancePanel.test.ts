// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../ui/components/buttons/buttons.js';
import '../../ui/kit/kit.js';

import {assert} from 'chai';
import {after, afterEach, before, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as AiAssistanceModel from '../../models/ai_assistance/ai_assistance.js';
import * as Badges from '../../models/badges/badges.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as LighthouseModel from '../../models/lighthouse/lighthouse.js';
import * as NetworkTimeCalculator from '../../models/network_time_calculator/network_time_calculator.js';
import type * as Trace from '../../models/trace/trace.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {
  mockAidaClient,
  stripId,
} from '../../testing/AiAssistanceHelpers.js';
import {findMenuItemWithLabel} from '../../testing/ContextMenuHelpers.js';
import {assertScreenshot, doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {
  createTarget,
  deinitializeGlobalVars,
  initializeGlobalVars,
  updateHostConfig,
} from '../../testing/EnvironmentHelpers.js';
import {expectCall, expectCalled} from '../../testing/ExpectStubCall.js';
import {registerNoopActions, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createNetworkRequest} from '../../testing/NetworkRequestHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {SnapshotTester} from '../../testing/SnapshotTester.js';
import {createViewFunctionStub, type ViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import {getVeHash} from '../../testing/VisualLoggingHelpers.js';
import * as Dialogs from '../../ui/components/dialogs/dialogs.js';
import * as Snackbars from '../../ui/components/snackbars/snackbars.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';
import type * as TimelineComponents from '../timeline/components/components.js';
import * as Timeline from '../timeline/timeline.js';

import * as AiAssistancePanel from './ai_assistance.js';

const {urlString} = Platform.DevToolsPath;

let panels: AiAssistancePanel.AiAssistancePanel[] = [];
async function createAiAssistancePanel(options?: {
  aidaClient?: Host.AidaClient.AidaClient,
  aidaAvailability?: Host.AidaClient.AidaAccessPreconditions,
  chatView?: AiAssistancePanel.ChatView,
}): Promise<{
  panel: AiAssistancePanel.AiAssistancePanel,
  view: ViewFunctionStub<typeof AiAssistancePanel.AiAssistancePanel>,
  aidaClient: Host.AidaClient.AidaClient,
  stubAidaCheckAccessPreconditions: (aidaAvailability: Host.AidaClient.AidaAccessPreconditions) =>
      sinon.SinonStub<[], Promise<Host.AidaClient.AidaAccessPreconditions>>,
}> {
  let aidaAvailabilityForStub = options?.aidaAvailability ?? Host.AidaClient.AidaAccessPreconditions.AVAILABLE;

  const view = createViewFunctionStub(AiAssistancePanel.AiAssistancePanel, {chatView: options?.chatView});
  const aidaClient = options?.aidaClient ?? mockAidaClient();
  const checkAccessPreconditionsStub =
      sinon.stub(Host.AidaClient.AidaClient, 'checkAccessPreconditions').callsFake(() => {
        return Promise.resolve(aidaAvailabilityForStub);
      });
  const panel = new AiAssistancePanel.AiAssistancePanel(view, {
    aidaClient,
    aidaAvailability: aidaAvailabilityForStub,
  });
  panels.push(panel);

  renderElementIntoDOM(panel, {allowMultipleChildren: true});
  await view.nextInput;

  const stubAidaCheckAccessPreconditions = (aidaAvailability: Host.AidaClient.AidaAccessPreconditions) => {
    aidaAvailabilityForStub = aidaAvailability;
    return checkAccessPreconditionsStub;
  };

  return {
    panel,
    view,
    aidaClient,
    stubAidaCheckAccessPreconditions,
  };
}

function cleanup(): void {
  for (const panel of panels) {
    panel.detach();
  }
  panels = [];
  now = 0;
  performanceNowStub = null;
  LighthouseModel.ReportOriginTracker.ReportOriginTracker.removeInstance();
}

function openHistoryContextMenu(
    lastUpdate: AiAssistancePanel.ViewInput,
    item: string,
    ): {
  contextMenu: UI.ContextMenu.ContextMenu,
  id: number|undefined,
  entry: UI.ContextMenu.Item|undefined,
} {
  const contextMenu = new UI.ContextMenu.ContextMenu(new MouseEvent('click'));
  lastUpdate.populateHistoryMenu(contextMenu);

  const entry = findMenuItemWithLabel(contextMenu.defaultSection(), item);
  return {
    contextMenu,
    id: entry?.id(),
    entry,
  };
}

async function waitForSideEffectDialog(
    view: ViewFunctionStub<typeof AiAssistancePanel.AiAssistancePanel>,
    ): Promise<AiAssistancePanel.ChatMessage.ConfirmSideEffectDialog> {
  let nextInput = await view.nextInput;
  while (nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW) {
    const lastMessage = nextInput.props.messages.at(-1);
    const stepPart = lastMessage && 'parts' in lastMessage ?
        lastMessage.parts.find(p => p.type === 'step' && p.step.state.type === 'needs_approval') :
        null;
    if (stepPart && stepPart.type === 'step' && stepPart.step.state.type === 'needs_approval') {
      return stepPart.step.state.sideEffectDialog;
    }
    if (!nextInput.props.isLoading) {
      throw new Error('Conversation finished without showing a side effect dialog');
    }
    nextInput = await view.nextInput;
  }
  throw new Error('Side effect dialog was not reached');
}

async function waitForLoadingToFinish(
    view: ViewFunctionStub<typeof AiAssistancePanel.AiAssistancePanel>,
    ): Promise<AiAssistancePanel.ViewInput> {
  let nextInput = await view.nextInput;
  while (nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW && nextInput.props.isLoading) {
    nextInput = await view.nextInput;
  }
  return nextInput;
}

let now = 0;
let performanceNowStub: sinon.SinonStub|null = null;

function stubPerformanceNow(initialTime = 0): void {
  now = initialTime;
  performanceNowStub = sinon.stub(performance, 'now').callsFake(() => now);
}

/**
 * Advances the clock past the input protection window before answering the permission dialog.
 * The test must call `stubPerformanceNow()` before the prompt appears, because the panel reads
 * the clock when it shows the prompt.
 */
function approveSideEffect(
    dialog: AiAssistancePanel.ChatMessage.ConfirmSideEffectDialog,
    decision: AiAssistanceModel.Tool.PermissionDecision = AiAssistanceModel.Tool.PermissionDecision.ALLOW_ONCE,
    ): void {
  assert.isNotNull(performanceNowStub, 'Call stubPerformanceNow() before the permission prompt appears.');
  now += 500;
  dialog.onAnswer(decision);
}

function summarizeSteps(viewInput: AiAssistancePanel.ViewInput): unknown[] {
  assert(viewInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
  const lastMessage = viewInput.props.messages.at(-1);
  assert.exists(lastMessage);
  assert(lastMessage.entity === AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL);
  return lastMessage.parts.filter(part => part.type === 'step')
      .map(part => ({title: part.step.title, output: part.step.output, state: part.step.state.type}));
}

function assertIsStep(
    part: AiAssistancePanel.ChatMessage.ModelMessagePart|undefined,
    ): asserts part is AiAssistancePanel.ChatMessage.StepPart {
  assert.strictEqual(part?.type, 'step');
}

function assertIsAnswer(
    part: AiAssistancePanel.ChatMessage.ModelMessagePart|undefined,
    ): asserts part is AiAssistancePanel.ChatMessage.AnswerPart {
  assert.strictEqual(part?.type, 'answer');
}

/**
 * Creates a stubbed element node belonging to a document at `documentUrl`.
 *
 * `sinon.createStubInstance` replaces every method, including `securityOrigin()`,
 * so it is stubbed explicitly. Without it the node reports no origin at all and
 * the panel treats it as cross-origin.
 */
function createStubbedElementNodeInDocument(documentUrl: string): sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode> {
  const node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
    nodeType: Node.ELEMENT_NODE,
  });
  node.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create(documentUrl));
  return node;
}

describe('AI Assistance Panel', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();

  let viewManagerIsViewVisibleStub: sinon.SinonStub<[viewId: string], boolean>;
  let viewManagerLocationNameStub: sinon.SinonStub<[viewId: string], string>;

  async function enableAllFeatureAndSetting() {
    viewManagerIsViewVisibleStub.callsFake(viewName => viewName === 'elements');
    Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
    Common.Settings.Settings.instance()
        .resolve(AiAssistanceModel.AiUtils.aiAssistanceV2OptInChangeDialogSeenSettingDescriptor)
        .set(true);
    sinon
        .stub(
            AiAssistanceModel.DOMNodeContext.DOMNodeContext.prototype,
            'getSuggestions',
            )
        .returns(Promise.resolve([{title: 'test suggestion'}]));
    const featureFlags = [
      'devToolsFreestyler',
      'devToolsAiAssistanceNetworkAgent',
      'devToolsAiAssistanceFileAgent',
      'devToolsAiAssistancePerformanceAgent',
      'devToolsAiAssistanceStorageAgent',
    ].reduce((acc, flag) => {
      return {
        [flag]: {
          enabled: true,
        },
        ...acc,
      };
    }, {});
    updateHostConfig({
      aidaAvailability: {
        enabled: true,
      },
      ...featureFlags,
    });
  }

  beforeEach(() => {
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance');
    viewManagerIsViewVisibleStub = sinon.stub(
        UI.ViewManager.ViewManager.instance(),
        'isViewVisible',
    );
    viewManagerLocationNameStub = sinon
                                      .stub(
                                          UI.ViewManager.ViewManager.instance(),
                                          'locationNameForViewId',
                                          )
                                      .returns('drawer-view');
    registerNoopActions([
      'elements.toggle-element-search',
      'timeline.record-reload',
      'timeline.toggle-recording',
      'timeline.show-history',
      'components.collect-garbage',
      'network.toggle-recording',
      'network.clear',
    ]);

    updateHostConfig({
      aidaAvailability: {
        enabled: true,
      },
      devToolsFreestyler: {
        enabled: true,
      },
      devToolsAiAssistanceNetworkAgent: {
        enabled: true,
      },
      devToolsAiAssistanceFileAgent: {
        enabled: true,
      },
    });

    UI.Context.Context.instance().setFlavor(
        Timeline.TimelinePanel.TimelinePanel,
        null,
    );
    UI.Context.Context.instance().setFlavor(
        SDK.NetworkRequest.NetworkRequest,
        null,
    );
    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, null);
    UI.Context.Context.instance().setFlavor(
        AiAssistanceModel.AIContext.AgentFocus,
        null,
    );
    UI.Context.Context.instance().setFlavor(
        Workspace.UISourceCode.UISourceCode,
        null,
    );
  });

  afterEach(() => {
    cleanup();
    viewManagerIsViewVisibleStub.reset();
  });

  describe('disabled view', () => {
    it('should render disabled view when no account email', async () => {
      const {view} = await createAiAssistancePanel({
        aidaAvailability: Host.AidaClient.AidaAccessPreconditions.NO_ACCOUNT_EMAIL,
      });
      assert(view.input.state === AiAssistancePanel.ViewState.DISABLED_VIEW);
    });

    it('should render disabled view when sync paused', async () => {
      const {view} = await createAiAssistancePanel({
        aidaAvailability: Host.AidaClient.AidaAccessPreconditions.SYNC_IS_PAUSED,
      });
      assert(view.input.state === AiAssistancePanel.ViewState.DISABLED_VIEW);
    });

    it('should render disabled view when no internet', async () => {
      const {view} = await createAiAssistancePanel({
        aidaAvailability: Host.AidaClient.AidaAccessPreconditions.NO_INTERNET,
      });
      assert(view.input.state === AiAssistancePanel.ViewState.DISABLED_VIEW);
    });

    it('should render disabled view when the consent is not given before', async () => {
      const {view} = await createAiAssistancePanel();
      assert(view.input.state === AiAssistancePanel.ViewState.DISABLED_VIEW);
    });

    it('should switch from disabled view to empty state when enabling setting', async () => {
      const {view} = await createAiAssistancePanel();
      assert(view.input.state === AiAssistancePanel.ViewState.DISABLED_VIEW);
      Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.EXPLORE_VIEW);
    });

    it('should render empty state when the consent is given before', async () => {
      Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
      const {view} = await createAiAssistancePanel();
      assert(view.input.state === AiAssistancePanel.ViewState.EXPLORE_VIEW);
    });

    it('should render the disabled view when the setting is disabled', async () => {
      Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
      sinon.stub(AiAssistanceModel.AiUtils.aiAssistanceEnabledSettingDescriptor, 'isAvailable').returns({
        status: Common.Settings.SettingAvailability.DISABLED,
        reason: [AiAssistanceModel.AiUtils.DisabledReason.POLICY_RESTRICTED],
      });
      const {view} = await createAiAssistancePanel();
      assert(view.input.state === AiAssistancePanel.ViewState.DISABLED_VIEW);
    });

    it('should render the disabled view when blocked by age', async () => {
      Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
      updateHostConfig({
        aidaAvailability: {
          blockedByAge: true,
        },
        devToolsFreestyler: {
          enabled: true,
        },
      });
      const {view} = await createAiAssistancePanel();
      assert(view.input.state === AiAssistancePanel.ViewState.DISABLED_VIEW);
    });

    it('updates when the user logs in', async () => {
      Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);

      const {view, stubAidaCheckAccessPreconditions} = await createAiAssistancePanel({
        aidaAvailability: Host.AidaClient.AidaAccessPreconditions.NO_ACCOUNT_EMAIL,
      });

      assert(view.input.state === AiAssistancePanel.ViewState.DISABLED_VIEW);
      assert.strictEqual(
          view.input.props.aidaAvailability,
          Host.AidaClient.AidaAccessPreconditions.NO_ACCOUNT_EMAIL,
      );

      stubAidaCheckAccessPreconditions(
          Host.AidaClient.AidaAccessPreconditions.AVAILABLE,
      );

      Host.AidaClient.HostConfigTracker.instance().dispatchEventToListeners(
          Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED,
          Host.AidaClient.AidaAccessPreconditions.AVAILABLE,
      );

      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.EXPLORE_VIEW);
      assert.notExists(view.input.props);
    });
  });

  describe('rating', () => {
    beforeEach(async () => {
      await enableAllFeatureAndSetting();
    });

    it('should allow logging if configured', async () => {
      updateHostConfig({
        aidaAvailability: {
          enabled: true,
          disallowLogging: false,
        },
      });
      const {aidaClient, view} = await createAiAssistancePanel();

      const aidaClientCall = expectCall(
          aidaClient.registerClientEvent as sinon.SinonStub,
      );
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      view.input.props.onFeedbackSubmit(0, Host.AidaClient.Rating.POSITIVE);

      const [aidaClientEvent] = await aidaClientCall;
      assert.isFalse(aidaClientEvent.disable_user_content_logging);
    });

    it('should not allow showing the feedback form even when logging is enabled', async () => {
      updateHostConfig({
        aidaAvailability: {
          enabled: true,
          disallowLogging: false,
        },
      });
      const {view} = await createAiAssistancePanel();

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isFalse(view.input.props.canShowFreeFormFeedback);
    });

    it('should send POSITIVE rating to aida client when the user clicks on positive rating', async () => {
      updateHostConfig({
        aidaAvailability: {
          enabled: true,
          disallowLogging: true,
        },
      });
      const RPC_ID = 999;
      const {aidaClient, view} = await createAiAssistancePanel();

      const aidaClientCall = expectCall(
          aidaClient.registerClientEvent as sinon.SinonStub,
      );
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      view.input.props.onFeedbackSubmit(
          RPC_ID,
          Host.AidaClient.Rating.POSITIVE,
      );
      const [aidaClientEvent] = await aidaClientCall;

      assert.deepEqual(aidaClientEvent, {
        corresponding_aida_rpc_global_id: RPC_ID,
        do_conversation_client_event: {
          user_feedback: {
            sentiment: 'POSITIVE',
            user_input: {
              comment: undefined,
            },
          },
        },
        disable_user_content_logging: true,
      });
    });

    it('should send NEGATIVE rating to aida client when the user clicks on negative rating', async () => {
      updateHostConfig({
        aidaAvailability: {
          enabled: true,
          disallowLogging: true,
        },
      });
      const RPC_ID = 999;
      const {aidaClient, view} = await createAiAssistancePanel();

      const aidaClientCall = expectCall(
          aidaClient.registerClientEvent as sinon.SinonStub,
      );
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      view.input.props.onFeedbackSubmit(
          RPC_ID,
          Host.AidaClient.Rating.NEGATIVE,
      );
      const [aidaClientEvent] = await aidaClientCall;

      assert.deepEqual(aidaClientEvent, {
        corresponding_aida_rpc_global_id: RPC_ID,
        do_conversation_client_event: {
          user_feedback: {
            sentiment: 'NEGATIVE',
            user_input: {
              comment: undefined,
            },
          },
        },
        disable_user_content_logging: true,
      });
    });

    it('should send feedback text with data', async () => {
      updateHostConfig({
        aidaAvailability: {
          enabled: true,
          disallowLogging: true,
        },
      });
      const feedback = 'This helped me a ton.';
      const RPC_ID = 999;
      const {aidaClient, view} = await createAiAssistancePanel();
      const aidaClientCall = expectCall(
          aidaClient.registerClientEvent as sinon.SinonStub,
      );
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      view.input.props.onFeedbackSubmit(
          RPC_ID,
          Host.AidaClient.Rating.POSITIVE,
          feedback,
      );
      const [aidaClientEvent] = await aidaClientCall;
      assert.deepEqual(aidaClientEvent, {
        corresponding_aida_rpc_global_id: RPC_ID,
        do_conversation_client_event: {
          user_feedback: {
            sentiment: 'POSITIVE',
            user_input: {
              comment: feedback,
            },
          },
        },
        disable_user_content_logging: true,
      });
    });
  });

  describe('server-side logging', () => {
    beforeEach(async () => {
      AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance();
      await enableAllFeatureAndSetting();
      updateHostConfig({
        aidaAvailability: {
          enabled: true,
          disallowLogging: false,
        },
      });
    });

    it('disables logging for a cookie conversation without leaking into a new conversation', async () => {
      const aidaClient = mockAidaClient([
        [{explanation: 'Cookie answer.'}],
        [{explanation: 'Cookie summary.'}],
        [{explanation: 'Stale cookie summary.'}],
        [{explanation: 'New chat summary.'}],
      ]);
      const origin = 'https://example.com';
      const cookieItem = new AiAssistanceModel.StorageItem.CookieItem(origin, origin, 'session_id');
      UI.Context.Context.instance().setFlavor(AiAssistanceModel.StorageItem.StorageItem, cookieItem);
      const {panel, view} = await createAiAssistancePanel({aidaClient});
      void panel.handleAction('ai-assistance.storage-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      void nextInput.props.onTextSubmit('Inspect this cookie');
      nextInput = await waitForLoadingToFinish(view);
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      await nextInput.props.generateConversationSummary(nextInput.props.conversationMarkdown);
      const summaryRequest = aidaClient.doConversation.lastCall.firstArg;
      assert.strictEqual(
          summaryRequest.client_feature,
          Host.AidaClient.ClientFeature.CHROME_CONVERSATION_SUMMARY_AGENT,
      );
      assert.isTrue(summaryRequest.metadata?.disable_user_content_logging);

      nextInput.props.onFeedbackSubmit(1, Host.AidaClient.Rating.POSITIVE);
      assert.isTrue(aidaClient.registerClientEvent.lastCall.firstArg.disable_user_content_logging);

      const cookieChatViewProps = nextInput.props;
      UI.Context.Context.instance().setFlavor(AiAssistanceModel.StorageItem.StorageItem, null);
      nextInput.props.onNewConversation();
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      await cookieChatViewProps.generateConversationSummary('stale cookie chat');
      assert.isTrue(aidaClient.doConversation.lastCall.firstArg.metadata?.disable_user_content_logging);

      cookieChatViewProps.onFeedbackSubmit(2, Host.AidaClient.Rating.POSITIVE);
      assert.isTrue(aidaClient.registerClientEvent.lastCall.firstArg.disable_user_content_logging);

      await nextInput.props.generateConversationSummary('fresh chat');
      assert.isFalse(aidaClient.doConversation.lastCall.firstArg.metadata?.disable_user_content_logging);

      nextInput.props.onFeedbackSubmit(3, Host.AidaClient.Rating.POSITIVE);
      assert.isFalse(aidaClient.registerClientEvent.lastCall.firstArg.disable_user_content_logging);
    });

    it('disables logging for summary and feedback when reopening a historic conversation', async () => {
      await AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance().upsertHistoryEntry({
        id: 'historic-chat-1',
        type: AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING,
        history: [
          {
            type: AiAssistanceModel.AiAgent.ResponseType.USER_QUERY,
            query: 'Historic question',
          },
          {
            type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
            text: 'Historic answer',
            complete: true,
          },
        ],
      });

      const aidaClient = mockAidaClient([
        [{explanation: 'Historic summary.'}],
      ]);
      const {view} = await createAiAssistancePanel({aidaClient});
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      const {contextMenu, id} = openHistoryContextMenu(view.input, 'Historic question');
      assert.isDefined(id);
      contextMenu.invokeHandler(id);
      const historicView = await view.nextInput;
      assert(historicView.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      await historicView.props.generateConversationSummary(historicView.props.conversationMarkdown);
      assert.isTrue(aidaClient.doConversation.lastCall.firstArg.metadata?.disable_user_content_logging);

      historicView.props.onFeedbackSubmit(4, Host.AidaClient.Rating.POSITIVE);
      assert.isTrue(aidaClient.registerClientEvent.lastCall.firstArg.disable_user_content_logging);
    });

    it('picks up updated disallowLogging when starting a new conversation', async () => {
      const aidaClient = mockAidaClient([
        [{explanation: 'Initial summary.'}],
        [{explanation: 'Later summary.'}],
      ]);
      const {view} = await createAiAssistancePanel({aidaClient});
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      await view.input.props.generateConversationSummary('before flip');
      assert.isFalse(aidaClient.doConversation.lastCall.firstArg.metadata?.disable_user_content_logging);

      view.input.props.onFeedbackSubmit(5, Host.AidaClient.Rating.POSITIVE);
      assert.isFalse(aidaClient.registerClientEvent.lastCall.firstArg.disable_user_content_logging);

      updateHostConfig({
        aidaAvailability: {
          enabled: true,
          disallowLogging: true,
        },
      });

      view.input.props.onNewConversation();
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      await nextInput.props.generateConversationSummary('after flip');
      assert.isTrue(aidaClient.doConversation.lastCall.firstArg.metadata?.disable_user_content_logging);

      nextInput.props.onFeedbackSubmit(6, Host.AidaClient.Rating.POSITIVE);
      assert.isTrue(aidaClient.registerClientEvent.lastCall.firstArg.disable_user_content_logging);
    });
  });

  describe('contexts', () => {
    beforeEach(async () => {
      await enableAllFeatureAndSetting();
    });

    const tests = [
      {
        flavor: SDK.DOMModel.DOMNode,
        name: 'DOMNode',
        createContext: () => {
          const node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
            nodeType: Node.ELEMENT_NODE,
          });
          return new AiAssistanceModel.DOMNodeContext.DOMNodeContext(node);
        },
        action: 'freestyler.elements-floating-button',
      },
      {
        flavor: SDK.NetworkRequest.NetworkRequest,
        name: 'NetworkRequest',
        createContext: () => {
          const networkRequest = createNetworkRequest({
            url: urlString`https://example.com`,
            documentURL: urlString`https://example.com`,
          });
          return new AiAssistanceModel.RequestContext.RequestContext(
              networkRequest,
              sinon.createStubInstance(
                  NetworkTimeCalculator.NetworkTransferDurationCalculator,
                  ),
          );
        },
        action: 'drjones.network-floating-button',
      },
      {
        flavor: AiAssistanceModel.AIContext.AgentFocus,
        name: 'AgentFocus',
        createContext: () => {
          const parsedTrace = {
            insights: new Map(),
            data: {
              Meta: {
                mainFrameId: '',
                mainFrameURL: 'https://www.example.com',
              },
            },
          } as Trace.TraceModel.ParsedTrace;
          return AiAssistanceModel.PerformanceTraceContext.PerformanceTraceContext.fromParsedTrace(
              parsedTrace,
          );
        },
        action: 'drjones.performance-panel-context',
      },
      {
        flavor: Workspace.UISourceCode.UISourceCode,
        name: 'UISourceCode',
        createContext: () => {
          const file = sinon.createStubInstance(
              Workspace.UISourceCode.UISourceCode,
              {
                url: urlString`https://www.example.com/app.js`,
              },
          );
          file.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://www.example.com'));
          return new AiAssistanceModel.FileContext.FileContext(file);
        },
        action: 'drjones.sources-panel-context',
      },
    ];

    for (const test of tests) {
      it(`should use the selected ${test.name} context after the widget is shown`, async () => {
        const {panel, view} = await createAiAssistancePanel();
        const context = test.createContext();
        const contextItem = context.getItem();
        if (!contextItem) {
          throw new Error('Context is not available');
        }
        UI.Context.Context.instance().setFlavor(test.flavor, contextItem);
        void panel.handleAction(test.action);

        const nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isTrue(nextInput.props.isContextSelected);
        assert.strictEqual(nextInput.props.context?.getItem(), contextItem);
      });

      it(`should update the selected ${test.name} context whenever flavor changes`, async () => {
        const {panel, view} = await createAiAssistancePanel();
        void panel.handleAction(test.action);
        let nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isFalse(nextInput.props.isContextSelected);
        const context = test.createContext();
        const contextItem = context.getItem();
        if (!contextItem) {
          throw new Error('Context is not available');
        }
        UI.Context.Context.instance().setFlavor(test.flavor, contextItem);
        UI.Context.Context.instance().setFlavor(test.flavor, contextItem);
        nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isTrue(nextInput.props.isContextSelected);
        assert.strictEqual(nextInput.props.context?.getItem(), contextItem);
      });

      it(`should ignore ${test.name} flavor change after the panel was hidden`, async () => {
        const {view, panel} = await createAiAssistancePanel();
        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isFalse(view.input.props.isContextSelected);
        const callCount = view.callCount;
        panel.hideWidget();
        const context = test.createContext();
        const contextItem = context.getItem();
        if (!contextItem) {
          throw new Error('Context is not available');
        }
        UI.Context.Context.instance().setFlavor(test.flavor, contextItem);
        sinon.assert.callCount(view, callCount);
      });
    }

    it('should set selected context to null when the change DOMNode flavor is not an ELEMENT_NODE', async () => {
      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isFalse(nextInput.props.isContextSelected);

      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
        nodeType: Node.COMMENT_NODE,
      });
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isFalse(nextInput.props.isContextSelected);
    });

    it('should clear the text input when the context changes to null', async () => {
      const chatView = sinon.createStubInstance(AiAssistancePanel.ChatView);
      const {panel, view} = await createAiAssistancePanel({chatView});

      // Firstly, start a conversation and set a context
      const fakeParsedTrace = {
        insights: new Map(),
        data: {
          Meta: {mainFrameId: '', mainFrameURL: 'https://www.example.com'},
        },
      } as Trace.TraceModel.ParsedTrace;
      const context = AiAssistanceModel.PerformanceTraceContext.PerformanceTraceContext.fromParsedTrace(
          fakeParsedTrace,
      );
      UI.Context.Context.instance().setFlavor(
          AiAssistanceModel.AIContext.AgentFocus,
          context.getItem(),
      );

      void panel.handleAction('drjones.performance-panel-context');
      let nextInput = await view.nextInput;
      // Now clear the context and check we cleared out the text
      UI.Context.Context.instance().setFlavor(
          AiAssistanceModel.AIContext.AgentFocus,
          null,
      );

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isTrue(nextInput.props.isTextInputDisabled);
    });

    it('enables text input and context actions when devToolsAiV2Architecture is enabled without selected context',
       async () => {
         updateHostConfig({
           devToolsAiAssistanceContextSelectionAgent: {
             enabled: false,
           },
           devToolsAiV2Architecture: {
             enabled: true,
           },
         });
         const {panel, view} = await createAiAssistancePanel();
         void panel.handleAction('freestyler.elements-floating-button');
         const nextInput = await view.nextInput;
         assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
         assert.isFalse(nextInput.props.isTextInputDisabled);
         assert.isNotNull(nextInput.props.onContextRemoved);
       });

    it('should suspend auto-selection when context is manually removed', async () => {
      updateHostConfig({
        devToolsAiAssistanceContextSelectionAgent: {
          enabled: true,
        },
      });
      const {panel, view} = await createAiAssistancePanel();
      const initialNode = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
        nodeType: Node.ELEMENT_NODE,
      });

      UI.Context.Context.instance().setFlavor(
          SDK.DOMModel.DOMNode,
          initialNode,
      );

      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isTrue(nextInput.props.isContextSelected);

      nextInput.props.onContextRemoved?.();
      nextInput = await view.nextInput;

      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isFalse(nextInput.props.isContextSelected);

      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
        nodeType: Node.ELEMENT_NODE,
      });
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isFalse(nextInput.props.isContextSelected);

      nextInput.props.onContextAdd?.();
      nextInput = await view.nextInput;

      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isTrue(nextInput.props.isContextSelected);

      const node2 = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
        nodeType: Node.ELEMENT_NODE,
      });
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node2);
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isTrue(nextInput.props.isContextSelected);
      assert.strictEqual(nextInput.props.context?.getItem(), node2);
    });

    it('should not update the context when the conversation is not empty if the feature is enabled', async () => {
      updateHostConfig({
        devToolsAiAssistanceContextSelectionAgent: {
          enabled: true,
        },
      });

      const networkRequest = createNetworkRequest({
        url: urlString`https://example.com`,
        documentURL: urlString`https://example.com`,
      });
      UI.Context.Context.instance().setFlavor(
          SDK.NetworkRequest.NetworkRequest,
          networkRequest,
      );

      const initialNode = createStubbedElementNodeInDocument('https://example.com');

      UI.Context.Context.instance().setFlavor(
          SDK.DOMModel.DOMNode,
          initialNode,
      );
      viewManagerIsViewVisibleStub.callsFake(
          viewName => viewName === 'elements',
      );

      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([
          [{explanation: 'test response'}, {explanation: 'test response'}],
        ]),
      });

      void panel.handleAction('freestyler.elements-floating-button');

      let nextInput = await view.nextInput;

      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isTrue(nextInput.props.isContextSelected);
      assert.isTrue(nextInput.props.isContextSelected);
      assert.strictEqual(nextInput.props.context?.getItem(), initialNode);

      // Send a message to make the conversation not empty
      void nextInput.props.onTextSubmit('test');
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      viewManagerIsViewVisibleStub.callsFake(
          viewName => viewName === 'network',
      );
      UI.ViewManager.ViewManager.instance().dispatchEventToListeners(
          UI.ViewManager.Events.VIEW_VISIBILITY_CHANGED,
          {
            location: 'panel',
            revealedViewId: 'network',
            hiddenViewId: undefined,
          },
      );
      void nextInput.props.onTextSubmit('test');
      nextInput = await view.nextInput;

      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.strictEqual(
          nextInput.props.context?.getItem(),
          initialNode,
          'selectedContext should be initial node',
      );
    });
  });

  describe('chat input', () => {
    it('should save text state between changing view', async () => {
      await enableAllFeatureAndSetting();
      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.strictEqual(nextInput.props.textInputValue, '');

      nextInput.props.onTextChange('test text');

      const stub = sinon.stub(AiAssistanceModel.AiUtils.aiAssistanceEnabledSettingDescriptor, 'isAvailable').returns({
        status: Common.Settings.SettingAvailability.DISABLED,
        reason: [AiAssistanceModel.AiUtils.DisabledReason.POLICY_RESTRICTED],
      });
      Host.AidaClient.HostConfigTracker.instance().dispatchEventToListeners(
          Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED,
          Host.AidaClient.AidaAccessPreconditions.AVAILABLE,
      );
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.DISABLED_VIEW);

      stub.restore();
      Host.AidaClient.HostConfigTracker.instance().dispatchEventToListeners(
          Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED,
          Host.AidaClient.AidaAccessPreconditions.AVAILABLE,
      );
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.strictEqual(nextInput.props.textInputValue, 'test text');
    });

    it('should clear text state when starting a new chat', async () => {
      await enableAllFeatureAndSetting();
      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      nextInput.props.onTextChange('test text');

      nextInput.props.onNewConversation();

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.strictEqual(nextInput.props.textInputValue, '');
    });
  });

  describe('storage suggestions', () => {
    it('should show default suggestions when no context is attached', async () => {
      await enableAllFeatureAndSetting();
      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('ai-assistance.storage-floating-button');

      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.emptyStateSuggestions, [
        {
          title: 'How is localStorage used on this page?',
          jslogContext: 'storage-default',
        },
        {
          title: 'How is sessionStorage used on this page?',
          jslogContext: 'storage-default',
        },
        {
          title: 'What cookies are stored for this page?',
          jslogContext: 'storage-default',
        },
      ]);
    });
  });

  describe('toggle search element action', () => {
    let toggleSearchElementAction: UI.ActionRegistration.Action;
    beforeEach(async () => {
      toggleSearchElementAction = UI.ActionRegistry.ActionRegistry.instance().getAction(
          'elements.toggle-element-search',
      );
      toggleSearchElementAction.setToggled(false);
      await enableAllFeatureAndSetting();
    });

    it('should set inspectElementToggled when the widget is shown', async () => {
      const {view} = await createAiAssistancePanel();
      toggleSearchElementAction.setToggled(true);
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isTrue(nextInput.props.inspectElementToggled);
    });

    it('should update inspectElementToggled when the action is toggled', async () => {
      const {view} = await createAiAssistancePanel();
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isFalse(view.input.props.inspectElementToggled);

      toggleSearchElementAction.setToggled(true);
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isTrue(nextInput.props.inspectElementToggled);
    });

    it('should not update toggleSearchElementAction when the widget is not shown', async () => {
      toggleSearchElementAction.setToggled(false);

      const {view, panel} = await createAiAssistancePanel();
      const callCount = view.callCount;
      panel.hideWidget();

      toggleSearchElementAction.setToggled(true);

      const uiSourceCode = sinon.createStubInstance(
          Workspace.UISourceCode.UISourceCode,
      );
      UI.Context.Context.instance().setFlavor(
          Workspace.UISourceCode.UISourceCode,
          uiSourceCode,
      );

      sinon.assert.callCount(view, callCount);
    });

    it('should clean up the abort event listener when inspect element finishes', async () => {
      stubPerformanceNow();
      updateHostConfig({
        devToolsAiAssistanceContextSelectionAgent: {enabled: true},
      });

      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [{
            name: 'inspectDom',
            args: {},
          }],
        }],
        [{
          explanation: 'Inspected element',
        }],
      ]);

      const {view} = await createAiAssistancePanel({aidaClient});
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      view.input.props.onContextRemoved?.();

      const addEventListenerSpy = sinon.spy(AbortSignal.prototype, 'addEventListener');
      const removeEventListenerSpy = sinon.spy(AbortSignal.prototype, 'removeEventListener');
      const inspectModeStarted = expectCall(sinon.stub(
          UI.ActionRegistry.ActionRegistry.instance().getAction('elements.toggle-element-search'), 'execute'));

      void view.input.props.onTextSubmit('inspect element');

      const sideEffectDialog = await waitForSideEffectDialog(view);
      approveSideEffect(sideEffectDialog, AiAssistanceModel.Tool.PermissionDecision.ALLOW_ONCE);

      // Wait until handleInspectElement has registered its listeners and started inspect mode.
      await inspectModeStarted;

      sinon.assert.calledWith(addEventListenerSpy, 'abort');
      const abortListener = addEventListenerSpy.getCalls().find(call => call.args[0] === 'abort')?.args[1];
      assert.isDefined(abortListener);

      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
        nodeType: Node.ELEMENT_NODE,
      });
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

      await waitForLoadingToFinish(view);

      sinon.assert.calledWith(removeEventListenerSpy, 'abort', abortListener);
    });

    it('waitForSideEffectDialog should throw if conversation finishes without a side effect', async () => {
      const aidaClient = mockAidaClient([
        [{
          explanation: 'Regular response without tools',
        }],
      ]);

      const {view} = await createAiAssistancePanel({aidaClient});
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void view.input.props.onTextSubmit('hello');

      try {
        await waitForSideEffectDialog(view);
        assert.fail('Expected waitForSideEffectDialog to throw');
      } catch (err) {
        assert.instanceOf(err, Error);
        assert.strictEqual(err.message, 'Conversation finished without showing a side effect dialog');
      }
    });
  });

  describe('AI explorer badge', () => {
    beforeEach(async () => {
      await enableAllFeatureAndSetting();
    });

    it('should trigger started-ai-conversation action', async () => {
      const recordActionSpy = sinon.spy(
          Badges.UserBadges.instance(),
          'recordAction',
      );
      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([
          [{explanation: 'test'}],
          [{explanation: 'test'}],
        ]),
      });

      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('test');

      sinon.assert.calledOnceWithExactly(
          recordActionSpy,
          Badges.BadgeAction.STARTED_AI_CONVERSATION,
      );

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('test 2');
      nextInput = await view.nextInput;
      sinon.assert.calledOnce(recordActionSpy);
    });
  });

  describe('query submission', () => {
    beforeEach(async () => {
      await enableAllFeatureAndSetting();
    });

    it('should log start-conversation VE event only on first turn and record AiAssistanceQuerySubmitted on each turn',
       async () => {
         const recordFunctionCallStub = sinon.stub(
             Host.InspectorFrontendHost.InspectorFrontendHostInstance,
             'recordFunctionCall',
         );
         const actionTakenSpy = sinon.spy(
             Host.userMetrics,
             'actionTaken',
         );
         const querySubmittedSpy = actionTakenSpy.withArgs(Host.UserMetrics.Action.AiAssistanceQuerySubmitted);

         const {panel, view} = await createAiAssistancePanel({
           aidaClient: mockAidaClient([
             [{explanation: 'test'}],
             [{explanation: 'test 2'}],
           ]),
         });

         void panel.handleAction('freestyler.elements-floating-button');
         const nextInput = await view.nextInput;
         assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

         // Turn 1.
         void nextInput.props.onTextSubmit('test');
         const turn1Finished = await waitForLoadingToFinish(view);

         sinon.assert.calledOnce(recordFunctionCallStub);
         sinon.assert.callCount(querySubmittedSpy, 1);

         // Turn 2.
         assert(turn1Finished.state === AiAssistancePanel.ViewState.CHAT_VIEW);
         void turn1Finished.props.onTextSubmit('test 2');
         await waitForLoadingToFinish(view);

         // start-conversation must NOT be called on subsequent turns.
         sinon.assert.calledOnce(recordFunctionCallStub);
         // But AiAssistanceQuerySubmitted must be called on turn 2 (twice total).
         sinon.assert.callCount(querySubmittedSpy, 2);
       });

    it('scrolls to bottom on follow-up turns without selected context in AI V2', async () => {
      updateHostConfig({
        devToolsAiV2Architecture: {
          enabled: true,
        },
      });
      const chatView = sinon.createStubInstance(AiAssistancePanel.ChatView);
      const {panel, view} = await createAiAssistancePanel({
        chatView,
        aidaClient: mockAidaClient([
          [{explanation: 'turn 1 answer'}],
          [{explanation: 'turn 2 answer'}],
        ]),
      });

      void panel.handleAction('freestyler.elements-floating-button');
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isNull(nextInput.props.context);

      // Turn 1.
      void nextInput.props.onTextSubmit('turn 1');
      const turn1Finished = await waitForLoadingToFinish(view);
      sinon.assert.calledOnce(chatView.scrollToBottom);

      // Turn 2.
      assert(turn1Finished.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void turn1Finished.props.onTextSubmit('turn 2');
      await waitForLoadingToFinish(view);
      sinon.assert.calledTwice(chatView.scrollToBottom);
    });

    it('does not trigger a second scrollToBottom on context events', async () => {
      const continueAfterUserQuery = Promise.withResolvers<void>();
      sinon.stub(AiAssistanceModel.StylingAgent.StylingAgent.prototype, 'run').returns((async function*() {
        await continueAfterUserQuery.promise;
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.CONTEXT,
          details: [{title: 'DOM', text: '<div></div>'}],
        };
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
          text: 'Done',
          complete: true,
        };
      })());

      const chatView = sinon.createStubInstance(AiAssistancePanel.ChatView);
      const {panel, view} = await createAiAssistancePanel({chatView});

      void panel.handleAction('freestyler.elements-floating-button');
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      void nextInput.props.onTextSubmit('test');
      await view.nextInput;
      sinon.assert.calledOnce(chatView.scrollToBottom);

      continueAfterUserQuery.resolve();
      await waitForLoadingToFinish(view);
      sinon.assert.calledOnce(chatView.scrollToBottom);
    });

    it('scrolls to bottom when a side-effect confirmation is yielded', async () => {
      const confirmPromise = Promise.withResolvers<AiAssistanceModel.Tool.PermissionDecision>();
      sinon.stub(AiAssistanceModel.StylingAgent.StylingAgent.prototype, 'run').returns((async function*() {
        yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.TITLE, title: 'Updating element', callId: 'a'};
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.SIDE_EFFECT,
          description: null,
          confirm: confirmPromise.resolve,
          callId: 'a',
        };
        await confirmPromise.promise;
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
          text: 'Done',
          complete: true,
        };
      })());

      const chatView = sinon.createStubInstance(AiAssistancePanel.ChatView);
      const {panel, view} = await createAiAssistancePanel({chatView});

      void panel.handleAction('freestyler.elements-floating-button');
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      void nextInput.props.onTextSubmit('test');
      await waitForSideEffectDialog(view);
      sinon.assert.calledTwice(chatView.scrollToBottom);

      confirmPromise.resolve(AiAssistanceModel.Tool.PermissionDecision.REJECT);
      await waitForLoadingToFinish(view);
    });
  });

  describe('context changes', () => {
    let recordFunctionCallStub: sinon.SinonStub;
    let expectedUserRemoval: number;
    let expectedUserAdd: number;
    let expectedUserChange: number;
    let expectedAgentChange: number;
    let expectedContextDomNode: number;

    beforeEach(async () => {
      await enableAllFeatureAndSetting();
      updateHostConfig({
        devToolsAiV2Architecture: {
          enabled: true,
        },
      });
      recordFunctionCallStub = sinon.stub(
          Host.InspectorFrontendHost.InspectorFrontendHostInstance,
          'recordFunctionCall',
      );
      expectedUserRemoval = await getVeHash('ai-v2-context-user-removal');
      expectedUserAdd = await getVeHash('ai-v2-context-user-add');
      expectedUserChange = await getVeHash('ai-v2-context-user-change');
      expectedAgentChange = await getVeHash('ai-v2-context-agent-change');
      expectedContextDomNode = await getVeHash('ai-context-dom-node');
    });

    it('should map conversation contexts to correct type strings', () => {
      const domNode = sinon.createStubInstance(SDK.DOMModel.DOMNode, {nodeType: Node.ELEMENT_NODE});
      const domNodeContext = new AiAssistanceModel.DOMNodeContext.DOMNodeContext(domNode);
      const request = sinon.createStubInstance(SDK.NetworkRequest.NetworkRequest);
      const requestContext = new AiAssistanceModel.RequestContext.RequestContext(
          request,
          sinon.createStubInstance(NetworkTimeCalculator.NetworkTransferTimeCalculator),
      );
      const file = sinon.createStubInstance(Workspace.UISourceCode.UISourceCode);
      const fileContext = new AiAssistanceModel.FileContext.FileContext(file);
      const trace = sinon.createStubInstance(AiAssistanceModel.AIContext.AgentFocus);
      const traceContext = new AiAssistanceModel.PerformanceTraceContext.PerformanceTraceContext(trace);
      const lighthouseContext = new AiAssistanceModel.LighthouseContext.LighthouseContext(sinon.stub() as never);
      const storageContext = new AiAssistanceModel.StorageContext.StorageContext(sinon.stub() as never);

      assert.strictEqual(AiAssistancePanel.getContextTypeString(null), 'ai-context-none');
      assert.strictEqual(AiAssistancePanel.getContextTypeString(undefined), 'ai-context-none');
      assert.strictEqual(AiAssistancePanel.getContextTypeString(domNodeContext), 'ai-context-dom-node');
      assert.strictEqual(AiAssistancePanel.getContextTypeString(requestContext), 'ai-context-network-request');
      assert.strictEqual(AiAssistancePanel.getContextTypeString(fileContext), 'ai-context-file');
      assert.strictEqual(AiAssistancePanel.getContextTypeString(traceContext), 'ai-context-performance-trace');
      assert.strictEqual(AiAssistancePanel.getContextTypeString(lighthouseContext), 'ai-context-accessibility');
      assert.strictEqual(AiAssistancePanel.getContextTypeString(storageContext), 'ai-context-storage');
      assert.strictEqual(
          AiAssistancePanel.getContextTypeString({} as unknown as
                                                 AiAssistanceModel.AiAgent.ConversationContext<unknown>),
          'ai-context-unknown',
      );
    });

    it('should log ai-v2-context-user-removal and ai-v2-context-user-add when context is removed and restored',
       async () => {
         const node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {nodeType: Node.ELEMENT_NODE});
         UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

         const {panel, view} = await createAiAssistancePanel({
           aidaClient: mockAidaClient([[{explanation: 'test'}]]),
         });

         void panel.handleAction('freestyler.elements-floating-button');
         const nextInput = await view.nextInput;
         assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
         assert.isTrue(nextInput.props.isContextSelected);

         // Initial panel open must not log any context telemetry.
         sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedUserRemoval}));
         sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedUserAdd}));
         sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedUserChange}));
         sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedAgentChange}));

         // Remove context.
         assert.isFunction(nextInput.props.onContextRemoved);
         const [nextInputAfterRemove] = await Promise.all([
           view.nextInput,
           expectCalled(recordFunctionCallStub),
           nextInput.props.onContextRemoved?.(),
         ]);
         assert(nextInputAfterRemove.state === AiAssistancePanel.ViewState.CHAT_VIEW);
         assert.isFalse(nextInputAfterRemove.props.isContextSelected);
         sinon.assert.calledWith(recordFunctionCallStub, {name: expectedUserRemoval, context: expectedContextDomNode});

         recordFunctionCallStub.resetHistory();

         // Add context back.
         assert.isFunction(nextInputAfterRemove.props.onContextAdd);
         const [nextInputAfterAdd] = await Promise.all([
           view.nextInput,
           expectCalled(recordFunctionCallStub),
           nextInputAfterRemove.props.onContextAdd?.(),
         ]);
         assert(nextInputAfterAdd.state === AiAssistancePanel.ViewState.CHAT_VIEW);
         assert.isTrue(nextInputAfterAdd.props.isContextSelected);
         sinon.assert.calledWith(recordFunctionCallStub, {name: expectedUserAdd, context: expectedContextDomNode});
       });

    it('should not log context telemetry when selected DOM node changes before conversation starts', async () => {
      const node1 = sinon.createStubInstance(SDK.DOMModel.DOMNode, {nodeType: Node.ELEMENT_NODE});
      const node2 = sinon.createStubInstance(SDK.DOMModel.DOMNode, {nodeType: Node.ELEMENT_NODE});
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node1);

      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([[{explanation: 'test'}]]),
      });

      void panel.handleAction('freestyler.elements-floating-button');
      await view.nextInput;

      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node2);
      await view.nextInput;

      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedUserRemoval}));
      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedUserAdd}));
      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedUserChange}));
      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedAgentChange}));
    });

    it('should log ai-v2-context-user-change when selected DOM node changes during an active conversation',
       async () => {
         const node1 = createStubbedElementNodeInDocument('https://example.com');
         const node2 = createStubbedElementNodeInDocument('https://example.com');
         UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node1);

         const {panel, view} = await createAiAssistancePanel({
           aidaClient: mockAidaClient([
             [{explanation: 'test response'}, {explanation: 'test response'}],
           ]),
         });

         void panel.handleAction('freestyler.elements-floating-button');
         const nextInput = await view.nextInput;
         assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

         void nextInput.props.onTextSubmit('hello');
         await view.nextInput;
         recordFunctionCallStub.resetHistory();

         UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node2);
         await view.nextInput;

         sinon.assert.calledWith(recordFunctionCallStub, {
           name: expectedUserChange,
           context: expectedContextDomNode,
         });
       });

    it('should not log context telemetry when selected DOM node changes after context removal in active conversation',
       async () => {
         const node1 = createStubbedElementNodeInDocument('https://example.com');
         const node2 = createStubbedElementNodeInDocument('https://example.com');
         UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node1);

         const {panel, view} = await createAiAssistancePanel({
           aidaClient: mockAidaClient([
             [{explanation: 'test response'}, {explanation: 'test response'}],
           ]),
         });

         void panel.handleAction('freestyler.elements-floating-button');
         let nextInput = await view.nextInput;
         assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

         void nextInput.props.onTextSubmit('hello');
         nextInput = await view.nextInput;
         assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
         recordFunctionCallStub.resetHistory();

         // Remove context.
         nextInput.props.onContextRemoved?.();
         nextInput = await view.nextInput;
         assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
         recordFunctionCallStub.resetHistory();

         // Once context is removed, the conversation enters contextless mode.
         // Subsequent flavor selection changes in DevTools are ignored and
         // do not re-attach context or log telemetry. Explicit user action
         // via the '+' button is required to add context back.
         UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node2);
         await view.nextInput;

         sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedUserRemoval}));
         sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedUserAdd}));
         sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedUserChange}));
         sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedAgentChange}));
       });

    it('should not log context telemetry when starting a new chat', async () => {
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {nodeType: Node.ELEMENT_NODE});
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([[{explanation: 'test'}]]),
      });

      void panel.handleAction('freestyler.elements-floating-button');
      const chatInput = await view.nextInput;
      assert(chatInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      view.input.onNewChatClick();
      await view.nextInput;

      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedUserRemoval}));
      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedUserAdd}));
      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedUserChange}));
      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedAgentChange}));
    });

    it('should not log context telemetry when context selection is disabled', async () => {
      updateHostConfig({
        devToolsAiV2Architecture: {
          enabled: false,
        },
        devToolsAiAssistanceContextSelectionAgent: {
          enabled: false,
        },
      });
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {nodeType: Node.ELEMENT_NODE});
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([[{explanation: 'test'}]]),
      });

      void panel.handleAction('freestyler.elements-floating-button');
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      assert.isNull(nextInput.props.onContextRemoved);
      assert.isNull(nextInput.props.onContextAdd);

      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedUserRemoval}));
      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedUserAdd}));
      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedUserChange}));
      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedAgentChange}));
    });

    it('should log ai-v2-context-agent-change when agent changes context', async () => {
      stubPerformanceNow();
      updateHostConfig({
        devToolsAiV2Architecture: {enabled: false},
        devToolsAiAssistanceContextSelectionAgent: {enabled: true},
      });

      const aidaClient = mockAidaClient([
        [{
          explanation: '',
          functionCalls: [{
            name: 'inspectDom',
            args: {},
          }],
        }],
        [{
          explanation: 'Inspected element',
        }],
      ]);

      const {view} = await createAiAssistancePanel({aidaClient});
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      view.input.props.onContextRemoved?.();
      recordFunctionCallStub.resetHistory();
      const inspectModeStarted = expectCall(sinon.stub(
          UI.ActionRegistry.ActionRegistry.instance().getAction('elements.toggle-element-search'), 'execute'));

      void view.input.props.onTextSubmit('inspect element');

      const sideEffectDialog = await waitForSideEffectDialog(view);
      approveSideEffect(sideEffectDialog, AiAssistanceModel.Tool.PermissionDecision.ALLOW_ONCE);

      // Wait until handleInspectElement has registered its listeners and started inspect mode.
      await inspectModeStarted;

      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
        nodeType: Node.ELEMENT_NODE,
      });
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

      await waitForLoadingToFinish(view);

      sinon.assert.calledWith(recordFunctionCallStub, {
        name: expectedAgentChange,
        context: expectedContextDomNode,
      });
    });
  });

  describe('AI V2 telemetry', () => {
    let recordFunctionCallStub: sinon.SinonStub;
    let expectedQuerySubmitted: number;
    let expectedLearnSkill: number;
    let expectedAutoLearnSkill: number;
    let expectedToolCall: number;
    let expectedPermissionPromptShown: number;
    let expectedPermissionAllowedOnce: number;
    let expectedPermissionAllowedAlways: number;
    let expectedPermissionRejected: number;
    let expectedPermissionAutoAllowed: number;
    let expectedAllowedToolsCount: number;
    let expectedError: number;
    let expectedContextDomNode: number;
    let expectedContextNone: number;
    let expectedStylingSkill: number;
    let expectedGetStylesTool: number;
    let expectedGetCookieValuesTool: number;
    let expectedGetStorageValuesTool: number;
    let expectedExecuteJsTool: number;
    let expectedInspectDomTool: number;
    let expectedLearnSkillsTool: number;
    let expectedMaxStepsError: number;

    beforeEach(async () => {
      await enableAllFeatureAndSetting();
      updateHostConfig({
        devToolsAiV2Architecture: {
          enabled: true,
        },
        devToolsAiNaturalLanguageInterface: {
          enabled: true,
        },
      });
      recordFunctionCallStub = sinon.stub(
          Host.InspectorFrontendHost.InspectorFrontendHostInstance,
          'recordFunctionCall',
      );
      expectedQuerySubmitted = await getVeHash('ai-v2-query-submitted');
      expectedLearnSkill = await getVeHash('ai-v2-learn-skill');
      expectedAutoLearnSkill = await getVeHash('ai-v2-auto-learn-skill');
      expectedToolCall = await getVeHash('ai-v2-tool-call');
      expectedPermissionPromptShown = await getVeHash('ai-permission-prompt-shown');
      expectedPermissionAllowedOnce = await getVeHash('ai-permission-allowed-once');
      expectedPermissionAllowedAlways = await getVeHash('ai-permission-allowed-always');
      expectedPermissionRejected = await getVeHash('ai-permission-rejected');
      expectedPermissionAutoAllowed = await getVeHash('ai-permission-auto-allowed');
      expectedAllowedToolsCount = await getVeHash('ai-allowed-tools-count');
      expectedError = await getVeHash('ai-v2-error');
      expectedContextDomNode = await getVeHash('ai-context-dom-node');
      expectedContextNone = await getVeHash('ai-context-none');
      expectedStylingSkill = await getVeHash('styling');
      expectedGetStylesTool = await getVeHash('get-styles');
      expectedGetCookieValuesTool = await getVeHash('get-cookie-values');
      expectedGetStorageValuesTool = await getVeHash('get-storage-values');
      expectedExecuteJsTool = await getVeHash('execute-java-script');
      expectedInspectDomTool = await getVeHash('inspect-dom');
      expectedLearnSkillsTool = await getVeHash('learn-skills');
      expectedMaxStepsError = await getVeHash('max-steps');
    });

    it('logs ai-v2-query-submitted on every turn with the active context type', async () => {
      const node = createStubbedElementNodeInDocument('https://example.com');
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([
          [{explanation: 'turn 1 response'}],
          [{explanation: 'turn 2 response'}],
        ]),
      });

      void panel.handleAction('freestyler.elements-floating-button');
      const turn1Input = await view.nextInput;
      assert(turn1Input.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      void turn1Input.props.onTextSubmit('turn 1');
      const turn1Done = await waitForLoadingToFinish(view);

      sinon.assert.calledWith(recordFunctionCallStub, {
        name: expectedQuerySubmitted,
        context: expectedContextDomNode,
      });

      recordFunctionCallStub.resetHistory();
      assert(turn1Done.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      turn1Done.props.onContextRemoved?.();
      const afterRemove = await view.nextInput;
      assert(afterRemove.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      void afterRemove.props.onTextSubmit('turn 2');
      await waitForLoadingToFinish(view);

      sinon.assert.calledWith(recordFunctionCallStub, {
        name: expectedQuerySubmitted,
        context: expectedContextNone,
      });
    });

    it('logs ai-v2-learn-skill and ai-v2-tool-call for learned skills, data tools, and context tools', async () => {
      const node = createStubbedElementNodeInDocument('https://example.com');
      const newDomContext = new AiAssistanceModel.DOMNodeContext.DOMNodeContext(node);

      const runStub = sinon.stub(AiAssistanceModel.AiAgent2.AiAgent2.prototype, 'run');
      runStub.onFirstCall().returns((async function*() {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'learnSkills(\'styling\')'},
          output: 'Loaded styling skill.',
          canceled: false,
          toolName: 'learnSkills',
          loadedSkills: ['styling'],
        };
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'getStyles()'},
          output: 'color: red;',
          canceled: false,
          toolName: 'getStyles',
        };
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.CONTEXT_CHANGE,
          context: newDomContext,
          description: 'Inspected element',
          toolName: 'inspectDom',
        };
      })());
      runStub.onSecondCall().returns((async function*() {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
          text: 'Done',
          complete: true,
        };
      })());

      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      void nextInput.props.onTextSubmit('test tools');
      await waitForLoadingToFinish(view);

      sinon.assert.calledWith(recordFunctionCallStub, {
        name: expectedLearnSkill,
        context: expectedStylingSkill,
      });
      sinon.assert.calledWith(recordFunctionCallStub, {
        name: expectedToolCall,
        context: expectedGetStylesTool,
      });
      sinon.assert.calledWith(recordFunctionCallStub, {
        name: expectedToolCall,
        context: expectedInspectDomTool,
      });
      sinon.assert.neverCalledWith(
          recordFunctionCallStub,
          sinon.match({name: expectedToolCall, context: expectedLearnSkillsTool}),
      );
    });

    it('does not log ai-v2-tool-call for undeclared function calls', async () => {
      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([
          [{explanation: '', functionCalls: [{name: 'getPrivateOrder123', args: {}}]}],
          [{explanation: 'Done'}],
        ]),
      });

      void panel.handleAction('freestyler.elements-floating-button');
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      void nextInput.props.onTextSubmit('call unknown tool');
      await waitForLoadingToFinish(view);

      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedToolCall}));
    });

    it('logs ai-v2-error for non-abort errors and skips abort errors', async () => {
      const runStub = sinon.stub(AiAssistanceModel.AiAgent2.AiAgent2.prototype, 'run');
      runStub.onFirstCall().returns((async function*() {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ERROR,
          error: AiAssistanceModel.AiAgent.ErrorType.MAX_STEPS,
        };
      })());
      runStub.onSecondCall().returns((async function*() {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ERROR,
          error: AiAssistanceModel.AiAgent.ErrorType.ABORT,
        };
      })());

      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      const turn1Input = await view.nextInput;
      assert(turn1Input.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      void turn1Input.props.onTextSubmit('trigger max steps');
      const turn1Done = await waitForLoadingToFinish(view);

      sinon.assert.calledWith(recordFunctionCallStub, {
        name: expectedError,
        context: expectedMaxStepsError,
      });

      recordFunctionCallStub.resetHistory();
      assert(turn1Done.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void turn1Done.props.onTextSubmit('trigger abort');
      await waitForLoadingToFinish(view);

      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedError}));
    });

    it('logs ai-permission-prompt-shown with the tool name when a permission prompt is shown', async () => {
      const confirmPromise = Promise.withResolvers<AiAssistanceModel.Tool.PermissionDecision>();
      sinon.stub(AiAssistanceModel.AiAgent2.AiAgent2.prototype, 'run').returns((async function*() {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.SIDE_EFFECT,
          description: 'Allow reading cookie session?',
          confirm: confirmPromise.resolve,
          permissionPrompt: AiAssistanceModel.Tool.PermissionPrompt.ALLOW_ONCE,
          permissionTitle: 'Allow reading cookie values?',
          toolName: 'getCookieValues',
        };
        await confirmPromise.promise;
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
          text: 'Done',
          complete: true,
        };
      })());

      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      void nextInput.props.onTextSubmit('read cookies');
      const promptView = await view.nextInput;
      assert(promptView.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      sinon.assert.calledWith(recordFunctionCallStub, {
        name: expectedPermissionPromptShown,
        context: expectedGetCookieValuesTool,
      });

      confirmPromise.resolve(AiAssistanceModel.Tool.PermissionDecision.REJECT);
      await waitForLoadingToFinish(view);
    });

    it('logs per-tool permission decisions for allow-once, allow-always, and reject', async () => {
      stubPerformanceNow();
      const cookieConfirm = Promise.withResolvers<AiAssistanceModel.Tool.PermissionDecision>();
      const storageConfirm = Promise.withResolvers<AiAssistanceModel.Tool.PermissionDecision>();
      const jsConfirm = Promise.withResolvers<AiAssistanceModel.Tool.PermissionDecision>();

      sinon.stub(AiAssistanceModel.AiAgent2.AiAgent2.prototype, 'run').returns((async function*() {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.SIDE_EFFECT,
          callId: 'call-1',
          description: 'Allow reading cookie session?',
          confirm: cookieConfirm.resolve,
          permissionPrompt: AiAssistanceModel.Tool.PermissionPrompt.ALLOW_ONCE,
          toolName: 'getCookieValues',
        };
        await cookieConfirm.promise;
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.SIDE_EFFECT,
          callId: 'call-2',
          description: 'Allow reading storage?',
          confirm: storageConfirm.resolve,
          permissionPrompt: AiAssistanceModel.Tool.PermissionPrompt.ALLOW_ONCE_OR_ALWAYS,
          toolName: 'getStorageValues',
        };
        await storageConfirm.promise;
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.SIDE_EFFECT,
          callId: 'call-3',
          description: 'Allow running JS?',
          confirm: jsConfirm.resolve,
          permissionPrompt: AiAssistanceModel.Tool.PermissionPrompt.ALLOW_ONCE,
          toolName: 'executeJavaScript',
        };
        await jsConfirm.promise;
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
          text: 'Done',
          complete: true,
        };
      })());

      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      void nextInput.props.onTextSubmit('run tools');

      const cookieDialog = await waitForSideEffectDialog(view);
      // Ignored inside the 500 ms input-protection window; should not advance to the next prompt.
      cookieDialog.onAnswer(AiAssistanceModel.Tool.PermissionDecision.ALLOW_ONCE);

      approveSideEffect(cookieDialog, AiAssistanceModel.Tool.PermissionDecision.ALLOW_ONCE);

      const storageDialog = await waitForSideEffectDialog(view);
      approveSideEffect(storageDialog, AiAssistanceModel.Tool.PermissionDecision.ALLOW_ALWAYS);

      const jsDialog = await waitForSideEffectDialog(view);
      jsDialog.onAnswer(AiAssistanceModel.Tool.PermissionDecision.REJECT);
      await waitForLoadingToFinish(view);

      sinon.assert.calledOnceWithExactly(
          recordFunctionCallStub.withArgs(sinon.match({name: expectedPermissionAllowedOnce})), {
            name: expectedPermissionAllowedOnce,
            context: expectedGetCookieValuesTool,
          });
      sinon.assert.calledOnceWithExactly(
          recordFunctionCallStub.withArgs(sinon.match({name: expectedPermissionAllowedAlways})), {
            name: expectedPermissionAllowedAlways,
            context: expectedGetStorageValuesTool,
          });
      sinon.assert.calledOnceWithExactly(
          recordFunctionCallStub.withArgs(sinon.match({name: expectedPermissionRejected})), {
            name: expectedPermissionRejected,
            context: expectedExecuteJsTool,
          });
    });

    it('logs ai-permission-auto-allowed only for tool calls auto-approved via AlwaysAllowedTools', async () => {
      const node = createStubbedElementNodeInDocument('https://example.com');
      const newDomContext = new AiAssistanceModel.DOMNodeContext.DOMNodeContext(node);

      const runStub = sinon.stub(AiAssistanceModel.AiAgent2.AiAgent2.prototype, 'run');
      runStub.onFirstCall().returns((async function*() {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'getStyles()'},
          output: 'color: red;',
          canceled: false,
          toolName: 'getStyles',
          autoApproved: false,
        };
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'getCookieValues(["session"])'},
          output: '{}',
          canceled: false,
          toolName: 'getCookieValues',
          autoApproved: true,
        };
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.CONTEXT_CHANGE,
          context: newDomContext,
          description: 'Inspected element',
          toolName: 'inspectDom',
          autoApproved: true,
        };
      })());
      runStub.onSecondCall().returns((async function*() {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
          text: 'Done',
          complete: true,
        };
      })());

      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      void nextInput.props.onTextSubmit('auto-allowed tools');
      await waitForLoadingToFinish(view);

      sinon.assert.calledWith(recordFunctionCallStub, {
        name: expectedPermissionAutoAllowed,
        context: expectedGetCookieValuesTool,
      });
      sinon.assert.calledWith(recordFunctionCallStub, {
        name: expectedPermissionAutoAllowed,
        context: expectedInspectDomTool,
      });
      sinon.assert.neverCalledWith(
          recordFunctionCallStub,
          sinon.match({name: expectedPermissionAutoAllowed, context: expectedGetStylesTool}),
      );
    });

    it('does not log ai-permission-auto-allowed when devToolsAiNaturalLanguageInterface is disabled', async () => {
      updateHostConfig({
        devToolsAiV2Architecture: {enabled: true},
        devToolsAiNaturalLanguageInterface: {enabled: false},
      });
      const node = createStubbedElementNodeInDocument('https://example.com');
      const newDomContext = new AiAssistanceModel.DOMNodeContext.DOMNodeContext(node);

      const runStub = sinon.stub(AiAssistanceModel.AiAgent2.AiAgent2.prototype, 'run');
      runStub.onFirstCall().returns((async function*() {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'getCookieValues(["session"])'},
          output: '{}',
          canceled: false,
          toolName: 'getCookieValues',
          autoApproved: true,
        };
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.CONTEXT_CHANGE,
          context: newDomContext,
          description: 'Inspected element',
          toolName: 'inspectDom',
          autoApproved: true,
        };
      })());
      runStub.onSecondCall().returns((async function*() {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
          text: 'Done',
          complete: true,
        };
      })());

      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      void nextInput.props.onTextSubmit('auto-allowed tools');
      await waitForLoadingToFinish(view);

      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedPermissionAutoAllowed}));
      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedAllowedToolsCount}));
    });

    it('logs ai-allowed-tools-count every time the panel is shown', async () => {
      const setting = Common.Settings.Settings.instance().resolve(
          AiAssistanceModel.AlwaysAllowedTools.alwaysAllowedToolsSettingDescriptor);
      setting.set([AiAssistanceModel.Tool.ToolName.GET_STORAGE_VALUES]);

      const {panel} = await createAiAssistancePanel();
      await expectCalled(recordFunctionCallStub);
      sinon.assert.calledOnceWithExactly(
          recordFunctionCallStub.withArgs(sinon.match({name: expectedAllowedToolsCount})),
          {
            name: expectedAllowedToolsCount,
            context: 1,
          },
      );

      setting.set([
        AiAssistanceModel.Tool.ToolName.GET_STORAGE_VALUES,
        AiAssistanceModel.Tool.ToolName.GET_COOKIE_VALUES,
      ]);
      panel.willHide();
      panel.wasShown();
      await expectCalled(recordFunctionCallStub, {callCount: 2});
      assert.deepEqual(
          recordFunctionCallStub.withArgs(sinon.match({name: expectedAllowedToolsCount})).args,
          [
            [{name: expectedAllowedToolsCount, context: 1}],
            [{name: expectedAllowedToolsCount, context: 2}],
          ],
      );
    });

    it('does not log tool, skill, permission, or error telemetry when replaying a read-only historic conversation',
       async () => {
         AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance();
         await AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance().upsertHistoryEntry({
           id: 'historic-1',
           type: AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING,
           history: [
             {
               type: AiAssistanceModel.AiAgent.ResponseType.USER_QUERY,
               query: 'Past question?',
             },
             {
               type: AiAssistanceModel.AiAgent.ResponseType.SIDE_EFFECT,
               description: 'Allow reading cookie session?',
               toolName: 'getCookieValues',
             },
             {
               type: AiAssistanceModel.AiAgent.ResponseType.CONTEXT,
               details: [{title: 'DOM', text: 'details'}],
               autoLearnedSkills: ['styling'],
             },
             {
               type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
               canceled: false,
               toolName: 'learnSkills',
               loadedSkills: ['styling'],
             },
             {
               type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
               action: {kind: 'call', code: 'getStyles()'},
               output: 'color: blue;',
               canceled: false,
               toolName: 'getStyles',
               autoApproved: true,
             },
             {
               type: AiAssistanceModel.AiAgent.ResponseType.ERROR,
               error: AiAssistanceModel.AiAgent.ErrorType.MAX_STEPS,
             },
           ],
         });

         const {panel, view} = await createAiAssistancePanel();
         void panel.handleAction('freestyler.elements-floating-button');
         const nextInput = await view.nextInput;
         assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
         recordFunctionCallStub.resetHistory();

         const {contextMenu, id} = openHistoryContextMenu(nextInput, 'Past question?');
         assert.isDefined(id);
         contextMenu.invokeHandler(id);
         const historicView = await view.nextInput;
         assert(historicView.state === AiAssistancePanel.ViewState.CHAT_VIEW);
         assert.isTrue(historicView.props.isReadOnly);

         sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedToolCall}));
         sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedPermissionPromptShown}));
         sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedPermissionAutoAllowed}));
         sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedAutoLearnSkill}));
         sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedLearnSkill}));
         sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedError}));
       });

    it('does not log ai-v2 query, tool, or error telemetry when devToolsAiV2Architecture is disabled', async () => {
      updateHostConfig({
        devToolsAiV2Architecture: {enabled: false},
        devToolsAiAssistanceContextSelectionAgent: {enabled: true},
      });
      sinon.stub(AiAssistanceModel.ContextSelectionAgent.ContextSelectionAgent.prototype, 'run')
          .returns((async function*() {
            yield {
              type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
              action: {kind: 'call', code: 'listSourceFiles()'},
              output: 'files',
              canceled: false,
              toolName: 'listSourceFiles',
            };
            yield {
              type: AiAssistanceModel.AiAgent.ResponseType.ERROR,
              error: AiAssistanceModel.AiAgent.ErrorType.MAX_STEPS,
            };
          })());

      const {view} = await createAiAssistancePanel();
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      view.input.props.onContextRemoved?.();
      recordFunctionCallStub.resetHistory();

      void view.input.props.onTextSubmit('test v1 context selection');
      await waitForLoadingToFinish(view);

      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedQuerySubmitted}));
      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedToolCall}));
      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedLearnSkill}));
      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedError}));
    });

    it('auto-learned skill logs VE event without adding a walkthrough step', async () => {
      const aidaClient = mockAidaClient([
        [{
          explanation: 'Answer',
        }],
      ]);
      const node = createStubbedElementNodeInDocument('https://example.com');
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
      sinon.stub(AiAssistanceModel.DOMNodeContext.DOMNodeContext.prototype, 'getPromptDetails').resolves('DOM prompt');
      sinon.stub(AiAssistanceModel.DOMNodeContext.DOMNodeContext.prototype, 'getUserFacingDetails').resolves([
        {title: 'DOM', text: 'details'},
      ]);
      const {view, panel} = await createAiAssistancePanel({aidaClient});

      void panel.handleAction('freestyler.elements-floating-button');
      const turnInput = await view.nextInput;
      assert(turnInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      recordFunctionCallStub.resetHistory();

      void turnInput.props.onTextSubmit('question');
      const doneInput = await waitForLoadingToFinish(view);
      assert(doneInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      assert.deepEqual(
          recordFunctionCallStub.withArgs(sinon.match({name: expectedAutoLearnSkill})).args,
          [
            [{name: expectedAutoLearnSkill, context: expectedStylingSkill}],
          ],
      );
      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedLearnSkill}));
      sinon.assert.neverCalledWith(recordFunctionCallStub, sinon.match({name: expectedToolCall}));

      // Auto-loaded skills must not produce a separate walkthrough step.
      const lastMessage = doneInput.props.messages.at(-1);
      assert.isDefined(lastMessage);
      assert(lastMessage.entity === AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL);
      assert.lengthOf(lastMessage.parts, 2);
      const [contextPart, answerPart] = lastMessage.parts;

      assertIsStep(contextPart);
      assert.strictEqual(contextPart.step.title, 'Analyzing data');
      assert.isDefined(contextPart.step.contextDetails);

      assertIsAnswer(answerPart);
      assert.strictEqual(answerPart.text, 'Answer');
    });
  });

  describe('opt-in change dialog', () => {
    it('should restore the prompt when onManageSettings is clicked', async () => {
      await enableAllFeatureAndSetting();
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
        nodeType: Node.ELEMENT_NODE,
      });
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

      Common.Settings.Settings.instance()
          .resolve(AiAssistanceModel.AiUtils.aiAssistanceV2OptInChangeDialogSeenSettingDescriptor)
          .set(false);
      const showViewStub = sinon.stub(
          UI.ViewManager.ViewManager.instance(),
          'showView',
      );
      const {view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([[{explanation: 'test'}]]),
      });
      const showStub = sinon.stub(
          AiAssistancePanel.OptInChangeDialog.OptInChangeDialog,
          'show',
      );

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      const prompt = 'test prompt';
      const submitPromise = view.input.props.onTextSubmit(prompt);

      sinon.assert.calledOnce(showStub);
      const {onManageSettings} = showStub.firstCall.args[0];

      // Simulate clicking "Manage in settings"
      onManageSettings();
      sinon.assert.calledWith(showViewStub, 'chrome-ai');
      assert.isFalse(await submitPromise);
    });

    it('should show OptInChangeDialog when the setting is false', async () => {
      await enableAllFeatureAndSetting();
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
        nodeType: Node.ELEMENT_NODE,
      });
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

      Common.Settings.Settings.instance()
          .resolve(AiAssistanceModel.AiUtils.aiAssistanceV2OptInChangeDialogSeenSettingDescriptor)
          .set(false);
      const {view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([[{explanation: 'test'}]]),
      });
      const showStub = sinon.stub(
          AiAssistancePanel.OptInChangeDialog.OptInChangeDialog,
          'show',
      );

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void view.input.props.onTextSubmit('test');

      sinon.assert.calledOnce(showStub);
    });

    it('should NOT show OptInChangeDialog when the setting is true', async () => {
      await enableAllFeatureAndSetting();
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
        nodeType: Node.ELEMENT_NODE,
      });
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

      Common.Settings.Settings.instance()
          .resolve(AiAssistanceModel.AiUtils.aiAssistanceV2OptInChangeDialogSeenSettingDescriptor)
          .set(true);
      const {view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([[{explanation: 'test'}]]),
      });
      const showStub = sinon.stub(
          AiAssistancePanel.OptInChangeDialog.OptInChangeDialog,
          'show',
      );

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void view.input.props.onTextSubmit('test');

      sinon.assert.notCalled(showStub);
    });
  });

  describe('inline first-prompt consent', () => {
    let recordEnumeratedHistogramSpy: sinon.SinonSpy<
        Parameters<typeof Host.InspectorFrontendHost.InspectorFrontendHostInstance.recordEnumeratedHistogram>>;

    function aiAssistanceEnabledSetting(): Common.Settings.Setting<boolean> {
      return Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false);
    }

    function v2OptInSeenSetting(): Common.Settings.Setting<boolean> {
      return Common.Settings.Settings.instance().resolve(
          AiAssistanceModel.AiUtils.aiAssistanceV2OptInChangeDialogSeenSettingDescriptor);
    }

    function setupEligibleUnoptedInPanel(overrides?: Root.Runtime.HostConfig): void {
      viewManagerIsViewVisibleStub.callsFake(viewName => viewName === 'elements');
      aiAssistanceEnabledSetting().set(false);
      updateHostConfig({
        devToolsFreestyler: {
          enabled: true,
        },
        devToolsAiAssistanceFirstPromptConsent: {
          enabled: true,
        },
        ...overrides,
        aidaAvailability: {
          enabled: true,
          ...overrides?.aidaAvailability,
        },
      });
    }

    function getAiAssistanceOptInHistogramCalls():
        Array<Parameters<typeof Host.InspectorFrontendHost.InspectorFrontendHostInstance.recordEnumeratedHistogram>> {
      return recordEnumeratedHistogramSpy.getCalls()
          .filter(call => call.args[0] === Host.InspectorFrontendHostAPI.EnumeratedHistogram.AiAssistanceOptIn)
          .map(call => call.args);
    }

    function assertNotOptedIn(aidaClient: Host.AidaClient.AidaClient): void {
      assert.isFalse(aiAssistanceEnabledSetting().get());
      assert.isFalse(v2OptInSeenSetting().get());
      sinon.assert.notCalled(aidaClient.doConversation as sinon.SinonStub);
      assert.deepEqual(getAiAssistanceOptInHistogramCalls(), []);
    }

    function assertOptedInAndSubmitted(
        finalInput: AiAssistancePanel.ViewInput,
        aidaClient: Host.AidaClient.AidaClient,
        expectedPrompt: string,
        ): void {
      assert.isTrue(aiAssistanceEnabledSetting().get());
      assert.isTrue(v2OptInSeenSetting().get());
      assert.deepEqual(getAiAssistanceOptInHistogramCalls(), [
        [
          Host.InspectorFrontendHostAPI.EnumeratedHistogram.AiAssistanceOptIn,
          Host.UserMetrics.AiAssistanceOptIn.FIRST_PROMPT_DIALOG,
          Host.UserMetrics.AiAssistanceOptIn.MAX_VALUE,
        ],
      ]);
      sinon.assert.calledOnce(aidaClient.doConversation as sinon.SinonStub);
      assert(finalInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      const firstMessage = finalInput.props.messages[0];
      assert.exists(firstMessage);
      assert(firstMessage.entity === AiAssistancePanel.ChatMessage.ChatMessageEntity.USER);
      assert.strictEqual(firstMessage.text, expectedPrompt);
    }

    async function waitForSubmittedPrompt(
        panel: AiAssistancePanel.AiAssistancePanel,
        view: ViewFunctionStub<typeof AiAssistancePanel.AiAssistancePanel>,
        ): Promise<AiAssistancePanel.ViewInput> {
      await panel.updateComplete;
      let currentInput = view.input;
      while (currentInput.state !== AiAssistancePanel.ViewState.CHAT_VIEW || currentInput.props.messages.length === 0 ||
             currentInput.props.isLoading) {
        currentInput = await view.nextInput;
      }
      return currentInput;
    }

    beforeEach(() => {
      recordEnumeratedHistogramSpy =
          sinon.spy(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'recordEnumeratedHistogram');
    });

    it('renders disabled view when the first-prompt consent flag is disabled', async () => {
      setupEligibleUnoptedInPanel({
        devToolsAiAssistanceFirstPromptConsent: {
          enabled: false,
        },
      });
      const {view} = await createAiAssistancePanel();
      assert(view.input.state === AiAssistancePanel.ViewState.DISABLED_VIEW);
    });

    it('renders chat view without chat actions or AIDA calls when eligible and un-opted-in', async () => {
      setupEligibleUnoptedInPanel();
      const {view, aidaClient} = await createAiAssistancePanel();
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isFalse(view.input.showChatActions);
      sinon.assert.notCalled(aidaClient.doConversation as sinon.SinonStub);
    });

    it('renders disabled view instead of explore view when un-opted-in and no conversation exists', async () => {
      setupEligibleUnoptedInPanel({
        devToolsAiV2Architecture: {enabled: false},
        devToolsAiAssistanceContextSelectionAgent: {enabled: false},
      });
      viewManagerIsViewVisibleStub.returns(false);
      const {view} = await createAiAssistancePanel();
      assert(view.input.state === AiAssistancePanel.ViewState.DISABLED_VIEW);
    });

    const disabledGateCases: Array<{
      label: string,
      hostConfig?: Root.Runtime.HostConfig,
      aidaAvailability?: Host.AidaClient.AidaAccessPreconditions,
    }> =
        [
          {
            label: 'when a runtime precondition fails (incognito)',
            hostConfig: {isOffTheRecord: true},
          },
          {
            label: 'when the setting is disabled by policy',
            hostConfig: {aidaAvailability: {blockedByEnterprisePolicy: true}},
          },
          {
            label: 'when the setting is unavailable',
            hostConfig: {aidaAvailability: {enabled: false}},
          },
        ];

    for (const gateCase of disabledGateCases) {
      it(`renders disabled view ${gateCase.label}`, async () => {
        setupEligibleUnoptedInPanel(gateCase.hostConfig);
        const {view} = await createAiAssistancePanel({
          aidaAvailability: gateCase.aidaAvailability,
        });
        assert(view.input.state === AiAssistancePanel.ViewState.DISABLED_VIEW);
      });
    }

    it('opens FreDialog with expected options, links, and settings callback on prompt submit', async () => {
      setupEligibleUnoptedInPanel();
      const showViewStub = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
      const dialogDeferred = Promise.withResolvers<boolean>();
      const showFreDialogStub = sinon.stub(Dialogs.FreDialog.FreDialog, 'show').returns(dialogDeferred.promise);
      const {view, aidaClient} = await createAiAssistancePanel();

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      const submitPromise = view.input.props.onTextSubmit('Explain this element');

      sinon.assert.calledOnce(showFreDialogStub);
      sinon.assert.notCalled(aidaClient.doConversation as sinon.SinonStub);

      const options = showFreDialogStub.firstCall.args[0];
      assert.deepEqual<unknown>(
          {
            jslogContext: options.jslogContext,
            ariaLabel: options.ariaLabel,
            header: options.header,
            learnMoreButtonText: options.learnMoreButtonText,
            closeOnLearnMore: options.closeOnLearnMore,
          },
          {
            jslogContext: 'ai-assistance-first-prompt-consent',
            ariaLabel: 'Turn on AI assistance',
            header: {
              iconName: AiAssistanceModel.AiUtils.getIconName(),
              text: 'Turn on AI assistance',
            },
            learnMoreButtonText: 'Manage in settings',
            closeOnLearnMore: true,
          },
      );
      assert.deepEqual(
          options.reminderItems.map(item => item.iconName),
          ['psychiatry', 'google', 'corporate-fare', 'policy', 'gear'],
      );
      assert.deepEqual<unknown>(
          [0, 1, 2, 4].map(index => options.reminderItems[index].content),
          [
            'These features use generative AI and may provide inaccurate or offensive information that doesn’t represent Google’s views',
            'To generate explanations, chat messages, data accessible for this site via DevTools panels and Web APIs, and items you select such as network requests, files, and performance traces are sent to Google and may be seen by human reviewers to improve this feature. This is an experimental AI feature and won’t always get it right.',
            'Depending on your region, Google may refrain from data collection',
            'You can turn off AI assistance at any time in DevTools settings',
          ],
      );
      const linkContainer = document.createElement('div');
      Lit.render(options.reminderItems[3].content, linkContainer);
      assert.deepEqual(
          Array.from(linkContainer.querySelectorAll('devtools-link')).map(link => ({
                                                                            href: link.getAttribute('href'),
                                                                            jslogcontext:
                                                                                link.getAttribute('jslogcontext'),
                                                                            textContent: link.textContent,
                                                                          })),
          [
            {
              href: 'https://policies.google.com/terms',
              jslogcontext: 'terms-of-service',
              textContent: 'Google Terms of Service',
            },
            {
              href: 'https://policies.google.com/privacy',
              jslogcontext: 'privacy-notice',
              textContent: 'Google Privacy Policy',
            },
          ],
      );

      options.onLearnMoreClick();
      sinon.assert.calledOnceWithExactly(showViewStub, 'chrome-ai');

      dialogDeferred.resolve(false);
      await submitPromise;
    });

    it('uses enterprise no-logging disclaimers in FreDialog when logging is disallowed', async () => {
      setupEligibleUnoptedInPanel({
        aidaAvailability: {
          enterprisePolicyValue: Root.Runtime.GenAiEnterprisePolicyValue.ALLOW_WITHOUT_LOGGING,
        },
      });
      const showFreDialogStub = sinon.stub(Dialogs.FreDialog.FreDialog, 'show').resolves(false);
      const {view} = await createAiAssistancePanel();

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      await view.input.props.onTextSubmit('Explain this element');

      const options = showFreDialogStub.firstCall.args[0];
      assert.deepEqual<unknown>(
          [options.reminderItems[1].content, options.reminderItems[2].content],
          [
            'To generate explanations, chat messages, data accessible for this site via DevTools panels and Web APIs, and items you select such as network requests, files, and performance traces are sent to Google. The content you submit and that is generated by this feature won’t be used to improve Google’s AI models. This is an experimental AI feature and won’t always get it right.',
            'Depending on your Google account management and/or region, Google may refrain from data collection',
          ],
      );
    });

    it('returns false and keeps setting false when FreDialog is rejected on prompt submit', async () => {
      setupEligibleUnoptedInPanel();
      sinon.stub(Dialogs.FreDialog.FreDialog, 'show').resolves(false);
      const {panel, view, aidaClient} = await createAiAssistancePanel();

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      const prompt = 'Explain this element';
      view.input.props.onTextChange(prompt);
      const submitted = await view.input.props.onTextSubmit(prompt);
      panel.requestUpdate();
      await panel.updateComplete;

      assert.isFalse(submitted);
      assertNotOptedIn(aidaClient);
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.strictEqual(view.input.props.textInputValue, prompt);
    });

    it('enables settings, records UMA, and submits prompt when FreDialog is accepted', async () => {
      setupEligibleUnoptedInPanel();
      sinon.stub(Dialogs.FreDialog.FreDialog, 'show').resolves(true);
      const optInChangeShowStub = sinon.stub(AiAssistancePanel.OptInChangeDialog.OptInChangeDialog, 'show');
      const aidaClient = mockAidaClient([[{explanation: 'Element explanation'}]]);
      const {panel, view} = await createAiAssistancePanel({aidaClient});

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      const submitted = await view.input.props.onTextSubmit('Explain this element');
      assert.isTrue(submitted);
      const finalInput = await waitForSubmittedPrompt(panel, view);

      sinon.assert.notCalled(optInChangeShowStub);
      assertOptedInAndSubmitted(finalInput, aidaClient, 'Explain this element');
    });

    it('ignores re-entrant prompt submission while consent dialog is open', async () => {
      setupEligibleUnoptedInPanel();
      const dialogDeferred = Promise.withResolvers<boolean>();
      const showFreDialogStub = sinon.stub(Dialogs.FreDialog.FreDialog, 'show').returns(dialogDeferred.promise);
      const aidaClient = mockAidaClient([[{explanation: 'First explanation'}]]);
      const {panel, view} = await createAiAssistancePanel({aidaClient});

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      const firstSubmit = view.input.props.onTextSubmit('First prompt');
      const secondSubmit = view.input.props.onTextSubmit('Second prompt');

      assert.isFalse(await secondSubmit);
      sinon.assert.calledOnce(showFreDialogStub);

      dialogDeferred.resolve(true);
      assert.isTrue(await firstSubmit);
      const finalInput = await waitForSubmittedPrompt(panel, view);

      assertOptedInAndSubmitted(finalInput, aidaClient, 'First prompt');
    });

    it('ignores re-entrant handleAction without replacing conversation while consent dialog is open', async () => {
      setupEligibleUnoptedInPanel();
      const dialogDeferred = Promise.withResolvers<boolean>();
      const showFreDialogStub = sinon.stub(Dialogs.FreDialog.FreDialog, 'show').returns(dialogDeferred.promise);
      const aidaClient = mockAidaClient([[{explanation: 'Styling explanation'}]]);
      const {panel, view} = await createAiAssistancePanel({aidaClient});

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.strictEqual(view.input.props.conversationType,
                         AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING);
      const firstSubmit = view.input.props.onTextSubmit('Explain this element');

      await panel.handleAction('drjones.network-panel-context', {prompt: 'Explain this request'});
      sinon.assert.calledOnce(showFreDialogStub);

      dialogDeferred.resolve(true);
      await firstSubmit;
      const finalInput = await waitForSubmittedPrompt(panel, view);

      assertOptedInAndSubmitted(finalInput, aidaClient, 'Explain this element');
      assert(finalInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.strictEqual(finalInput.props.conversationType,
                         AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING);
    });

    it('aborts opt-in and returns false if eligibility is lost while consent dialog is open', async () => {
      setupEligibleUnoptedInPanel();
      const dialogDeferred = Promise.withResolvers<boolean>();
      sinon.stub(Dialogs.FreDialog.FreDialog, 'show').returns(dialogDeferred.promise);
      const {view, aidaClient} = await createAiAssistancePanel();

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      const prompt = 'Explain this element';
      const submitPromise = view.input.props.onTextSubmit(prompt);

      Host.AidaClient.HostConfigTracker.instance().dispatchEventToListeners(
          Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED,
          Host.AidaClient.AidaAccessPreconditions.NO_INTERNET,
      );
      dialogDeferred.resolve(true);
      assert.isFalse(await submitPromise);

      assertNotOptedIn(aidaClient);
    });

    it('preserves existing draft and skips query when handleAction predefined prompt is dismissed', async () => {
      setupEligibleUnoptedInPanel();
      sinon.stub(Dialogs.FreDialog.FreDialog, 'show').resolves(false);
      const {panel, view, aidaClient} = await createAiAssistancePanel();

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      view.input.props.onTextChange('existing draft');

      await panel.handleAction('freestyler.element-panel-context', {prompt: 'Tell me more'});
      await panel.updateComplete;

      assertNotOptedIn(aidaClient);
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.strictEqual(view.input.props.textInputValue, 'existing draft');
    });

    it('opts in, records UMA, and sends predefined prompt when handleAction consent is accepted', async () => {
      setupEligibleUnoptedInPanel();
      sinon.stub(Dialogs.FreDialog.FreDialog, 'show').resolves(true);
      const aidaClient = mockAidaClient([[{explanation: 'Element details'}]]);
      const {panel, view} = await createAiAssistancePanel({aidaClient});

      await panel.handleAction('freestyler.element-panel-context', {prompt: 'Tell me more'});
      const finalInput = await waitForSubmittedPrompt(panel, view);

      assertOptedInAndSubmitted(finalInput, aidaClient, 'Tell me more');
    });

    it('does not show consent dialog or send predefined prompt in incognito mode', async () => {
      setupEligibleUnoptedInPanel({isOffTheRecord: true});
      const showFreDialogStub = sinon.stub(Dialogs.FreDialog.FreDialog, 'show');
      const {panel, aidaClient} = await createAiAssistancePanel();

      await panel.handleAction('freestyler.element-panel-context', {prompt: 'Tell me more'});

      sinon.assert.notCalled(showFreDialogStub);
      assertNotOptedIn(aidaClient);
    });

    it('does not send predefined prompt in incognito mode when already opted in', async () => {
      setupEligibleUnoptedInPanel({isOffTheRecord: true});
      aiAssistanceEnabledSetting().set(true);
      const showFreDialogStub = sinon.stub(Dialogs.FreDialog.FreDialog, 'show');
      const {panel, aidaClient} = await createAiAssistancePanel();

      await panel.handleAction('freestyler.element-panel-context', {prompt: 'Tell me more'});

      sinon.assert.notCalled(showFreDialogStub);
      sinon.assert.notCalled(aidaClient.doConversation as sinon.SinonStub);
    });

    async function createActiveOptedInConversation(): Promise<{
      panel: AiAssistancePanel.AiAssistancePanel,
      view: ViewFunctionStub<typeof AiAssistancePanel.AiAssistancePanel>,
      aidaClient: Host.AidaClient.AidaClient,
      activeInput: Extract<AiAssistancePanel.ViewInput, {state: AiAssistancePanel.ViewState.CHAT_VIEW}>,
    }> {
      setupEligibleUnoptedInPanel();
      aiAssistanceEnabledSetting().set(true);
      v2OptInSeenSetting().set(true);
      const aidaClient = mockAidaClient([[{explanation: 'Element details'}]]);
      const {panel, view} = await createAiAssistancePanel({aidaClient});

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void view.input.props.onTextSubmit('Explain this element');
      const activeInput = await waitForSubmittedPrompt(panel, view);
      assert(activeInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      return {panel, view, aidaClient, activeInput};
    }

    for (const {label, hidePanel} of [{label: 'while panel is visible', hidePanel: false},
                                      {label: 'while panel is hidden', hidePanel: true},
    ]) {
      it(`resets conversation and walkthrough when opting out ${label}`, async () => {
        const {panel, view, activeInput} = await createActiveOptedInConversation();
        const modelMessage = activeInput.props.messages[1];
        assert.exists(modelMessage);
        assert(modelMessage.entity === AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL);
        activeInput.props.walkthrough.onOpen(modelMessage);
        await panel.updateComplete;

        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isTrue(view.input.showActiveConversationActions);
        assert.isTrue(view.input.props.walkthrough.isExpanded);

        if (hidePanel) {
          panel.willHide();
          aiAssistanceEnabledSetting().set(false);
          panel.wasShown();
        } else {
          aiAssistanceEnabledSetting().set(false);
        }
        await panel.updateComplete;

        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isEmpty(view.input.props.messages);
        assert.isFalse(view.input.showChatActions);
        assert.isFalse(view.input.showActiveConversationActions);
        assert.isFalse(view.input.props.walkthrough.isExpanded);
        assert.isNull(view.input.props.walkthrough.activeSidebarMessage);
      });

      it(`aborts an in-flight query and resets conversation when opting out ${label}`, async () => {
        setupEligibleUnoptedInPanel();
        aiAssistanceEnabledSetting().set(true);
        v2OptInSeenSetting().set(true);
        const requestStarted = Promise.withResolvers<AbortSignal|undefined>();
        const requestAborted = Promise.withResolvers<void>();
        const aidaClient = sinon.createStubInstance(Host.AidaClient.AidaClient);
        aidaClient.doConversation.callsFake(async function*(
            _request: Host.AidaClient.DoConversationRequest,
            options?: {signal?: AbortSignal},
        ) {
          try {
            requestStarted.resolve(options?.signal);
            await new Promise<void>(resolve => {
              if (options?.signal?.aborted) {
                resolve();
                return;
              }
              options?.signal?.addEventListener('abort', () => resolve(), {once: true});
            });
            if (options?.signal?.aborted) {
              throw new Host.AidaClient.AidaAbortError();
            }
            yield {
              explanation: '',
              metadata: {},
              completed: true,
            };
          } finally {
            requestAborted.resolve();
          }
        });
        const {panel, view} = await createAiAssistancePanel({aidaClient});

        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        void view.input.props.onTextSubmit('Explain this element');
        const signal = await requestStarted.promise;
        assert.exists(signal);
        assert.isFalse(signal.aborted);

        if (hidePanel) {
          panel.willHide();
        }
        aiAssistanceEnabledSetting().set(false);

        assert.isTrue(signal.aborted);
        await requestAborted.promise;
        if (hidePanel) {
          panel.wasShown();
        }
        await panel.updateComplete;

        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isFalse(view.input.isLoading);
        assert.isEmpty(view.input.props.messages);
      });

      it(`aborts a queued first-turn query before calling AIDA when opting out ${label}`, async () => {
        setupEligibleUnoptedInPanel();
        aiAssistanceEnabledSetting().set(true);
        v2OptInSeenSetting().set(true);
        const aidaClient = mockAidaClient([[{explanation: 'Element details'}]]);
        const {panel, view} = await createAiAssistancePanel({aidaClient});

        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        void view.input.props.onTextSubmit('Explain this element');

        if (hidePanel) {
          panel.willHide();
        }
        aiAssistanceEnabledSetting().set(false);
        await panel.updateComplete;
        if (hidePanel) {
          panel.wasShown();
          await panel.updateComplete;
        }

        sinon.assert.notCalled(aidaClient.doConversation);
        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isFalse(view.input.isLoading);
        assert.isEmpty(view.input.props.messages);
      });
    }

    it('skips feedback AIDA requests when opted out', async () => {
      const {panel, aidaClient, activeInput} = await createActiveOptedInConversation();
      const {onFeedbackSubmit} = activeInput.props;

      aiAssistanceEnabledSetting().set(false);
      await panel.updateComplete;

      onFeedbackSubmit(123, Host.AidaClient.Rating.POSITIVE);
      sinon.assert.notCalled(aidaClient.registerClientEvent as sinon.SinonStub);
    });

    it('rejects conversation summary without calling AIDA when opted out', async () => {
      const {panel, aidaClient, activeInput} = await createActiveOptedInConversation();
      const {generateConversationSummary} = activeInput.props;

      aiAssistanceEnabledSetting().set(false);
      await panel.updateComplete;

      let summaryError: unknown;
      try {
        await generateConversationSummary('# Conversation');
      } catch (err) {
        summaryError = err;
      }
      assert.instanceOf(summaryError, Error);
      assert.strictEqual(summaryError.message, 'AI assistance is disabled');
      sinon.assert.calledOnce(aidaClient.doConversation as sinon.SinonStub);
    });
    it('hides active conversation toolbar actions when account becomes unavailable', async () => {
      const {panel, view} = await createActiveOptedInConversation();

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isTrue(view.input.showActiveConversationActions);

      Host.AidaClient.HostConfigTracker.instance().dispatchEventToListeners(
          Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED,
          Host.AidaClient.AidaAccessPreconditions.NO_ACCOUNT_EMAIL,
      );
      await panel.updateComplete;

      assert.isFalse(view.input.showChatActions);
      assert.isFalse(view.input.showActiveConversationActions);
    });

    it('returns false when submitting prompt with image attachment and FreDialog is rejected', async () => {
      setupEligibleUnoptedInPanel({
        devToolsFreestyler: {
          enabled: true,
          multimodal: true,
        },
      });
      sinon.stub(Dialogs.FreDialog.FreDialog, 'show').resolves(false);
      const {view, aidaClient} = await createAiAssistancePanel();

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      const imageInput: Host.AidaClient.Part = {
        inlineData: {
          data: 'dGVzdA==',
          mimeType: 'image/jpeg',
        },
      };
      const submitted = await view.input.props.onTextSubmit(
          'Explain this screenshot',
          imageInput,
          AiAssistanceModel.AiAgent.MultimodalInputType.SCREENSHOT,
      );

      assert.isFalse(submitted);
      assertNotOptedIn(aidaClient);
    });

    it('attaches validationUrl on live error responses', async () => {
      setupEligibleUnoptedInPanel();
      aiAssistanceEnabledSetting().set(true);
      v2OptInSeenSetting().set(true);
      const validationUrl = urlString`https://accounts.google.com/v`;

      const {panel, view} = await createAiAssistancePanel(
          {aidaClient: mockAidaClient([[{validationRequiredError: true, validationUrl}]])});
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void view.input.props.onTextSubmit('Explain this element');
      const liveInput = await waitForSubmittedPrompt(panel, view);
      assert(liveInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      const liveMessage = liveInput.props.messages[1];
      assert.exists(liveMessage);
      assert(liveMessage.entity === AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL);
      assert.strictEqual(liveMessage.validationUrl, validationUrl);
    });

    it('omits validationUrl in read-only history', async () => {
      setupEligibleUnoptedInPanel();
      aiAssistanceEnabledSetting().set(true);
      v2OptInSeenSetting().set(true);
      await AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance().upsertHistoryEntry({
        id: 'archived-validation-1',
        type: AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING,
        history: [
          {type: AiAssistanceModel.AiAgent.ResponseType.USER_QUERY, query: 'Past validation question?'},
          {
            type: AiAssistanceModel.AiAgent.ResponseType.ERROR,
            error: AiAssistanceModel.AiAgent.ErrorType.VALIDATION_REQUIRED,
            validationUrl: urlString`https://accounts.google.com/v`,
          },
        ],
      });

      const {view} = await createAiAssistancePanel();
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      const {contextMenu, id} = openHistoryContextMenu(view.input, 'Past validation question?');
      assert.isDefined(id);
      contextMenu.invokeHandler(id);
      const historicView = await view.nextInput;
      assert(historicView.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      const historicMessage = historicView.props.messages[1];
      assert.exists(historicMessage);
      assert(historicMessage.entity === AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL);
      assert.isUndefined(historicMessage.validationUrl);
    });
  });

  describe('toolbar actions', () => {
    it('should show chrome-ai view on settings click', async () => {
      const stub = sinon.stub(
          UI.ViewManager.ViewManager.instance(),
          'showView',
      );
      const {view} = await createAiAssistancePanel();
      view.input.onSettingsClick();
      sinon.assert.calledWith(stub, 'chrome-ai');
    });

    it('should not show chat, delete history and export conversation actions when ai assistance enabled setting is disabled',
       async () => {
         sinon.stub(AiAssistanceModel.AiUtils.aiAssistanceEnabledSettingDescriptor, 'isAvailable').returns({
           status: Common.Settings.SettingAvailability.DISABLED,
           reason: [AiAssistanceModel.AiUtils.DisabledReason.POLICY_RESTRICTED],
         });

         const {view} = await createAiAssistancePanel();

         assert.isFalse(view.input.showChatActions);
         assert.isFalse(view.input.showActiveConversationActions);
       });

    it('should not show chat, delete history and export conversation actions when ai assistance setting is marked as false',
       async () => {
         Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(false);

         const {view} = await createAiAssistancePanel();

         assert.isFalse(view.input.showChatActions);
         assert.isFalse(view.input.showActiveConversationActions);
       });

    it('should not show chat, delete history and export conversation actions when the user is blocked by age',
       async () => {
         Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
         updateHostConfig({
           aidaAvailability: {
             blockedByAge: true,
           },
         });

         const {view} = await createAiAssistancePanel();

         assert.isFalse(view.input.showChatActions);
         assert.isFalse(view.input.showActiveConversationActions);
       });

    it('should not show chat, delete history and export conversation actions when Aida availability status is SYNC IS PAUSED',
       async () => {
         Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);

         const {view} = await createAiAssistancePanel({
           aidaAvailability: Host.AidaClient.AidaAccessPreconditions.SYNC_IS_PAUSED,
         });

         assert.isFalse(view.input.showChatActions);
         assert.isFalse(view.input.showActiveConversationActions);
       });

    it('hides chat and active conversation actions when off the record', async () => {
      Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
      updateHostConfig({
        isOffTheRecord: true,
      });

      const {view} = await createAiAssistancePanel();

      assert.isFalse(view.input.showChatActions);
      assert.isFalse(view.input.showActiveConversationActions);
    });

    it('hides chat and active conversation actions when offline', async () => {
      Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);

      const {view} = await createAiAssistancePanel({
        aidaAvailability: Host.AidaClient.AidaAccessPreconditions.NO_INTERNET,
      });

      assert.isFalse(view.input.showChatActions);
      assert.isFalse(view.input.showActiveConversationActions);
    });
  });

  describe('history interactions', () => {
    beforeEach(async () => {
      await enableAllFeatureAndSetting();
    });

    it('should have empty messages after new chat', async () => {
      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([[{explanation: 'test'}]]),
      });

      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('test');

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      assert.deepEqual(nextInput.props.messages.map(stripId), [
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'test',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'test',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
      ]);

      view.input.onNewChatClick();

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.messages, []);
    });

    it('should select default agent after new chat', async () => {
      updateHostConfig({
        devToolsFreestyler: {
          enabled: true,
        },
      });
      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([[{explanation: 'test'}]]),
      });

      void panel.handleAction('freestyler.elements-floating-button');
      await view.nextInput;

      viewManagerIsViewVisibleStub.callsFake(
          viewName => viewName === 'elements',
      );

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void view.input.props.onTextSubmit('test');

      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.messages.map(stripId), [
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'test',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'test',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
      ]);
      view.input.onNewChatClick();

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.messages, []);
      assert.deepEqual(
          view.input.props.conversationType,
          AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING,
      );
    });

    it('should select the performance insights agent if it is enabled and the user has expanded an insight',
       async () => {
         updateHostConfig({
           devToolsAiAssistancePerformanceAgent: {
             enabled: true,
           },
         });
         const {panel, view} = await createAiAssistancePanel({
           aidaClient: mockAidaClient([[{explanation: 'test'}]]),
         });

         void panel.handleAction('freestyler.elements-floating-button');

         let nextInput = await view.nextInput;
         assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
         void nextInput.props.onTextSubmit('test');
         nextInput = await view.nextInput;
         assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

         viewManagerIsViewVisibleStub.callsFake(
             viewName => viewName === 'timeline',
         );
         UI.Context.Context.instance().setFlavor(
             Timeline.TimelinePanel.TimelinePanel,
             sinon.createStubInstance(Timeline.TimelinePanel.TimelinePanel),
         );

         UI.Context.Context.instance().setFlavor(
             Timeline.TimelinePanel.SelectedInsight,
             new Timeline.TimelinePanel.SelectedInsight(
                 {} as unknown as TimelineComponents.Sidebar.ActiveInsight,
                 ),
         );

         assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
         assert.deepEqual(view.input.props.messages.map(stripId), [
           {
             entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
             text: 'test',
             imageInput: undefined,
           },
           {
             parts: [
               {
                 type: 'answer',
                 text: 'test',
               },
             ],
             entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
             rpcId: undefined,
           },
         ]);
         view.input.onNewChatClick();

         nextInput = await view.nextInput;
         assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
         assert.deepEqual(nextInput.props.messages, []);
         assert.deepEqual(
             view.input.props.conversationType,
             AiAssistanceModel.AiHistoryStorage.ConversationType.PERFORMANCE,
         );
       });

    it('should switch agents and restore history', async () => {
      updateHostConfig({
        devToolsFreestyler: {
          enabled: true,
          multimodal: true,
        },
      });
      AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance();
      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([
          [{explanation: 'test'}],
          [{explanation: 'test2'}],
        ]),
      });
      void panel.handleAction('freestyler.elements-floating-button');
      const imageInput = {
        inlineData: {data: 'imageinputbytes', mimeType: 'image/jpeg'},
      };

      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit(
          'User question to Freestyler?',
          imageInput,
          AiAssistanceModel.AiAgent.MultimodalInputType.SCREENSHOT,
      );

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.messages.map(stripId), [
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'User question to Freestyler?',
          imageInput,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'test',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
      ]);

      void panel.handleAction('drjones.network-floating-button');
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('User question to DrJones?');

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.messages.map(stripId), [
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'User question to DrJones?',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'test2',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
      ]);

      const {contextMenu, id} = openHistoryContextMenu(
          view.input,
          'User question to Freestyler?',
      );
      assert.isDefined(id);
      contextMenu.invokeHandler(id);
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isTrue(nextInput.props.isReadOnly);
      assert.deepEqual(nextInput.props.messages.map(stripId), [
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'User question to Freestyler?',
          imageInput,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'test',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
      ]);
    });

    it('allows continuing the active conversation if re-opened via history context menu', async () => {
      updateHostConfig({
        devToolsFreestyler: {
          enabled: true,
        },
      });
      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([
          [{explanation: 'test'}],
          [{explanation: 'test2'}],
        ]),
      });
      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('User question to Freestyler?');
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      const {contextMenu, id, entry} = openHistoryContextMenu(
          nextInput,
          'User question to Freestyler?',
      );
      assert.isTrue(entry?.buildDescriptor().checked);

      assert.isDefined(id);
      contextMenu.invokeHandler(id);

      void nextInput.props.onTextSubmit('Second question to Freestyler?');
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.messages.map(stripId), [
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'User question to Freestyler?',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'test',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'Second question to Freestyler?',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'test2',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
      ]);
    });

    describe('action-triggered prompts', () => {
      it('runs action-triggered prompts when the user can execute a prompt', async () => {
        updateHostConfig({
          aidaAvailability: {
            enabled: true,
          },
          devToolsFreestyler: {
            enabled: true,
          },
        });

        Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
        const {panel, view} = await createAiAssistancePanel({
          aidaClient: mockAidaClient([[{explanation: 'test'}]]),
        });

        await panel.handleAction('freestyler.element-panel-context', {
          prompt: 'Tell me more',
        });
        const nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.deepEqual(nextInput.props.messages.map(stripId), [
          {
            entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
            text: 'Tell me more',
            imageInput: undefined,
          },
          {
            parts: [
              {
                type: 'answer',
                text: 'test',
              },
            ],
            entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
            rpcId: undefined,
          },
        ]);
      });

      it('does not run when branded build is false', async () => {
        updateHostConfig({
          aidaAvailability: {
            enabled: false,
          },
        });
        const aidaClientStub = mockAidaClient();
        const {panel} = await createAiAssistancePanel({
          aidaClient: aidaClientStub,
        });
        await panel.handleAction('freestyler.element-panel-context', {
          prompt: 'test prompt',
        });
        sinon.assert.notCalled(aidaClientStub.doConversation);
      });

      it('does not run when blocked by age', async () => {
        updateHostConfig({
          aidaAvailability: {
            blockedByAge: true,
          },
        });
        const aidaClientStub = mockAidaClient();
        const {panel} = await createAiAssistancePanel({
          aidaClient: aidaClientStub,
        });
        await panel.handleAction('freestyler.element-panel-context', {
          prompt: 'test prompt',
        });
        sinon.assert.notCalled(aidaClientStub.doConversation);
      });

      it('does not run when AIDA is not available', async () => {
        const aidaClientStub = mockAidaClient();
        const {panel} = await createAiAssistancePanel({
          aidaClient: aidaClientStub,
          aidaAvailability: Host.AidaClient.AidaAccessPreconditions.NO_ACCOUNT_EMAIL,
        });
        await panel.handleAction('freestyler.element-panel-context', {
          prompt: 'test prompt',
        });
        sinon.assert.notCalled(aidaClientStub.doConversation);
      });

      it('does not run when user has not opted-in', async () => {
        const aidaClientStub = mockAidaClient();
        Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(false);
        const {panel} = await createAiAssistancePanel({
          aidaClient: aidaClientStub,
        });
        await panel.handleAction('freestyler.element-panel-context', {
          prompt: 'test prompt',
        });
        sinon.assert.notCalled(aidaClientStub.doConversation);
      });
    });

    it('interrupts an ongoing conversation with an action-triggered prompt', async () => {
      updateHostConfig({
        aidaAvailability: {
          enabled: true,
        },
        devToolsFreestyler: {
          enabled: true,
        },
      });

      Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
      const aidaClient = sinon.createStubInstance(Host.AidaClient.AidaClient);
      aidaClient.doConversation.onFirstCall().callsFake(async function*(_request, options) {
        yield {
          explanation: 'Thinking...',
          metadata: {},
          completed: false,
        };
        await new Promise((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => {
            reject(new Host.AidaClient.AidaAbortError());
          });
        });
      });

      aidaClient.doConversation.onSecondCall().callsFake(async function*() {
        yield {
          explanation: 'Interrupted and answered',
          metadata: {},
          completed: true,
        };
      });

      const {panel, view} = await createAiAssistancePanel({aidaClient});

      // Start a conversation
      void panel.handleAction('freestyler.element-panel-context', {
        prompt: 'first question',
      });

      // Wait for the thinking part.
      let currentView = await view.nextInput;
      assert.isTrue(currentView.isLoading);

      assert(currentView.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(currentView.props.messages.map(stripId), [
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'first question',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'Thinking...',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
      ]);

      // Now interrupt with another prompt.
      void panel.handleAction('freestyler.element-panel-context', {
        prompt: 'interrupting prompt',
      });

      currentView = await view.nextInput;
      assert(currentView.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(currentView.props.messages.map(stripId), [
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'first question',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'Thinking...',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
          error: AiAssistanceModel.AiAgent.ErrorType.ABORT,
        },
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'interrupting prompt',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'Interrupted and answered',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
      ]);
    });

    it('should not save partial responses to conversation history', async () => {
      updateHostConfig({
        devToolsFreestyler: {
          enabled: true,
        },
      });
      const addHistoryItemStub = sinon.stub(
          AiAssistanceModel.AiConversation.AiConversation.prototype,
          'addHistoryItem',
      );
      viewManagerIsViewVisibleStub.callsFake(
          viewName => viewName === 'elements',
      );
      const {view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([
          [
            {explanation: 'partially started'},
            {explanation: 'partially started and now it\'s finished'},
          ],
        ]),
      });
      // Trigger running the conversation (observe that there are two answers: one partial, one complete)
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void view.input.props.onTextSubmit('User question to Freestyler?');
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      sinon.assert.calledWith(
          addHistoryItemStub,
          sinon.match({
            type: 'answer',
            text: 'partially started and now it\'s finished',
          }),
      );
      sinon.assert.neverCalledWith(
          addHistoryItemStub,
          sinon.match({type: 'answer', text: 'partially started'}),
      );
    });

    it('should switch agents and restore history and allow a single delete', async () => {
      updateHostConfig({
        devToolsFreestyler: {
          enabled: true,
        },
      });
      const aiHistoryStorage = AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance();
      const deleteHistoryEntrySpy = sinon.spy(
          aiHistoryStorage,
          'deleteHistoryEntry',
      );
      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([
          [{explanation: 'test'}],
          [{explanation: 'test2'}],
        ]),
      });
      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('User question to Freestyler?');
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      void panel.handleAction('drjones.network-floating-button');
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('User question to DrJones?');

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      const {contextMenu, id} = openHistoryContextMenu(
          nextInput,
          'User question to Freestyler?',
      );
      assert.isDefined(id);
      contextMenu.invokeHandler(id);
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      const modelResponse = nextInput.props.messages.find(
          m => m.entity === AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
      );
      assert.isOk(modelResponse);
      view.input.onDeleteClick();

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      nextInput.props.walkthrough.onOpen(modelResponse);
      assert.deepEqual(nextInput.props.messages, []);
      sinon.assert.callCount(deleteHistoryEntrySpy, 1);
      assert.isString(deleteHistoryEntrySpy.lastCall.args[0]);
      assert.isNull(nextInput.props.walkthrough.activeSidebarMessage);

      const menuAfterDelete = openHistoryContextMenu(
          view.input,
          'User question to Freestyler?',
      );
      assert.isUndefined(menuAfterDelete.id);
    });

    it('should clear the list of previous conversations when all history is deleted', async () => {
      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([[{explanation: 'test'}]]),
      });
      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('test');
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      let {contextMenu} = openHistoryContextMenu(view.input, 'test');
      assert.isDefined(
          findMenuItemWithLabel(contextMenu.defaultSection(), 'test'),
      );
      contextMenu.discard();

      await AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance().deleteAll();

      const newViewInput = await view.nextInput;
      ({contextMenu} = openHistoryContextMenu(newViewInput, 'test'));

      const defaultSectionItems = contextMenu.defaultSection().items;
      assert.lengthOf(
          defaultSectionItems,
          1,
          'Default section should have one item',
      );

      const placeholderItem = defaultSectionItems[0];
      assert.strictEqual(
          placeholderItem.buildDescriptor().label,
          'No past conversations',
      );
      assert.isFalse(
          placeholderItem.isEnabled(),
          'Placeholder item should be disabled',
      );
    });

    it('manages AiHistoryStorage listener lifecycle during wasShown and willHide', async () => {
      const historyStorage = AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance();
      const addEventListenerSpy = sinon.spy(historyStorage, 'addEventListener');
      const removeEventListenerSpy = sinon.spy(historyStorage, 'removeEventListener');

      const {panel} = await createAiAssistancePanel();

      sinon.assert.calledWith(
          addEventListenerSpy,
          AiAssistanceModel.AiHistoryStorage.Events.HISTORY_DELETED,
          sinon.match.func,
          panel,
      );

      panel.willHide();
      sinon.assert.calledWith(
          removeEventListenerSpy,
          AiAssistanceModel.AiHistoryStorage.Events.HISTORY_DELETED,
          sinon.match.func,
          panel,
      );
    });
  });

  describe('empty state', () => {
    beforeEach(async () => {
      await enableAllFeatureAndSetting();
    });

    it('should have empty state after clear chat', async () => {
      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([[{explanation: 'test'}]]),
      });

      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('test');

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.messages.map(stripId), [
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'test',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'test',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
      ]);

      view.input.onDeleteClick();
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.messages, []);
    });

    it('should select default agent based on open panel after clearing the chat', async () => {
      updateHostConfig({
        devToolsFreestyler: {
          enabled: true,
        },
      });
      viewManagerIsViewVisibleStub.callsFake(
          viewName => viewName === 'elements',
      );
      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([[{explanation: 'test'}]]),
      });
      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('test');
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.messages.map(stripId), [
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'test',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'test',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
      ]);
      view.input.onDeleteClick();
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.messages, []);
      assert.deepEqual(
          nextInput.props.conversationType,
          AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING,
      );
    });

    it('should have empty state after clear chat history', async () => {
      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([
          [{explanation: 'test'}],
          [{explanation: 'test2'}],
        ]),
      });

      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('User question to Freestyler?');
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.messages.map(stripId), [
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'User question to Freestyler?',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'test',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
      ]);

      void panel.handleAction('drjones.network-floating-button');
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('User question to DrJones?');
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.messages.map(stripId), [
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'User question to DrJones?',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'test2',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
      ]);

      viewManagerIsViewVisibleStub.callsFake(
          viewName => viewName === 'elements',
      );

      let {contextMenu} = openHistoryContextMenu(
          view.input,
          'User question to Freestyler?',
      );
      const clearAll = findMenuItemWithLabel(
          contextMenu.footerSection(),
          'Clear local chats',
          )!;
      assert.isDefined(clearAll);
      contextMenu.invokeHandler(clearAll.id());
      nextInput = await view.nextInput;

      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.messages, []);
      assert.strictEqual(
          nextInput.props.conversationType,
          AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING,
      );
      contextMenu.discard();

      contextMenu = openHistoryContextMenu(
                        view.input,
                        'User question to Freestyler?',
                        )
                        .contextMenu;
      const menuItem = findMenuItemWithLabel(
          contextMenu.defaultSection(),
          'No past conversations',
      );
      assert(menuItem);
    });

    it('should have empty chat state if context selection is enabled', async () => {
      updateHostConfig({
        devToolsAiAssistanceContextSelectionAgent: {enabled: true},
      });
      const {view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([
          [{explanation: 'test'}],
          [{explanation: 'test2'}],
        ]),
      });

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void view.input.props.onTextSubmit('User question to Freestyler?');
      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.messages.map(stripId), [
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'User question to Freestyler?',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'test',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
      ]);
    });
  });

  describe('cross-origin', () => {
    beforeEach(async () => {
      createTarget();

      await enableAllFeatureAndSetting();
    });

    it('blocks input on requests with a different document origin', async () => {
      const networkRequest = createNetworkRequest({
        url: urlString`https://a.test/app.js`,
        documentURL: urlString`https://a.test`,
      });
      UI.Context.Context.instance().setFlavor(
          SDK.NetworkRequest.NetworkRequest,
          networkRequest,
      );

      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([[{explanation: 'test'}]]),
      });
      void panel.handleAction('drjones.network-floating-button');

      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isFalse(nextInput.props.blockedByCrossOrigin);
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isTrue(view.input.props.isContextSelected);
      assert.strictEqual(view.input.props.context?.getItem(), networkRequest);

      // Send a query for https://a.test.
      void panel.handleAction('drjones.network-floating-button');
      void view.input.props.onTextSubmit('test');
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      // Change context to https://b.test.
      const networkRequest2 = createNetworkRequest({
        url: urlString`https://b.test/app.js`,
        documentURL: urlString`https://b.test`,
      });
      UI.Context.Context.instance().setFlavor(
          SDK.NetworkRequest.NetworkRequest,
          networkRequest2,
      );

      void panel.handleAction('drjones.network-floating-button');

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isTrue(nextInput.props.blockedByCrossOrigin);
      assert.isTrue(nextInput.props.isContextSelected);
      assert.strictEqual(nextInput.props.context?.getItem(), networkRequest2);
    });

    it('should be able to continue same-origin requests', async () => {
      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([
          [{explanation: 'test'}],
          [{explanation: 'test2'}],
        ]),
      });
      viewManagerIsViewVisibleStub.callsFake(
          viewName => viewName === 'elements',
      );

      void panel.handleAction('freestyler.elements-floating-button');
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void view.input.props.onTextSubmit('test');

      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.deepEqual(nextInput.props.messages.map(stripId), [
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'test',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'test',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
      ]);

      viewManagerIsViewVisibleStub.callsFake(
          viewName => viewName === 'elements',
      );

      void panel.handleAction('freestyler.elements-floating-button');
      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void view.input.props.onTextSubmit('test2');

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isFalse(nextInput.props.isReadOnly);
      assert.deepEqual(nextInput.props.messages.map(stripId), [
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'test',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'test',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
        {
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
          text: 'test2',
          imageInput: undefined,
        },
        {
          parts: [
            {
              type: 'answer',
              text: 'test2',
            },
          ],
          entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
          rpcId: undefined,
        },
      ]);
    });

    it('blocks input on cross origin request, when the selected context is changed while the panel was hidden',
       async () => {
         viewManagerIsViewVisibleStub.callsFake(
             viewName => viewName === 'network',
         );
         const networkRequest = createNetworkRequest({
           url: urlString`https://a.test`,
           documentURL: urlString`https://a.test`,
         });
         UI.Context.Context.instance().setFlavor(
             SDK.NetworkRequest.NetworkRequest,
             networkRequest,
         );

         const {panel, view} = await createAiAssistancePanel({
           aidaClient: mockAidaClient([[{explanation: 'test'}]]),
         });
         void panel.handleAction('drjones.network-floating-button');

         let nextInput = await view.nextInput;
         assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
         assert.isFalse(nextInput.props.blockedByCrossOrigin);
         assert.isTrue(nextInput.props.isContextSelected);
         assert.strictEqual(nextInput.props.context?.getItem(), networkRequest);

         // Send a query for https://a.test.
         void panel.handleAction('drjones.network-floating-button');
         void nextInput.props.onTextSubmit('test');
         nextInput = await view.nextInput;
         assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

         // Hide the panel
         panel.hideWidget();

         // Change context to https://b.test.
         const networkRequest2 = createNetworkRequest({
           url: urlString`https://b.test`,
           documentURL: urlString`https://b.test`,
         });
         UI.Context.Context.instance().setFlavor(
             SDK.NetworkRequest.NetworkRequest,
             networkRequest2,
         );

         // Show the widget again
         panel.showWidget();

         nextInput = await view.nextInput;
         assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
         assert.isTrue(nextInput.props.isContextSelected);
         assert.strictEqual(nextInput.props.context?.getItem(), networkRequest2);
         assert.isTrue(nextInput.props.blockedByCrossOrigin);
       });

    it('starts a new chat when a predefined prompt for a cross origin request is sent', async () => {
      const networkRequest = createNetworkRequest({
        url: urlString`https://a.test`,
        documentURL: urlString`https://a.test`,
      });
      UI.Context.Context.instance().setFlavor(
          SDK.NetworkRequest.NetworkRequest,
          networkRequest,
      );

      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([[{explanation: 'test'}]]),
      });
      void panel.handleAction('drjones.network-floating-button', {
        prompt: 'Tell me more',
      });
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isFalse(nextInput.props.blockedByCrossOrigin);

      // Change context to https://b.test.
      const networkRequest2 = createNetworkRequest({
        url: urlString`https://b.test`,
        documentURL: urlString`https://b.test`,
      });
      UI.Context.Context.instance().setFlavor(
          SDK.NetworkRequest.NetworkRequest,
          networkRequest2,
      );

      // A predefined prompt from the user on a different origin has been initiated.
      // This should automatically start a new chat, to allow for the prompt to be executed.
      void panel.handleAction('drjones.network-floating-button', {
        prompt: 'Tell me more about another one',
      });
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isFalse(nextInput.props.blockedByCrossOrigin);
    });
  });

  describe('copy response', () => {
    it('should copy the response to clipboard when copy button is clicked', async () => {
      await enableAllFeatureAndSetting();
      const {view} = await createAiAssistancePanel();
      const modelMessage: AiAssistancePanel.ChatMessage.ModelChatMessage = {
        entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
        id: '1',
        parts: [
          {
            type: 'answer',
            text: 'test',
          },
        ],
      };

      const copyTextStub = sinon.stub(
          Host.InspectorFrontendHost.InspectorFrontendHostInstance,
          'copyText',
      );
      const showSnackbarStub = sinon.stub(Snackbars.Snackbar.Snackbar, 'show');

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      view.input.props.onCopyResponseClick(modelMessage);

      const expectedMarkdown = AiAssistancePanel.getResponseMarkdown(modelMessage);
      sinon.assert.calledOnceWithExactly(copyTextStub, expectedMarkdown);
      sinon.assert.calledOnce(showSnackbarStub);
    });
  });

  describe('auto agent selection for panels', () => {
    const tests: Array<{
      panelName: string,
      expectedConversationType: AiAssistanceModel.AiHistoryStorage.ConversationType,
      featureFlagName: string,
    }> =
        [
          {
            panelName: 'elements',
            expectedConversationType: AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING,
            featureFlagName: 'devToolsFreestyler',
          },
          {
            panelName: 'network',
            expectedConversationType: AiAssistanceModel.AiHistoryStorage.ConversationType.NETWORK,
            featureFlagName: 'devToolsAiAssistanceNetworkAgent',
          },
          {
            panelName: 'sources',
            expectedConversationType: AiAssistanceModel.AiHistoryStorage.ConversationType.FILE,
            featureFlagName: 'devToolsAiAssistanceFileAgent',
          },
          {
            panelName: 'timeline',
            expectedConversationType: AiAssistanceModel.AiHistoryStorage.ConversationType.PERFORMANCE,
            featureFlagName: 'devToolsAiAssistancePerformanceAgent',
          },
        ];

    beforeEach(() => {
      Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
    });

    for (const test of tests) {
      it(`should select ${test.expectedConversationType} conversation when the panel ${test.panelName} is opened`,
          async () => {
            updateHostConfig({
              [test.featureFlagName]: {
                enabled: true,
              },
            });
            viewManagerIsViewVisibleStub.callsFake(
                viewName => viewName === test.panelName,
            );

            const {view} = await createAiAssistancePanel({
              aidaClient: mockAidaClient([[{explanation: 'test'}]]),
            });

            assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
            assert.strictEqual(
                view.input.props.conversationType,
                test.expectedConversationType,
            );
          });

      it(`should reset the conversation when ${test.panelName} is closed and no other panels are open`, async () => {
        updateHostConfig({
          [test.featureFlagName]: {
            enabled: true,
          },
        });

        viewManagerIsViewVisibleStub.callsFake(
            viewName => viewName === test.panelName,
        );

        const {view} = await createAiAssistancePanel();

        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.strictEqual(
            view.input.props.conversationType,
            test.expectedConversationType,
        );

        viewManagerIsViewVisibleStub.returns(false);
        UI.ViewManager.ViewManager.instance().dispatchEventToListeners(
            UI.ViewManager.Events.VIEW_VISIBILITY_CHANGED,
            {
              location: 'testLocation',
              revealedViewId: undefined,
              hiddenViewId: test.panelName,
            },
        );
        const nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.EXPLORE_VIEW);
      });

      it(`should render no conversation state if the ${test.panelName} panel is changed and the feature is not enabled`,
          async () => {
            updateHostConfig({
              [test.featureFlagName]: {
                enabled: false,
              },
            });
            viewManagerIsViewVisibleStub.callsFake(
                viewName => viewName === test.panelName,
            );
            const {view} = await createAiAssistancePanel();

            assert(view.input.state === AiAssistancePanel.ViewState.EXPLORE_VIEW);
          });
    }

    it('should update the AI Assistance visibility status when the drawer visibility changes', async () => {
      updateHostConfig({
        devToolsFreestyler: {
          enabled: true,
        },
      });

      viewManagerIsViewVisibleStub.callsFake(
          viewName => viewName === 'elements',
      );
      const {view} = await createAiAssistancePanel();

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.strictEqual(
          view.input.props.conversationType,
          AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING,
      );

      viewManagerIsViewVisibleStub.returns(false);
      UI.ViewManager.ViewManager.instance().dispatchEventToListeners(
          UI.ViewManager.Events.VIEW_VISIBILITY_CHANGED,
          {
            location: 'drawer',
            revealedViewId: undefined,
            hiddenViewId: 'elements',
          },
      );
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.EXPLORE_VIEW);

      viewManagerIsViewVisibleStub.callsFake(
          viewName => viewName === 'elements',
      );
      UI.ViewManager.ViewManager.instance().dispatchEventToListeners(
          UI.ViewManager.Events.VIEW_VISIBILITY_CHANGED,
          {
            location: 'drawer',
            revealedViewId: 'elements',
            hiddenViewId: undefined,
          },
      );
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.strictEqual(
          nextInput.props.conversationType,
          AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING,
      );
    });

    it('should refresh its state when moved', async () => {
      updateHostConfig({
        devToolsFreestyler: {
          enabled: true,
        },
      });
      viewManagerIsViewVisibleStub.callsFake(
          viewName => viewName === 'elements',
      );
      const {panel, view} = await createAiAssistancePanel();

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.strictEqual(
          view.input.props.conversationType,
          AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING,
      );

      // Simulate ViewManager.moveView() that hides panel, updates locations and other panel visibility, then shows moved view
      panel.willHide();
      viewManagerIsViewVisibleStub.callsFake(
          viewName => viewName === 'console',
      );
      panel.wasShown();

      const nextInput = await view.nextInput;
      assert.notStrictEqual(
          nextInput.state,
          AiAssistancePanel.ViewState.CHAT_VIEW,
      );
    });

    describe('Performance Insight agent', () => {
      it('should select the PERFORMANCE_INSIGHT agent when the performance panel is open and insights are enabled and an insight is expanded',
         async () => {
           updateHostConfig({
             devToolsAiAssistancePerformanceAgent: {
               enabled: true,
             },
           });
           viewManagerIsViewVisibleStub.callsFake(
               viewName => viewName === 'timeline',
           );
           UI.Context.Context.instance().setFlavor(
               Timeline.TimelinePanel.TimelinePanel,
               sinon.createStubInstance(Timeline.TimelinePanel.TimelinePanel),
           );
           UI.Context.Context.instance().setFlavor(
               Timeline.TimelinePanel.SelectedInsight,
               new Timeline.TimelinePanel.SelectedInsight(
                   {} as unknown as TimelineComponents.Sidebar.ActiveInsight,
                   ),
           );
           const {view} = await createAiAssistancePanel();

           assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
           assert.strictEqual(
               view.input.props.conversationType,
               AiAssistanceModel.AiHistoryStorage.ConversationType.PERFORMANCE,
           );
         });

      it('should select the PERFORMANCE agent when the performance panel is open and insights are enabled but the user has not selected an insight',
         async () => {
           updateHostConfig({
             devToolsAiAssistancePerformanceAgent: {
               enabled: true,
             },
           });
           viewManagerIsViewVisibleStub.callsFake(
               viewName => viewName === 'timeline',
           );
           UI.Context.Context.instance().setFlavor(
               Timeline.TimelinePanel.TimelinePanel,
               sinon.createStubInstance(Timeline.TimelinePanel.TimelinePanel),
           );
           UI.Context.Context.instance().setFlavor(
               Timeline.TimelinePanel.SelectedInsight,
               null,
           );

           const {view} = await createAiAssistancePanel();

           assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
           assert.strictEqual(
               view.input.props.conversationType,
               AiAssistanceModel.AiHistoryStorage.ConversationType.PERFORMANCE,
           );
         });
    });
  });

  it('erases previous partial response on blocked error', async () => {
    await enableAllFeatureAndSetting();

    const {panel, view} = await createAiAssistancePanel({
      aidaClient: mockAidaClient([
        [
          {
            explanation: 'This is the first part of the answer.',
            metadata: {
              attributionMetadata: {
                attributionAction: Host.AidaClient.RecitationAction.BLOCK,
                citations: [],
              },
            },
          },
        ],
      ]),
    });
    void panel.handleAction('freestyler.elements-floating-button');
    assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
    void view.input.props.onTextSubmit('test');

    const nextInput = await view.nextInput;
    assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
    assert.deepEqual(nextInput.props.messages.map(stripId), [
      {
        entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
        text: 'test',
        imageInput: undefined,
      },
      {
        entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
        parts: [],
        error: AiAssistanceModel.AiAgent.ErrorType.BLOCK,
      },
    ]);
  });

  describe('chat input', () => {
    describe('disabled state', () => {
      it('should be disabled when the next message is blocked by cross origin and show crossOriginError placeholder',
         async () => {
           Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
           Common.Settings.Settings.instance()
               .resolve(AiAssistanceModel.AiUtils.aiAssistanceV2OptInChangeDialogSeenSettingDescriptor)
               .set(true);
           const networkRequest = createNetworkRequest({
             url: urlString`https://a.test`,
             documentURL: urlString`https://a.test`,
           });
           UI.Context.Context.instance().setFlavor(
               SDK.NetworkRequest.NetworkRequest,
               networkRequest,
           );

           const {panel, view} = await createAiAssistancePanel({
             aidaClient: mockAidaClient([[{explanation: 'test'}]]),
           });
           void panel.handleAction('drjones.network-floating-button');

           let nextInput = await view.nextInput;
           assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
           assert.isFalse(nextInput.props.blockedByCrossOrigin);
           assert.isTrue(nextInput.props.isContextSelected);
           assert.strictEqual(nextInput.props.context?.getItem(), networkRequest);

           // Send a query for https://a.test.
           void panel.handleAction('drjones.network-floating-button');
           void nextInput.props.onTextSubmit('test');
           nextInput = await view.nextInput;
           assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

           // Change context to https://b.test.
           const networkRequest2 = createNetworkRequest({
             url: urlString`https://b.test`,
             documentURL: urlString`https://b.test`,
           });
           UI.Context.Context.instance().setFlavor(
               SDK.NetworkRequest.NetworkRequest,
               networkRequest2,
           );

           void panel.handleAction('drjones.network-floating-button');

           nextInput = await view.nextInput;
           assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
           assert.isTrue(nextInput.props.blockedByCrossOrigin);

           assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
           assert.isTrue(view.input.props.isTextInputDisabled);
           assert.strictEqual(
               view.input.props.inputPlaceholder,
               'To talk about data from another origin, start a new chat',
           );
         });

      it('should be disabled when there is no selected context and show inputPlaceholderForStylingNoContext',
         async () => {
           updateHostConfig({
             devToolsFreestyler: {
               enabled: true,
             },
           });
           Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
           const {panel, view} = await createAiAssistancePanel({
             aidaAvailability: Host.AidaClient.AidaAccessPreconditions.AVAILABLE,
           });
           void panel.handleAction('freestyler.elements-floating-button');

           const nextInput = await view.nextInput;
           assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
           assert.isFalse(nextInput.props.isContextSelected);
           assert.isTrue(nextInput.props.isTextInputDisabled);
           assert.strictEqual(
               nextInput.props.inputPlaceholder,
               'Select an element to ask a question',
           );
         });

      it('shows the right placeholder for the performance agent when the user has no trace', async () => {
        updateHostConfig({
          devToolsAiAssistancePerformanceAgent: {
            enabled: true,
          },
        });
        viewManagerIsViewVisibleStub.callsFake(
            viewName => viewName === 'timeline',
        );
        UI.Context.Context.instance().setFlavor(
            Timeline.TimelinePanel.TimelinePanel,
            sinon.createStubInstance(Timeline.TimelinePanel.TimelinePanel),
        );
        Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
        const {panel, view} = await createAiAssistancePanel({
          aidaAvailability: Host.AidaClient.AidaAccessPreconditions.AVAILABLE,
        });
        void panel.handleAction('drjones.performance-panel-context');

        const nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isFalse(nextInput.props.isContextSelected);
        assert.isTrue(nextInput.props.isTextInputDisabled);
        assert.strictEqual(
            nextInput.props.inputPlaceholder,
            'Record a performance trace and select an item to ask a question',
        );
      });

      it('shows the right placeholder for the performance agent when the user has a trace but no selected item',
         async () => {
           updateHostConfig({
             devToolsAiAssistancePerformanceAgent: {
               enabled: true,
             },
           });

           const timelinePanel = sinon.createStubInstance(
               Timeline.TimelinePanel.TimelinePanel,
           );
           timelinePanel.hasActiveTrace.callsFake(() => true);
           viewManagerIsViewVisibleStub.callsFake(
               viewName => viewName === 'timeline',
           );
           UI.Context.Context.instance().setFlavor(
               Timeline.TimelinePanel.TimelinePanel,
               timelinePanel,
           );
           Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
           const {panel, view} = await createAiAssistancePanel({
             aidaAvailability: Host.AidaClient.AidaAccessPreconditions.AVAILABLE,
           });
           void panel.handleAction('drjones.performance-panel-context');

           const nextInput = await view.nextInput;
           assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
           assert.isFalse(nextInput.props.isContextSelected);
           assert.isTrue(nextInput.props.isTextInputDisabled);
           assert.strictEqual(
               nextInput.props.inputPlaceholder,
               'Record or select a performance trace to ask a question',
           );
         });

      it('shows the right placeholder for the performance agent when the user has a trace and a selected item',
         async () => {
           updateHostConfig({
             devToolsAiAssistancePerformanceAgent: {
               enabled: true,
             },
           });

           const timelinePanel = sinon.createStubInstance(
               Timeline.TimelinePanel.TimelinePanel,
           );
           timelinePanel.hasActiveTrace.callsFake(() => true);
           viewManagerIsViewVisibleStub.callsFake(
               viewName => viewName === 'timeline',
           );
           UI.Context.Context.instance().setFlavor(
               Timeline.TimelinePanel.TimelinePanel,
               timelinePanel,
           );

           const fakeParsedTrace = {
             insights: new Map(),
             data: {
               Meta: {mainFrameId: '', mainFrameURL: 'https://www.example.com'},
             },
           } as Trace.TraceModel.ParsedTrace;
           const focus = AiAssistanceModel.AIContext.AgentFocus.fromParsedTrace(
               fakeParsedTrace,
           );
           UI.Context.Context.instance().setFlavor(
               AiAssistanceModel.AIContext.AgentFocus,
               focus,
           );

           Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
           const {panel, view} = await createAiAssistancePanel({
             aidaAvailability: Host.AidaClient.AidaAccessPreconditions.AVAILABLE,
           });
           void panel.handleAction('drjones.performance-panel-context');

           assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
           assert.strictEqual(
               view.input.props.inputPlaceholder,
               'Ask a question about the selected performance trace',
           );
           assert.isFalse(view.input.props.isTextInputDisabled);
         });
    });

    describe('AI v2 placeholder', () => {
      beforeEach(async () => {
        await enableAllFeatureAndSetting();
      });

      it('shows the generic placeholder when devToolsAiV2Architecture is enabled', async () => {
        updateHostConfig({
          devToolsAiV2Architecture: {
            enabled: true,
          },
        });
        const {panel, view} = await createAiAssistancePanel();
        void panel.handleAction('freestyler.elements-floating-button');

        const nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.strictEqual(nextInput.props.inputPlaceholder, 'Ask AI Assistance');
      });

      it('uses the contextless placeholder even when an element context is attached', async () => {
        updateHostConfig({
          devToolsAiV2Architecture: {
            enabled: true,
          },
        });
        const node = createStubbedElementNodeInDocument('https://example.com');
        UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

        const {panel, view} = await createAiAssistancePanel();
        void panel.handleAction('freestyler.elements-floating-button');

        const nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isTrue(nextInput.props.isContextSelected);
        assert.strictEqual(nextInput.props.inputPlaceholder, 'Ask AI Assistance');
      });
    });

    describe('disclaimer', () => {
      it('shows the normal disclaimer when logging is enabled', async () => {
        await enableAllFeatureAndSetting();
        const {view} = await createAiAssistancePanel();

        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.strictEqual(
            view.input.props.disclaimerText,
            'Chat messages, data accessible for this site via DevTools panels and Web APIs, and items you select such as network requests, files, and performance traces are sent to Google and may be seen by human reviewers to improve this feature. This is an experimental AI feature and won’t always get it right.',
        );
      });

      it('shows the "no data used for training" disclaimer when logging is disabled', async () => {
        await enableAllFeatureAndSetting();
        updateHostConfig({
          aidaAvailability: {
            enabled: true,
            enterprisePolicyValue: Root.Runtime.GenAiEnterprisePolicyValue.ALLOW_WITHOUT_LOGGING,
          },
        });
        const {view} = await createAiAssistancePanel();

        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.strictEqual(
            view.input.props.disclaimerText,
            'Chat messages, data accessible for this site via DevTools panels and Web APIs, and items you select such as network requests, files, and performance traces are sent to Google. The content submitted to and generated by this feature won’t be used to improve Google’s AI models. This is an experimental AI feature and won’t always get it right.',
        );
      });
    });

    describe('removing context', () => {
      it('should remove context when button is pressed', async () => {
        await enableAllFeatureAndSetting();
        updateHostConfig({
          devToolsAiAssistanceContextSelectionAgent: {enabled: true},
        });
        const {view} = await createAiAssistancePanel();

        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isNotNull(view.input.props.onContextRemoved);
        view.input.props.onContextRemoved();

        const nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isFalse(nextInput.props.isContextSelected);
      });
    });

    describe('add context', () => {
      it('should add context when button is pressed', async () => {
        await enableAllFeatureAndSetting();
        updateHostConfig({
          devToolsAiAssistanceContextSelectionAgent: {enabled: true},
        });

        const node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
          nodeType: Node.ELEMENT_NODE,
        });
        UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
        const {view} = await createAiAssistancePanel({
          aidaClient: mockAidaClient([[{explanation: 'test'}]]),
        });

        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isNotNull(view.input.props.onContextRemoved);
        view.input.props.onContextRemoved();

        let nextInput = await view.nextInput;

        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isNotNull(nextInput.props.onContextAdd);

        nextInput.props.onContextAdd();
        nextInput = await view.nextInput;

        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isTrue(nextInput.props.isContextSelected);
        assert.strictEqual(nextInput.props.context?.getItem(), node);
      });
    });

    describe('switching panel states', () => {
      beforeEach(async () => {
        await enableAllFeatureAndSetting();
      });

      it('removes context correctly after navigating a panel', async () => {
        updateHostConfig({
          devToolsAiAssistanceContextSelectionAgent: {
            enabled: true,
          },
        });
        const {panel, view} = await createAiAssistancePanel({
          aidaClient: mockAidaClient([[{explanation: 'test'}]]),
        });

        void panel.handleAction('freestyler.elements-floating-button');
        await view.nextInput;

        viewManagerIsViewVisibleStub.callsFake(
            viewName => viewName === 'elements',
        );

        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        void view.input.props.onTextSubmit('test');

        let nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

        viewManagerIsViewVisibleStub.callsFake(
            viewName => viewName === 'console',
        );
        UI.ViewManager.ViewManager.instance().dispatchEventToListeners(
            UI.ViewManager.Events.VIEW_VISIBILITY_CHANGED,
            {
              location: 'panel',
              revealedViewId: 'console',
              hiddenViewId: undefined,
            },
        );

        nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isFalse(nextInput.props.isContextSelected);
        assert.isNull(nextInput.props.context);
      });

      it('does not remove context after navigating a panel with a chat', async () => {
        updateHostConfig({
          devToolsAiAssistanceContextSelectionAgent: {
            enabled: true,
          },
        });
        const {panel, view} = await createAiAssistancePanel({
          aidaClient: mockAidaClient([[{explanation: 'test'}]]),
        });

        const node = createStubbedElementNodeInDocument('https://example.com');

        UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
        viewManagerIsViewVisibleStub.callsFake(
            viewName => viewName === 'elements',
        );

        void panel.handleAction('freestyler.elements-floating-button');
        await view.nextInput;

        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        void view.input.props.onTextSubmit('test');

        let nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

        viewManagerIsViewVisibleStub.callsFake(
            viewName => viewName === 'console',
        );
        UI.ViewManager.ViewManager.instance().dispatchEventToListeners(
            UI.ViewManager.Events.VIEW_VISIBILITY_CHANGED,
            {
              location: 'panel',
              revealedViewId: 'console',
              hiddenViewId: undefined,
            },
        );

        nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isTrue(nextInput.props.isContextSelected);
        assert.strictEqual(nextInput.props.context?.getItem(), node);
      });

      it('keeps the DOM context of an empty chat when moved to the main tab bar', async () => {
        updateHostConfig({
          devToolsAiV2Architecture: {
            enabled: true,
          },
        });
        const node = createStubbedElementNodeInDocument('https://example.com');
        UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

        const {panel, view} = await createAiAssistancePanel({
          aidaClient: mockAidaClient([[{explanation: 'test'}]]),
        });

        await panel.handleAction('freestyler.element-panel-context');
        let nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isTrue(nextInput.props.isContextSelected);
        assert.strictEqual(nextInput.props.context?.getItem(), node);

        panel.willHide();
        viewManagerIsViewVisibleStub.returns(false);
        viewManagerLocationNameStub.returns('panel');
        panel.wasShown();

        nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isTrue(nextInput.props.isContextSelected);
        assert.strictEqual(nextInput.props.context?.getItem(), node);
      });

      it('attaches the DOM node on "Start a chat" while already in the main tab bar', async () => {
        updateHostConfig({
          devToolsAiV2Architecture: {
            enabled: true,
          },
        });
        const node = createStubbedElementNodeInDocument('https://example.com');
        UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
        viewManagerIsViewVisibleStub.returns(false);
        viewManagerLocationNameStub.returns('panel');

        const {panel, view} = await createAiAssistancePanel({
          aidaClient: mockAidaClient([[{explanation: 'test'}]]),
        });

        await panel.handleAction('freestyler.element-panel-context');
        const nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isTrue(nextInput.props.isContextSelected);
        assert.strictEqual(nextInput.props.context?.getItem(), node);
      });

      it('still applies explicit context removal in the main tab bar', async () => {
        updateHostConfig({
          devToolsAiV2Architecture: {
            enabled: true,
          },
        });
        const node = createStubbedElementNodeInDocument('https://example.com');
        UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

        const {panel, view} = await createAiAssistancePanel({
          aidaClient: mockAidaClient([[{explanation: 'test'}]]),
        });

        await panel.handleAction('freestyler.element-panel-context');
        let nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isTrue(nextInput.props.isContextSelected);
        assert.strictEqual(nextInput.props.context?.getItem(), node);

        assert.isNotNull(nextInput.props.onContextRemoved);
        nextInput.props.onContextRemoved();

        panel.willHide();
        viewManagerIsViewVisibleStub.returns(false);
        viewManagerLocationNameStub.returns('panel');
        panel.wasShown();

        nextInput = await view.nextInput;
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.isFalse(nextInput.props.isContextSelected);
        assert.isNull(nextInput.props.context);
      });
    });
  });

  describe('getResponseMarkdown', function() {
    const snapshotTester = new SnapshotTester(this, import.meta);

    it('should generate correct markdown from a message object', function() {
      const message: AiAssistancePanel.ChatMessage.ModelChatMessage = {
        entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
        id: '1',
        parts: [
          {
            type: 'step',
            step: {
              state: {type: 'completed'},
              contextDetails: [
                {title: 'Detail 1', text: '*Some markdown text'},
                {title: 'Detail 2', text: 'Some text', codeLang: 'js'},
              ],
            },
          },
          {
            type: 'step',
            step: {
              state: {type: 'completed'},
              title: 'Step Title',
              thought: 'Step Thought',
              action: {kind: 'javascript', code: 'console.log("hello");'},
              output: 'hello',
            },
          },
          {
            type: 'answer',
            text: 'Final answer.',
          },
        ],
      };

      const result = AiAssistancePanel.getResponseMarkdown(message);
      snapshotTester.assert(this, result);
    });

    it('normalizes over-indented closing code fences in copied answer and thought markdown', () => {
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

      const message: AiAssistancePanel.ChatMessage.ModelChatMessage = {
        entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
        id: '1',
        parts: [
          {
            type: 'step',
            step: {
              state: {type: 'completed'},
              thought: overIndentedMarkdown,
            },
          },
          {
            type: 'answer',
            text: overIndentedMarkdown,
          },
        ],
      };

      const result = AiAssistancePanel.getResponseMarkdown(message);
      assert.strictEqual(result, `## AI\n\n${normalizedMarkdown}\n\n### Answer\n\n${normalizedMarkdown}`);
    });
  });

  describe('a11y announcements', () => {
    let liveAnnouncerStatusStub: sinon.SinonStub;
    beforeEach(() => {
      Common.Settings.Settings.instance().createSetting('ai-assistance-enabled', false).set(true);
      Common.Settings.Settings.instance()
          .resolve(AiAssistanceModel.AiUtils.aiAssistanceV2OptInChangeDialogSeenSettingDescriptor)
          .set(true);
      liveAnnouncerStatusStub = sinon.stub(UI.ARIAUtils.LiveAnnouncer, 'status').returns();
    });

    it('should announce the context title from the agent as status', async () => {
      const stubbedResponses: AsyncGenerator<AiAssistanceModel.AiAgent.ResponseData> = (async function*() {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.CONTEXT,
          details: [{title: 'mock', text: 'mock'}],
        };
      })();
      sinon.stub(AiAssistanceModel.StylingAgent.StylingAgent.prototype, 'run').returns(stubbedResponses);
      const {panel, view} = await createAiAssistancePanel();

      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('test');
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      assert.isTrue(
          liveAnnouncerStatusStub.calledWith('Analyzing data'),
          'Expected live announcer status to be called with the context title',
      );
    });

    it('should announce answer loading when answer starts streaming as status', async () => {
      const stubbedResponses: AsyncGenerator<AiAssistanceModel.AiAgent.ResponseData> = (async function*() {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
          text: 'streaming ans',
          complete: false,
        };

        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
          text: 'streaming answer is not compl',
          complete: false,
        };
      })();
      sinon.stub(AiAssistanceModel.StylingAgent.StylingAgent.prototype, 'run').returns(stubbedResponses);
      const {panel, view} = await createAiAssistancePanel();

      void panel.handleAction('freestyler.elements-floating-button');

      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('test');
      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      assert.isTrue(
          liveAnnouncerStatusStub.calledOnce,
          'Expected live announcer status to be called only once',
      );
      assert.isTrue(
          liveAnnouncerStatusStub.calledWith('Answer loading'),
          'Expected live announcer status to be called with the text "Answer loading"',
      );
    });

    it('should announce answer ready when answer completes streaming', async () => {
      const stubbedResponses: AsyncGenerator<AiAssistanceModel.AiAgent.ResponseData> = (async function*() {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
          text: 'streaming answer is not completed before but now it is complete',
          complete: true,
        };
      })();
      sinon.stub(AiAssistanceModel.StylingAgent.StylingAgent.prototype, 'run').returns(stubbedResponses);
      const {panel, view} = await createAiAssistancePanel();

      void panel.handleAction('freestyler.elements-floating-button');

      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('test');

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      assert.isTrue(
          liveAnnouncerStatusStub.calledWith('Answer ready'),
          'Expected live announcer status to be called with the text "Answer loading"',
      );
    });
  });

  describe('Interleaved Responses', () => {
    beforeEach(async () => {
      await enableAllFeatureAndSetting();
    });

    it('should handle interleaved text and steps correctly', async () => {
      const stubbedResponses: AsyncGenerator<AiAssistanceModel.AiAgent.ResponseData> = (async function*() {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.USER_QUERY,
          query: 'Test interleaved',
        };
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.QUERYING,
        };
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
          text: 'First part of answer',
          complete: false,
        };
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.TITLE,
          title: 'Step 1',
        };
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.THOUGHT,
          thought: 'Thinking...',
        };
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'javascript', code: 'console.log("test")'},
          output: 'test',
          canceled: false,
        };
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
          text: 'Second part of answer',
          complete: true,
        };
      })();
      sinon.stub(AiAssistanceModel.StylingAgent.StylingAgent.prototype, 'run').returns(stubbedResponses);

      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('Test interleaved');

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      const lastMessage = nextInput.props.messages.at(-1);
      assert.exists(lastMessage);
      assert.strictEqual(
          lastMessage.entity,
          AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
      );
      const modelMessage = lastMessage as AiAssistancePanel.ChatMessage.ModelChatMessage;
      assert.lengthOf(modelMessage.parts, 3);

      const [part1, part2, part3] = modelMessage.parts;
      assert.strictEqual(part1.type, 'answer');
      assert.strictEqual(
          (part1 as AiAssistancePanel.ChatMessage.AnswerPart).text,
          'First part of answer',
      );

      assert.strictEqual(part2.type, 'step');
      assert.strictEqual(
          (part2 as AiAssistancePanel.ChatMessage.StepPart).step.title,
          'Step 1',
      );

      assert.strictEqual(part3.type, 'answer');
      assert.strictEqual(
          (part3 as AiAssistancePanel.ChatMessage.AnswerPart).text,
          'Second part of answer',
      );
    });

    it('should update existing answer part when receiving consecutive answer chunks', async () => {
      const stubbedResponses: AsyncGenerator<AiAssistanceModel.AiAgent.ResponseData> = (async function*() {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.USER_QUERY,
          query: 'Test streaming',
        };
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
          text: 'Part 1',
          complete: false,
        };
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
          text: 'Part 1 updated',
          complete: true,
        };
      })();
      sinon.stub(AiAssistanceModel.StylingAgent.StylingAgent.prototype, 'run').returns(stubbedResponses);

      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void nextInput.props.onTextSubmit('Test streaming');

      nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);

      const lastMessage = nextInput.props.messages.at(-1);
      assert.exists(lastMessage);
      assert.strictEqual(
          lastMessage.entity,
          AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
      );
      const modelMessage = lastMessage as AiAssistancePanel.ChatMessage.ModelChatMessage;
      assert.lengthOf(modelMessage.parts, 1);

      const part1 = modelMessage.parts[0];
      assert.strictEqual(part1.type, 'answer');
      assert.strictEqual(
          (part1 as AiAssistancePanel.ChatMessage.AnswerPart).text,
          'Part 1 updated',
      );
    });
  });

  describe('tool call steps', () => {
    beforeEach(async () => {
      await enableAllFeatureAndSetting();
    });

    async function submitAndGetModelParts(responses: AsyncGenerator<AiAssistanceModel.AiAgent.ResponseData>):
        Promise<AiAssistancePanel.ChatMessage.ModelMessagePart[]> {
      sinon.stub(AiAssistanceModel.StylingAgent.StylingAgent.prototype, 'run').returns(responses);
      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      const input = await view.nextInput;
      assert(input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void input.props.onTextSubmit('test');

      const finalInput = await waitForLoadingToFinish(view);
      assert(finalInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      const lastMessage = finalInput.props.messages.at(-1);
      assert.exists(lastMessage);
      assert(lastMessage.entity === AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL);
      return lastMessage.parts;
    }

    function summarizeParts(parts: AiAssistancePanel.ChatMessage.ModelMessagePart[]): unknown[] {
      return parts.map(part => {
        switch (part.type) {
          case 'step':
            return {type: 'step', title: part.step.title, action: part.step.action, output: part.step.output};
          case 'answer':
            return {type: 'answer', text: part.text};
          case 'widget':
            return {type: 'widget'};
        }
      });
    }

    it('creates a step per callId when calls share one model response', async () => {
      const parts = await submitAndGetModelParts((async function*() {
        yield {type: AiAssistanceModel.AiAgent.ResponseType.USER_QUERY, query: 'test'};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.TITLE, title: 'Call A', callId: 'a'};
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'a()'},
          output: 'a-output',
          canceled: false,
          callId: 'a',
        };
        yield {type: AiAssistanceModel.AiAgent.ResponseType.TITLE, title: 'Call B', callId: 'b'};
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'b()'},
          output: 'b-output',
          canceled: false,
          callId: 'b',
        };
        yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.ANSWER, text: 'Done', complete: true};
      })());

      assert.deepEqual(summarizeParts(parts), [
        {type: 'step', title: 'Call A', action: {kind: 'call', code: 'a()'}, output: 'a-output'},
        {type: 'step', title: 'Call B', action: {kind: 'call', code: 'b()'}, output: 'b-output'},
        {type: 'answer', text: 'Done'},
      ]);
    });

    it('creates a step per model response for saved events without a callId', async () => {
      const parts = await submitAndGetModelParts((async function*() {
        yield {type: AiAssistanceModel.AiAgent.ResponseType.USER_QUERY, query: 'test'};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.TITLE, title: 'Call A'};
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'a()'},
          output: 'a-output',
          canceled: false,
        };
        yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.TITLE, title: 'Call B'};
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'b()'},
          output: 'b-output',
          canceled: false,
        };
        yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.ANSWER, text: 'Done', complete: true};
      })());

      assert.deepEqual(summarizeParts(parts), [
        {type: 'step', title: 'Call A', action: {kind: 'call', code: 'a()'}, output: 'a-output'},
        {type: 'step', title: 'Call B', action: {kind: 'call', code: 'b()'}, output: 'b-output'},
        {type: 'answer', text: 'Done'},
      ]);
    });

    it('keeps an earlier step unchanged while a later call in the same response waits for approval', async () => {
      stubPerformanceNow();
      const {promise: decision, resolve: confirm} = Promise.withResolvers<AiAssistanceModel.Tool.PermissionDecision>();
      sinon.stub(AiAssistanceModel.StylingAgent.StylingAgent.prototype, 'run').returns((async function*() {
        yield {type: AiAssistanceModel.AiAgent.ResponseType.USER_QUERY, query: 'test'};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.TITLE, title: 'Call A', callId: 'a'};
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'a()'},
          output: 'a-output',
          canceled: false,
          callId: 'a',
        };
        yield {type: AiAssistanceModel.AiAgent.ResponseType.TITLE, title: 'Call B', callId: 'b'};
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'b()'},
          canceled: false,
          callId: 'b',
        };
        yield {type: AiAssistanceModel.AiAgent.ResponseType.SIDE_EFFECT, description: null, confirm, callId: 'b'};
        await decision;
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'b()'},
          output: 'b-output',
          canceled: false,
          callId: 'b',
        };
        yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.ANSWER, text: 'Done', complete: true};
      })());
      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      const input = await view.nextInput;
      assert(input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void input.props.onTextSubmit('test');

      const sideEffectDialog = await waitForSideEffectDialog(view);
      assert.deepEqual(summarizeSteps(view.input), [
        {title: 'Call A', output: 'a-output', state: 'completed'},
        {title: 'Call B', output: undefined, state: 'needs_approval'},
      ]);

      approveSideEffect(sideEffectDialog, AiAssistanceModel.Tool.PermissionDecision.ALLOW_ONCE);
      const finalInput = await waitForLoadingToFinish(view);

      assert.deepEqual(summarizeSteps(finalInput), [
        {title: 'Call A', output: 'a-output', state: 'completed'},
        {title: 'Call B', output: 'b-output', state: 'completed'},
      ]);
    });

    it('stores the JavaScript action on the step awaiting approval', async () => {
      stubPerformanceNow();
      const {promise: decision, resolve: confirm} = Promise.withResolvers<AiAssistanceModel.Tool.PermissionDecision>();
      sinon.stub(AiAssistanceModel.StylingAgent.StylingAgent.prototype, 'run').returns((async function*() {
        yield {type: AiAssistanceModel.AiAgent.ResponseType.USER_QUERY, query: 'test'};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.TITLE, title: 'Call A', callId: 'a'};
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'javascript', code: 'document.title = "Hello";'},
          canceled: false,
          callId: 'a',
        };
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.SIDE_EFFECT,
          description: null,
          confirm,
          callId: 'a',
        };
        await decision;
        yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.ANSWER, text: 'Done', complete: true};
      })());
      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      const input = await view.nextInput;
      assert(input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void input.props.onTextSubmit('test');

      await waitForSideEffectDialog(view);

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      const lastMessage = view.input.props.messages.at(-1);
      assert.exists(lastMessage);
      assert(lastMessage.entity === AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL);
      const stepPart = lastMessage.parts.find(part => part.type === 'step');
      assert.strictEqual(stepPart?.type, 'step');
      assert.strictEqual(stepPart?.step.state.type, 'needs_approval');
      assert.deepEqual(stepPart?.step.action, {kind: 'javascript', code: 'document.title = "Hello";'});
    });

    function createLighthouseReportWidget(fetchTime: string): AiAssistanceModel.AiAgent.LighthouseReportAiWidget {
      const emptyCategory =
          (id: string, title: string):
              AiAssistanceModel.AiAgent.LighthouseReportAiWidget['data']['report']['categories']['accessibility'] => ({
            id,
            title,
            score: 0.8,
            manualDescription: '',
            auditRefs: [],
          });
      const report: LighthouseModel.ReporterTypes.ReportJSON = {
        lighthouseVersion: '12.0.0',
        userAgent: 'test',
        fetchTime,
        timing: {total: 100},
        finalDisplayedUrl: 'https://example.com',
        artifacts: {Trace: {traceEvents: []}},
        audits: {},
        categories: {
          accessibility: emptyCategory('accessibility', 'Accessibility'),
          performance: emptyCategory('performance', 'Performance'),
          'best-practices': emptyCategory('best-practices', 'Best Practices'),
          seo: emptyCategory('seo', 'SEO'),
          'agentic-browsing': emptyCategory('agentic-browsing', 'Agentic Browsing'),
        },
        categoryGroups: {},
      };
      LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance().registerReportOrigin(
          report, SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));
      return {
        name: 'LIGHTHOUSE_REPORT',
        data: {
          report,
        },
      };
    }

    it('supersedes matching context widgets on earlier context steps within the same turn while preserving unrelated context widgets',
       async () => {
         const reportWidgetA = createLighthouseReportWidget('2026-03-12T10:00:00.000Z');
         const reportWidgetB = createLighthouseReportWidget('2026-03-12T10:05:00.000Z');
         const reportWidgetC = createLighthouseReportWidget('2026-03-12T10:10:00.000Z');
         const storageWidget: AiAssistanceModel.AiAgent.StorageBreakdownAiWidget = {
           name: 'STORAGE_BREAKDOWN',
           data: {
             totalUsageBytes: 100,
             totalQuotaBytes: 1000,
             usageBreakdown: [],
           },
         };
         const lighthouseContextB =
             new AiAssistanceModel.LighthouseContext.LighthouseContext(reportWidgetB.data.report);
         const lighthouseContextC =
             new AiAssistanceModel.LighthouseContext.LighthouseContext(reportWidgetC.data.report);

         const parts = await submitAndGetModelParts((async function*() {
           yield {type: AiAssistanceModel.AiAgent.ResponseType.USER_QUERY, query: 'rerun lighthouse'};
           yield {
             type: AiAssistanceModel.AiAgent.ResponseType.CONTEXT,
             details: [{title: 'Initial context', text: 'Report A and storage'}],
             widgets: [reportWidgetA, storageWidget],
           };
           yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
           yield {
             type: AiAssistanceModel.AiAgent.ResponseType.TITLE,
             title: 'Running Lighthouse audits: accessibility (snapshot)',
             callId: 'lh-1',
           };
           yield {
             type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
             action: {kind: 'call', code: 'runLighthouse(\'accessibility\', \'snapshot\')'},
             canceled: false,
             callId: 'lh-1',
           };
           yield {
             type: AiAssistanceModel.AiAgent.ResponseType.CONTEXT_CHANGE,
             context: lighthouseContextB,
             description: 'Lighthouse audit completed',
             toolName: 'runLighthouse',
           };
           yield {
             type: AiAssistanceModel.AiAgent.ResponseType.CONTEXT,
             details: [{title: 'Lighthouse report', text: 'Report B'}],
             widgets: [reportWidgetB],
           };
           yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
           yield {
             type: AiAssistanceModel.AiAgent.ResponseType.TITLE,
             title: 'Running Lighthouse audits: accessibility (navigation)',
             callId: 'lh-2',
           };
           yield {
             type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
             action: {kind: 'call', code: 'runLighthouse(\'accessibility\', \'navigation\')'},
             canceled: false,
             callId: 'lh-2',
           };
           yield {
             type: AiAssistanceModel.AiAgent.ResponseType.CONTEXT_CHANGE,
             context: lighthouseContextC,
             description: 'Lighthouse audit completed',
             toolName: 'runLighthouse',
           };
           yield {
             type: AiAssistanceModel.AiAgent.ResponseType.CONTEXT,
             details: [{title: 'Lighthouse report', text: 'Report C'}],
             widgets: [reportWidgetC],
           };
           yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
           yield {type: AiAssistanceModel.AiAgent.ResponseType.ANSWER, text: 'Done', complete: true};
         })());

         const stepParts = parts.filter((part): part is AiAssistancePanel.ChatMessage.StepPart => part.type === 'step');
         assert.lengthOf(stepParts, 5);
         // First context step retains its non-matching STORAGE_BREAKDOWN widget while its LIGHTHOUSE_REPORT widget is removed.
         assert.deepEqual(stepParts[0].step.widgets, [storageWidget]);
         assert.deepEqual(stepParts[0].step.contextDetails, [{title: 'Initial context', text: 'Report A and storage'}]);
         // Second context step had only a LIGHTHOUSE_REPORT widget, so its widgets property becomes undefined when superseded by Report C.
         assert.isUndefined(stepParts[2].step.widgets);
         assert.deepEqual(stepParts[2].step.contextDetails, [{title: 'Lighthouse report', text: 'Report B'}]);
         // Final context step retains the latest LIGHTHOUSE_REPORT widget (Report C).
         assert.deepEqual(stepParts[4].step.widgets, [reportWidgetC]);
       });

    it('preserves context widgets on previous turns when a subsequent turn supersedes its pre-tool context widget',
       async () => {
         const reportWidgetA = createLighthouseReportWidget('2026-03-12T10:00:00.000Z');
         const reportWidgetB = createLighthouseReportWidget('2026-03-12T10:05:00.000Z');
         const lighthouseContextB =
             new AiAssistanceModel.LighthouseContext.LighthouseContext(reportWidgetB.data.report);

         const runStub = sinon.stub(AiAssistanceModel.StylingAgent.StylingAgent.prototype, 'run');
         runStub.onFirstCall().returns((async function*() {
           yield {
             type: AiAssistanceModel.AiAgent.ResponseType.CONTEXT,
             details: [{title: 'Lighthouse report', text: 'Report A'}],
             widgets: [reportWidgetA],
           };
           yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
           yield {type: AiAssistanceModel.AiAgent.ResponseType.ANSWER, text: 'Turn 1 answer', complete: true};
         })());
         runStub.onSecondCall().returns((async function*() {
           yield {
             type: AiAssistanceModel.AiAgent.ResponseType.CONTEXT,
             details: [{title: 'Lighthouse report', text: 'Report A'}],
             widgets: [reportWidgetA],
           };
           yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
           yield {
             type: AiAssistanceModel.AiAgent.ResponseType.CONTEXT_CHANGE,
             context: lighthouseContextB,
             description: 'Lighthouse audit completed',
             toolName: 'runLighthouse',
           };
         })());
         runStub.onThirdCall().returns((async function*() {
           yield {
             type: AiAssistanceModel.AiAgent.ResponseType.CONTEXT,
             details: [{title: 'Lighthouse report', text: 'Report B'}],
             widgets: [reportWidgetB],
           };
           yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
           yield {type: AiAssistanceModel.AiAgent.ResponseType.ANSWER, text: 'Turn 2 answer', complete: true};
         })());

         const {panel, view} = await createAiAssistancePanel();
         void panel.handleAction('freestyler.elements-floating-button');
         const turn1Input = await view.nextInput;
         assert(turn1Input.state === AiAssistancePanel.ViewState.CHAT_VIEW);

         void turn1Input.props.onTextSubmit('turn 1');
         const turn1Done = await waitForLoadingToFinish(view);
         assert(turn1Done.state === AiAssistancePanel.ViewState.CHAT_VIEW);

         void turn1Done.props.onTextSubmit('turn 2');
         const turn2Done = await waitForLoadingToFinish(view);
         assert(turn2Done.state === AiAssistancePanel.ViewState.CHAT_VIEW);

         const modelMessages = turn2Done.props.messages.filter(
             (msg): msg is AiAssistancePanel.ChatMessage.ModelChatMessage =>
                 msg.entity === AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
         );
         assert.lengthOf(modelMessages, 2);

         const turn1Steps = modelMessages[0].parts.filter(
             (part): part is AiAssistancePanel.ChatMessage.StepPart => part.type === 'step',
         );
         assert.lengthOf(turn1Steps, 1);
         assert.deepEqual(turn1Steps[0].step.widgets, [reportWidgetA]);

         const turn2Steps = modelMessages[1].parts.filter(
             (part): part is AiAssistancePanel.ChatMessage.StepPart => part.type === 'step',
         );
         assert.lengthOf(turn2Steps, 3);
         assert.isUndefined(turn2Steps[0].step.widgets);
         assert.deepEqual(turn2Steps[2].step.widgets, [reportWidgetB]);
       });
  });

  describe('permission prompt input protection', () => {
    beforeEach(async () => {
      await enableAllFeatureAndSetting();
      stubPerformanceNow(0);
    });

    it('honors REJECT immediately', async () => {
      const {promise: decision, resolve: confirmResolver} =
          Promise.withResolvers<AiAssistanceModel.Tool.PermissionDecision>();
      const confirm = sinon.spy((decision: AiAssistanceModel.Tool.PermissionDecision) => {
        confirmResolver(decision);
      });
      sinon.stub(AiAssistanceModel.StylingAgent.StylingAgent.prototype, 'run').returns((async function*() {
        yield {type: AiAssistanceModel.AiAgent.ResponseType.USER_QUERY, query: 'test'};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.TITLE, title: 'Call A', callId: 'a'};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.SIDE_EFFECT, description: null, confirm, callId: 'a'};
        await decision;
        yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.ANSWER, text: 'Done', complete: true};
      })());
      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      const input = await view.nextInput;
      assert(input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void input.props.onTextSubmit('test');
      const sideEffectDialog = await waitForSideEffectDialog(view);

      sideEffectDialog.onAnswer(AiAssistanceModel.Tool.PermissionDecision.REJECT);

      sinon.assert.calledOnceWithExactly(confirm, AiAssistanceModel.Tool.PermissionDecision.REJECT);
    });

    it('ignores approvals within 500 ms of each prompt in one model response', async () => {
      const {promise: decisionA, resolve: confirmResolverA} =
          Promise.withResolvers<AiAssistanceModel.Tool.PermissionDecision>();
      const confirmA = sinon.spy((decision: AiAssistanceModel.Tool.PermissionDecision) => {
        confirmResolverA(decision);
      });
      const {promise: decisionB, resolve: confirmResolverB} =
          Promise.withResolvers<AiAssistanceModel.Tool.PermissionDecision>();
      const confirmB = sinon.spy((decision: AiAssistanceModel.Tool.PermissionDecision) => {
        confirmResolverB(decision);
      });

      sinon.stub(AiAssistanceModel.StylingAgent.StylingAgent.prototype, 'run').returns((async function*() {
        yield {type: AiAssistanceModel.AiAgent.ResponseType.USER_QUERY, query: 'test'};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.TITLE, title: 'Call A', callId: 'a'};
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.SIDE_EFFECT,
          description: null,
          confirm: confirmA,
          callId: 'a',
        };
        await decisionA;
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'a()'},
          output: 'a-output',
          canceled: false,
          callId: 'a',
        };
        yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.TITLE, title: 'Call B', callId: 'b'};
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.SIDE_EFFECT,
          description: null,
          confirm: confirmB,
          callId: 'b',
        };
        await decisionB;
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.ACTION,
          action: {kind: 'call', code: 'b()'},
          output: 'b-output',
          canceled: false,
          callId: 'b',
        };
        yield {type: AiAssistanceModel.AiAgent.ResponseType.QUERYING};
        yield {type: AiAssistanceModel.AiAgent.ResponseType.ANSWER, text: 'Done', complete: true};
      })());

      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');
      const input = await view.nextInput;
      assert(input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      void input.props.onTextSubmit('test');

      const dialogA = await waitForSideEffectDialog(view);
      approveSideEffect(dialogA, AiAssistanceModel.Tool.PermissionDecision.ALLOW_ONCE);
      sinon.assert.calledOnceWithExactly(confirmA, AiAssistanceModel.Tool.PermissionDecision.ALLOW_ONCE);

      const dialogB = await waitForSideEffectDialog(view);
      // An approval that arrives just inside prompt B's 500 ms window is ignored.
      now += 499;
      dialogB.onAnswer(AiAssistanceModel.Tool.PermissionDecision.ALLOW_ONCE);
      sinon.assert.notCalled(confirmB);

      assert.deepEqual(summarizeSteps(view.input), [
        {title: 'Call A', output: 'a-output', state: 'completed'},
        {title: 'Call B', output: undefined, state: 'needs_approval'},
      ]);

      // Approving prompt B after its protection window elapses succeeds.
      approveSideEffect(dialogB, AiAssistanceModel.Tool.PermissionDecision.ALLOW_ONCE);
      sinon.assert.calledOnceWithExactly(confirmB, AiAssistanceModel.Tool.PermissionDecision.ALLOW_ONCE);

      const finalInput = await waitForLoadingToFinish(view);
      assert.deepEqual(summarizeSteps(finalInput), [
        {title: 'Call A', output: 'a-output', state: 'completed'},
        {title: 'Call B', output: 'b-output', state: 'completed'},
      ]);
    });
  });

  describe('Walkthrough', () => {
    function assertChatViewState(
        input: AiAssistancePanel.ViewInput,
        ): asserts input is AiAssistancePanel.ViewInput&{
      state: AiAssistancePanel.ViewState.CHAT_VIEW,
    }
    {
      assert.strictEqual(input.state, AiAssistancePanel.ViewState.CHAT_VIEW);
    }

    beforeEach(async () => {
      await enableAllFeatureAndSetting();
    });

    it('should open walkthrough when onOpenWalkthrough is called', async () => {
      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([
          [
            {
              explanation: 'test',
              metadata: {
                rpcGlobalId: 123,
              },
            },
          ],
        ]),
      });

      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assertChatViewState(nextInput);
      void nextInput.props.onTextSubmit('test');

      nextInput = await view.nextInput;  // User message

      // Drain updates until loading is done
      while (nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW && nextInput.props.isLoading) {
        nextInput = await view.nextInput;
      }

      assertChatViewState(nextInput);
      assert.isFalse(nextInput.props.walkthrough.isExpanded);
      const lastMessage = nextInput.props.messages.at(
                              -1,
                              ) as AiAssistancePanel.ChatMessage.ModelChatMessage;
      nextInput.props.walkthrough.onToggle(true, lastMessage);

      nextInput = await view.nextInput;
      assertChatViewState(nextInput);
      assert.isTrue(nextInput.props.walkthrough.isExpanded);
    });

    it('should open walkthrough for the specific message when onOpenWalkthrough is called with a message', async () => {
      const runStub = sinon.stub(
          AiAssistanceModel.StylingAgent.StylingAgent.prototype,
          'run',
      );
      runStub.callsFake(async function*(initialQuery) {
        yield {
          type: AiAssistanceModel.AiAgent.ResponseType.USER_QUERY,
          query: initialQuery,
        };
        if (initialQuery === 'test 1') {
          yield {
            type: AiAssistanceModel.AiAgent.ResponseType.THOUGHT,
            thought: 'step 1',
            rpcId: 1,
          };
          yield {
            type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
            text: 'answer 1',
            rpcId: 1,
            complete: true,
          };
        } else if (initialQuery === 'test 2') {
          yield {
            type: AiAssistanceModel.AiAgent.ResponseType.THOUGHT,
            thought: 'step 2',
            rpcId: 2,
          };
          yield {
            type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
            text: 'answer 2',
            rpcId: 2,
            complete: true,
          };
        }
      });

      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('freestyler.elements-floating-button');

      // 1. Send first message
      let nextInput = await view.nextInput;
      assertChatViewState(nextInput);
      void nextInput.props.onTextSubmit('test 1');
      nextInput = await view.nextInput;  // User message

      while (nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW && nextInput.props.isLoading) {
        nextInput = await view.nextInput;
      }

      // 2. Send second message
      assertChatViewState(nextInput);
      void nextInput.props.onTextSubmit('test 2');
      nextInput = await view.nextInput;  // User message
      while (nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW && nextInput.props.isLoading) {
        nextInput = await view.nextInput;
      }

      // 3. Get messages
      assertChatViewState(nextInput);
      const modelMessages = nextInput.props.messages.filter(
          m => m.entity === AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL && m.parts.length > 0,
      );
      assert.lengthOf(modelMessages, 2);
      const [msg1, msg2] = modelMessages as AiAssistancePanel.ChatMessage.ModelChatMessage[];

      // 4. Open walkthrough for first message
      nextInput.props.walkthrough.onOpen(msg1);
      nextInput = await view.nextInput;
      assertChatViewState(nextInput);
      assert.isTrue(nextInput.props.walkthrough.isExpanded);
      // Verify steps match msg1
      const msg1Steps = nextInput.props.walkthrough.activeSidebarMessage?.parts
                            .filter(
                                (p): p is AiAssistancePanel.ChatMessage.StepPart => p.type === 'step',
                                )
                            .map(p => p.step) ??
          [];
      assert.strictEqual(msg1Steps.at(0)?.thought, 'step 1');

      // 5. Open walkthrough for second message
      nextInput.props.walkthrough.onOpen(msg2);
      nextInput = await view.nextInput;
      assertChatViewState(nextInput);
      assert.isTrue(nextInput.props.walkthrough.isExpanded);
      // Verify steps match msg2
      const msg2Steps = nextInput.props.walkthrough.activeSidebarMessage?.parts
                            .filter(
                                (p): p is AiAssistancePanel.ChatMessage.StepPart => p.type === 'step',
                                )
                            .map(p => p.step) ??
          [];
      assert.strictEqual(msg2Steps.at(0)?.thought, 'step 2');
    });

    it('should automatically swap the walkthrough to the new message if the walkthrough is already expanded in the sidebar',
       async () => {
         const runStub = sinon.stub(
             AiAssistanceModel.StylingAgent.StylingAgent.prototype,
             'run',
         );
         runStub.callsFake(async function*(initialQuery) {
           yield {
             type: AiAssistanceModel.AiAgent.ResponseType.USER_QUERY,
             query: initialQuery,
           };
           yield {
             type: AiAssistanceModel.AiAgent.ResponseType.ANSWER,
             text: 'answer',
             complete: true,
           };
         });

         const {panel, view} = await createAiAssistancePanel();
         void panel.handleAction('freestyler.elements-floating-button');

         // 1. Send first message and open walkthrough
         let nextInput = await view.nextInput;
         assertChatViewState(nextInput);
         void nextInput.props.onTextSubmit('test 1');

         // Wait for it to finish loading
         nextInput = await view.nextInput;  // User message
         while (nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW && nextInput.props.isLoading) {
           nextInput = await view.nextInput;
         }

         // Open walkthrough
         assertChatViewState(nextInput);
         const msg1 = nextInput.props.messages.at(
                          -1,
                          ) as AiAssistancePanel.ChatMessage.ModelChatMessage;
         nextInput.props.walkthrough.onOpen(msg1);

         nextInput = await view.nextInput;
         assertChatViewState(nextInput);
         assert.isTrue(nextInput.props.walkthrough.isExpanded);

         // 2. Send second message
         void nextInput.props.onTextSubmit('test 2');

         // The USER_QUERY response should trigger the walkthrough swap
         nextInput = await view.nextInput;  // User message

         // Verify that after the user message is added, the walkthrough.activeSidebarMessage
         // has been updated to the second model message.
         assertChatViewState(nextInput);
         const modelMessages = nextInput.props.messages.filter(
             m => m.entity === AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
         );
         const msg2 = modelMessages.at(
                          -1,
                          ) as AiAssistancePanel.ChatMessage.ModelChatMessage;

         // Verify the walkthrough is still expanded and the active message is the second message
         assert.strictEqual(
             nextInput.props.walkthrough.activeSidebarMessage,
             msg2,
         );
         assert.isTrue(nextInput.props.walkthrough.isExpanded);
       });

    describe('Responsiveness', () => {
      it('should maintain expanded walkthroughs when resizing from wide to narrow', async () => {
        const {panel, view} = await createAiAssistancePanel({
          aidaClient: mockAidaClient([[{explanation: 'test'}]]),
        });
        void panel.handleAction('freestyler.elements-floating-button');

        // Start in wide mode
        const offsetWidthStub = sinon.stub(panel.contentElement, 'offsetWidth').get(() => 1000);
        panel.onResize();
        let nextInput = await view.nextInput;
        assertChatViewState(nextInput);
        assert.isFalse(nextInput.props.walkthrough.isInlined);

        void nextInput.props.onTextSubmit('test');
        nextInput = await view.nextInput;  // User message
        while (nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW && nextInput.props.isLoading) {
          nextInput = await view.nextInput;
        }

        assertChatViewState(nextInput);
        const msg = nextInput.props.messages.at(
                        -1,
                        ) as AiAssistancePanel.ChatMessage.ModelChatMessage;
        nextInput.props.walkthrough.onOpen(msg);
        nextInput = await view.nextInput;
        assertChatViewState(nextInput);
        assert.isTrue(nextInput.props.walkthrough.isExpanded);
        assert.strictEqual(
            nextInput.props.walkthrough.activeSidebarMessage,
            msg,
        );

        // Resize to narrow
        offsetWidthStub.restore();
        sinon.stub(panel.contentElement, 'offsetWidth').get(() => 600);
        panel.onResize();
        nextInput = await view.nextInput;

        assertChatViewState(nextInput);
        assert.isTrue(nextInput.props.walkthrough.isInlined);
        assert.deepEqual(nextInput.props.walkthrough.inlineExpandedMessages, [
          msg,
        ]);
      });

      it('should expand the last opened walkthrough when resizing from narrow to wide', async () => {
        const {panel, view} = await createAiAssistancePanel({
          aidaClient: mockAidaClient([
            [{explanation: 'test 1'}],
            [{explanation: 'test 2'}],
          ]),
        });

        // Start in narrow mode
        const offsetWidthStub = sinon.stub(panel.contentElement, 'offsetWidth').get(() => 600);
        panel.onResize();
        void panel.handleAction('freestyler.elements-floating-button');
        let nextInput = await view.nextInput;
        assertChatViewState(nextInput);
        assert.isTrue(nextInput.props.walkthrough.isInlined);

        // Send 2 messages
        void nextInput.props.onTextSubmit('test 1');
        nextInput = await view.nextInput;  // User 1
        while (nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW && nextInput.props.isLoading) {
          nextInput = await view.nextInput;
        }
        assertChatViewState(nextInput);
        const msg1 = nextInput.props.messages.at(
                         -1,
                         ) as AiAssistancePanel.ChatMessage.ModelChatMessage;

        void nextInput.props.onTextSubmit('test 2');
        nextInput = await view.nextInput;  // User 2
        while (nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW && nextInput.props.isLoading) {
          nextInput = await view.nextInput;
        }
        assertChatViewState(nextInput);
        const msg2 = nextInput.props.messages.at(
                         -1,
                         ) as AiAssistancePanel.ChatMessage.ModelChatMessage;

        // Expand both
        nextInput.props.walkthrough.onToggle(true, msg1);
        nextInput = await view.nextInput;
        assertChatViewState(nextInput);
        nextInput.props.walkthrough.onToggle(true, msg2);
        nextInput = await view.nextInput;

        assertChatViewState(nextInput);
        assert.isTrue(nextInput.props.walkthrough.isInlined);
        assert.deepEqual(nextInput.props.walkthrough.inlineExpandedMessages, [
          msg1,
          msg2,
        ]);

        // Resize to wide
        offsetWidthStub.restore();
        sinon.stub(panel.contentElement, 'offsetWidth').get(() => 1000);
        panel.onResize();
        nextInput = await view.nextInput;

        assertChatViewState(nextInput);
        assert.isFalse(nextInput.props.walkthrough.isInlined);
        assert.isTrue(nextInput.props.walkthrough.isExpanded);
        assert.strictEqual(
            nextInput.props.walkthrough.activeSidebarMessage,
            msg2,
        );
      });
    });

    it('resets walkthrough state when history is deleted', async () => {
      const {panel, view} = await createAiAssistancePanel({
        aidaClient: mockAidaClient([[{explanation: 'test'}]]),
      });

      void panel.handleAction('freestyler.elements-floating-button');
      let nextInput = await view.nextInput;
      assertChatViewState(nextInput);

      void nextInput.props.onTextSubmit('test');
      nextInput = await view.nextInput;
      while (nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW && nextInput.props.isLoading) {
        nextInput = await view.nextInput;
      }
      assertChatViewState(nextInput);
      const modelMessage = nextInput.props.messages.at(-1);
      assert.exists(modelMessage);
      assert(modelMessage.entity === AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL);

      nextInput.props.walkthrough.onOpen(modelMessage);
      nextInput = await view.nextInput;
      assertChatViewState(nextInput);
      assert.isTrue(nextInput.props.walkthrough.isExpanded);

      await AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance().deleteAll();
      await panel.updateComplete;

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.isFalse(view.input.props.walkthrough.isExpanded);
      assert.isNull(view.input.props.walkthrough.activeSidebarMessage);
      assert.isEmpty(view.input.props.walkthrough.inlineExpandedMessages);
    });
  });

  describe('multimodal input gating', () => {
    beforeEach(async () => {
      await enableAllFeatureAndSetting();
    });

    const v2GatingCases = [
      {
        title: 'disables multimodal input in V2 default first-run config without multimodal flags',
        devToolsFreestyler: undefined,
        expectedMultimodalInputEnabled: false,
        expectedUploadImageInputEnabled: false,
      },
      {
        title: 'disables multimodal input in V2 when upload flag is set without base multimodal flag',
        devToolsFreestyler: {
          enabled: true,
          multimodal: false,
          multimodalUploadInput: true,
        },
        expectedMultimodalInputEnabled: false,
        expectedUploadImageInputEnabled: false,
      },
      {
        title: 'enables screenshot input only in V2 when upload flag is disabled and no element is selected',
        devToolsFreestyler: {
          enabled: true,
          multimodal: true,
          multimodalUploadInput: false,
        },
        expectedMultimodalInputEnabled: true,
        expectedUploadImageInputEnabled: false,
      },
    ];

    for (const {
           title,
           devToolsFreestyler,
           expectedMultimodalInputEnabled,
           expectedUploadImageInputEnabled,
         } of v2GatingCases) {
      it(title, async () => {
        viewManagerIsViewVisibleStub.returns(false);
        updateHostConfig({
          devToolsAiV2Architecture: {enabled: true},
          devToolsFreestyler,
        });

        const {view} = await createAiAssistancePanel();

        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.strictEqual(view.input.props.conversationType, AiAssistanceModel.AiHistoryStorage.ConversationType.NONE);
        assert.strictEqual(view.input.props.multimodalInputEnabled, expectedMultimodalInputEnabled);
        assert.strictEqual(view.input.props.uploadImageInputEnabled, expectedUploadImageInputEnabled);
      });
    }

    it('enables screenshot and upload input in V2 without selected element and on non-styling context', async () => {
      viewManagerIsViewVisibleStub.returns(false);
      updateHostConfig({
        devToolsAiV2Architecture: {enabled: true},
        devToolsFreestyler: {
          enabled: true,
          multimodal: true,
          multimodalUploadInput: true,
        },
      });

      const {view} = await createAiAssistancePanel();

      assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.strictEqual(view.input.props.conversationType, AiAssistanceModel.AiHistoryStorage.ConversationType.NONE);
      assert.isTrue(view.input.props.multimodalInputEnabled);
      assert.isTrue(view.input.props.uploadImageInputEnabled);

      viewManagerIsViewVisibleStub.callsFake(viewName => viewName === 'network');
      const networkRequest = createNetworkRequest({
        url: urlString`https://example.com`,
        documentURL: urlString`https://example.com`,
      });
      UI.Context.Context.instance().setFlavor(SDK.NetworkRequest.NetworkRequest, networkRequest);

      const nextInput = await view.nextInput;
      assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.strictEqual(nextInput.props.conversationType, AiAssistanceModel.AiHistoryStorage.ConversationType.NETWORK);
      assert.isTrue(nextInput.props.multimodalInputEnabled);
      assert.isTrue(nextInput.props.uploadImageInputEnabled);
    });

    it('preserves V1 gating for non-styling versus styling conversations', async () => {
      updateHostConfig({
        devToolsAiV2Architecture: {enabled: false},
        devToolsFreestyler: {
          enabled: true,
          multimodal: true,
          multimodalUploadInput: true,
        },
      });

      const {panel, view} = await createAiAssistancePanel();
      void panel.handleAction('drjones.network-floating-button');

      const networkInput = await view.nextInput;
      assert(networkInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.strictEqual(
          networkInput.props.conversationType,
          AiAssistanceModel.AiHistoryStorage.ConversationType.NETWORK,
      );
      assert.isFalse(networkInput.props.multimodalInputEnabled);
      assert.isFalse(networkInput.props.uploadImageInputEnabled);

      void panel.handleAction('freestyler.elements-floating-button');

      const stylingInput = await view.nextInput;
      assert(stylingInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
      assert.strictEqual(
          stylingInput.props.conversationType,
          AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING,
      );
      assert.isTrue(stylingInput.props.multimodalInputEnabled);
      assert.isTrue(stylingInput.props.uploadImageInputEnabled);
    });

    const imageInput = {
      inlineData: {data: 'imageinputbytes', mimeType: 'image/jpeg'},
    };
    const uploadDisabledSubmitCases = [
      {
        title: 'drops uploaded image on submit when multimodalUploadInput is disabled',
        inputType: AiAssistanceModel.AiAgent.MultimodalInputType.UPLOADED_IMAGE,
        expectedAnswer: 'Answer without uploaded image',
        expectedMessageImageInput: undefined,
        expectedHasInlineDataPart: false,
      },
      {
        title: 'includes screenshot on submit when multimodalUploadInput is disabled',
        inputType: AiAssistanceModel.AiAgent.MultimodalInputType.SCREENSHOT,
        expectedAnswer: 'Answer with screenshot',
        expectedMessageImageInput: imageInput,
        expectedHasInlineDataPart: true,
      },
    ];

    for (const {
           title,
           inputType,
           expectedAnswer,
           expectedMessageImageInput,
           expectedHasInlineDataPart,
         } of uploadDisabledSubmitCases) {
      it(title, async () => {
        viewManagerIsViewVisibleStub.returns(false);
        updateHostConfig({
          devToolsAiV2Architecture: {enabled: true},
          devToolsFreestyler: {
            enabled: true,
            multimodal: true,
            multimodalUploadInput: false,
          },
        });
        const aidaClient = mockAidaClient([
          [{explanation: expectedAnswer}],
        ]);
        const {view} = await createAiAssistancePanel({aidaClient});

        assert(view.input.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        void view.input.props.onTextSubmit(
            'question',
            imageInput,
            inputType,
        );

        const nextInput = await waitForLoadingToFinish(view);
        assert(nextInput.state === AiAssistancePanel.ViewState.CHAT_VIEW);
        assert.deepEqual(nextInput.props.messages.map(stripId), [
          {
            entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
            text: 'question',
            imageInput: expectedMessageImageInput,
          },
          {
            parts: [
              {
                type: 'answer',
                text: expectedAnswer,
              },
            ],
            entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
            rpcId: undefined,
          },
        ]);
        const request = aidaClient.doConversation.getCall(0).args[0];
        assert.isOk(request.current_message);
        assert.strictEqual(
            request.current_message.parts.some(part => 'inlineData' in part),
            expectedHasInlineDataPart,
        );
      });
    }
  });
});

describe('AiAssistancePanel.ActionDelegate', () => {
  before(async () => {
    await initializeGlobalVars();
  });

  after(async () => {
    await deinitializeGlobalVars();
  });

  beforeEach(async () => {
    UI.ViewManager.ViewManager.instance({forceNew: true});
    UI.InspectorView.InspectorView.instance({forceNew: true});
  });

  it('should set drawer size to 25% of total size if it\'s less than that size', async () => {
    const totalSizeStub = 400;
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'view').returns(sinon.createStubInstance(UI.View.SimpleView));
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView');
    sinon.stub(UI.InspectorView.InspectorView.instance(), 'totalSize').returns(totalSizeStub);
    sinon.stub(UI.InspectorView.InspectorView.instance(), 'drawerSize').returns(10);
    const setDrawerSizeCall = expectCall(
        sinon.stub(UI.InspectorView.InspectorView.instance(), 'setDrawerSize'),
    );

    const actionDelegate = new AiAssistancePanel.ActionDelegate();
    actionDelegate.handleAction(
        UI.Context.Context.instance(),
        'freestyler.elements-floating-button',
    );

    const [size] = await setDrawerSizeCall;
    assert.strictEqual(size, totalSizeStub / 4);
  });
});

describe('view', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();

  const baseToolbarInput = {
    onNewChatClick: () => {},
    populateHistoryMenu: () => {},
    onDeleteClick: () => {},
    onExportConversationClick: () => {},
    onHelpClick: () => {},
    onSettingsClick: () => {},
    showChatActions: false,
    showActiveConversationActions: false,
    isLoading: false,
  };

  function createPanelContainer(): UI.Widget.VBox {
    const panel = new UI.Widget.VBox();
    panel.element.classList.add('panel', 'freestyler');
    renderElementIntoDOM(panel, {includeCommonStyles: true, width: 600, height: 400});
    if (panel.element.parentElement) {
      panel.element.parentElement.style.position = 'relative';
    }
    return panel;
  }

  it('renders toolbar and fill-panel disabled view', async () => {
    const panel = createPanelContainer();

    AiAssistancePanel.defaultView(
        {
          ...baseToolbarInput,
          state: AiAssistancePanel.ViewState.DISABLED_VIEW,
          props: {
            aidaAvailability: Host.AidaClient.AidaAccessPreconditions.NO_ACCOUNT_EMAIL,
          },
        },
        {},
        panel.contentElement,
    );

    await UI.Widget.Widget.flushPendingUpdatesForTesting();
    await doubleRaf();
    await assertScreenshot('ai_assistance/ai_assistance_panel_disabled.png');
  });

  it('renders toolbar, chat view, and walkthrough sidebar in split view', async () => {
    const panel = createPanelContainer();

    const userMessage: AiAssistancePanel.ChatMessage.UserChatMessage = {
      entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.USER,
      id: 'user-1',
      text: 'Why is this element centered?',
    };
    const modelMessage: AiAssistancePanel.ChatMessage.ModelChatMessage = {
      entity: AiAssistancePanel.ChatMessage.ChatMessageEntity.MODEL,
      id: 'model-1',
      parts: [
        {
          type: 'step',
          step: {
            state: {type: 'completed'},
            title: 'Inspecting computed styles',
            thought: 'Checking flex alignment properties.',
          },
        },
        {
          type: 'answer',
          text: 'The container uses flex centering.',
        },
      ],
    };

    AiAssistancePanel.defaultView(
        {
          ...baseToolbarInput,
          showChatActions: true,
          showActiveConversationActions: true,
          state: AiAssistancePanel.ViewState.CHAT_VIEW,
          props: {
            onTextSubmit: () => true,
            onInspectElementClick: () => {},
            onFeedbackSubmit: () => {},
            onCancelClick: () => {},
            onContextClick: () => {},
            onNewConversation: () => {},
            onCopyResponseClick: () => {},
            onContextRemoved: null,
            onContextAdd: null,
            conversationMarkdown: '',
            onExportConversation: null,
            inspectElementToggled: false,
            messages: [userMessage, modelMessage],
            context: null,
            isContextSelected: false,
            canShowFreeFormFeedback: false,
            isLoading: false,
            conversationType: AiAssistanceModel.AiHistoryStorage.ConversationType.NONE,
            isReadOnly: false,
            blockedByCrossOrigin: false,
            isTextInputDisabled: false,
            emptyStateSuggestions: [],
            inputPlaceholder: i18n.i18n.lockedString('Ask AI Assistance'),
            disclaimerText: i18n.i18n.lockedString('Experimental AI feature'),
            textInputValue: '',
            onTextChange: () => {},
            markdownRenderer: new AiAssistancePanel.MarkdownRendererWithCodeBlock(),
            generateConversationSummary: async () => '',
            walkthrough: {
              onOpen: () => {},
              onToggle: () => {},
              isExpanded: true,
              isInlined: false,
              activeSidebarMessage: modelMessage,
              inlineExpandedMessages: [],
            },
          },
        },
        {},
        panel.contentElement,
    );

    await UI.Widget.Widget.flushPendingUpdatesForTesting();
    await doubleRaf();
    await assertScreenshot('ai_assistance/ai_assistance_panel_chat_walkthrough.png');
  });
});
