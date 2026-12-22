// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../core/common/common.js';
import * as Host from '../../../core/host/host.js';
import * as Platform from '../../../core/platform/platform.js';
import * as SDK from '../../../core/sdk/sdk.js';
import * as TextUtils from '../../../core/text_utils/text_utils.js';
import type * as Protocol from '../../../generated/protocol.js';
import * as AIAssistanceModel from '../../../models/ai_assistance/ai_assistance.js';
import * as LighthouseModel from '../../../models/lighthouse/lighthouse.js';
import * as Workspace from '../../../models/workspace/workspace.js';
import {
  assertScreenshot,
  doubleRaf,
  querySelectorErrorOnMissing,
  renderElementIntoDOM,
} from '../../../testing/DOMHelpers.js';
import {updateHostConfig, waitFor} from '../../../testing/EnvironmentHelpers.js';
import {expectCall} from '../../../testing/ExpectStubCall.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {createNetworkRequest} from '../../../testing/NetworkRequestHelpers.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {TestUniverse} from '../../../testing/TestUniverse.js';
import {
  getBaseTraceHandlerData,
  makeFakeParsedTrace,
  microsecondsTraceWindow,
} from '../../../testing/TraceHelpers.js';
import {
  createContentProviderUISourceCode,
  createContentProviderUISourceCodes,
} from '../../../testing/UISourceCodeHelpers.js';
import {
  createViewFunctionStub,
  type ViewFunctionStub,
} from '../../../testing/ViewFunctionHelpers.js';
import type * as MarkdownView from '../../../ui/components/markdown_view/markdown_view.js';
import * as Snackbars from '../../../ui/components/snackbars/snackbars.js';
import * as UI from '../../../ui/legacy/legacy.js';
import * as Lit from '../../../ui/lit/lit.js';
import * as AiAssistance from '../ai_assistance.js';

const {urlString} = Platform.DevToolsPath;

describe('ChatMessage', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  function createComponent(
      props: Partial<AiAssistance.ChatMessage.MessageInput> = {},
      ):
      [
        ViewFunctionStub<typeof AiAssistance.ChatMessage.ChatMessage>,
        AiAssistance.ChatMessage.ChatMessage,
      ] {
    const view = createViewFunctionStub(AiAssistance.ChatMessage.ChatMessage);
    const component = new AiAssistance.ChatMessage.ChatMessage(undefined, view);
    Object.assign(component, {
      message: {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [],
        rpcId: 99,
        id: '1',
      },
      isLoading: false,
      isReadOnly: false,
      isLastMessage: true,
      isFirstMessage: false,
      prompt: 'test prompt',
      markdownRenderer: new AiAssistance.MarkdownRendererWithCodeBlock(),
      canShowFreeFormFeedback: true,
      onSuggestionClick: sinon.stub(),
      onCopyResponseClick: sinon.stub(),
      onFeedbackSubmit: sinon.stub(),
      ...props,
    });
    component.wasShown();
    return [view, component];
  }

  const PAGE_TOOL_ACTION: AIAssistanceModel.Tool.PageToolAction = {
    kind: 'page-tool',
    name: 'search_books',
    origin: 'https://example.com',
    argumentsJson: '{"query": "dune"}',
  };
  const HOSTILE_NAME = 'a` **b**\u202E [c](https://evil.example)\u0000\n `d';
  const LARGE_JSON = JSON.stringify({items: Array.from({length: 500}, (_, i) => i)}, null, 2);

  const DEFAULT_WALKTHROUGH: AiAssistance.ChatMessage.ChatMessageViewInput['walkthrough'] = {
    onOpen: () => {},
    onToggle: () => {},
    isExpanded: false,
    isInlined: false,
    activeSidebarMessage: null,
    inlineExpandedMessages: [],
  };

  function renderView(
      props: Partial<AiAssistance.ChatMessage.ChatMessageViewInput>,
      target = document.createElement('div'),
  ) {
    AiAssistance.ChatMessage.DEFAULT_VIEW(
        {
          onRatingClick: () => {},
          onReportClick: () => {},
          onCopyResponseClick: () => {},
          scrollSuggestionsScrollContainer: () => {},
          onSuggestionsScrollOrResize: () => {},
          onSuggestionClick: () => {},
          onSubmit: () => {},
          onClose: () => {},
          onInputChange: () => {},
          onFeedbackSubmit: () => {},
          showRateButtons: false,
          isSubmitButtonDisabled: false,
          isShowingFeedbackForm: false,
          isLastMessage: true,
          isFirstMessage: false,
          prompt: 'test prompt',
          showActions: true,
          message: {
            entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
            parts: [],
            rpcId: 99,
            id: '1',
          },
          isLoading: false,
          isReadOnly: false,
          canShowFreeFormFeedback: false,
          markdownRenderer: new AiAssistance.MarkdownRendererWithCodeBlock(),
          currentRating: undefined,
          suggestions: props.suggestions,
          walkthrough: {
            ...DEFAULT_WALKTHROUGH,
            ...(props.walkthrough ?? {}),
          },
          ...props,
        },
        {},
        target,
    );
    return target;
  }

  describe('Widget Deduplication', () => {
    it('should generate the same signature for identical widgets', () => {
      const widget1 = {
        name: 'CORE_VITALS',
        data: {
          insightSetKey: 'insight1',
          parsedTrace: makeFakeParsedTrace(),
        },
      } as AIAssistanceModel.AiAgent.AiWidget;
      const widget2 = {
        name: 'CORE_VITALS',
        data: {
          insightSetKey: 'insight1',
          parsedTrace: makeFakeParsedTrace(),
        },
      } as AIAssistanceModel.AiAgent.AiWidget;
      assert.strictEqual(
          AiAssistance.ChatMessage.getWidgetSignature(widget1),
          AiAssistance.ChatMessage.getWidgetSignature(widget2),
      );
    });

    it('should generate different signatures for different widgets', () => {
      const widget1 = {
        name: 'CORE_VITALS',
        data: {
          insightSetKey: 'insight1',
          parsedTrace: makeFakeParsedTrace(),
        },
      } as AIAssistanceModel.AiAgent.AiWidget;
      const widget2 = {
        name: 'CORE_VITALS',
        data: {
          insightSetKey: 'insight2',
          parsedTrace: makeFakeParsedTrace(),
        },
      } as AIAssistanceModel.AiAgent.AiWidget;
      assert.notStrictEqual(
          AiAssistance.ChatMessage.getWidgetSignature(widget1),
          AiAssistance.ChatMessage.getWidgetSignature(widget2),
      );
    });

    it('should deduplicate identical widgets across the entire message', () => {
      const widget = {
        name: 'PERFORMANCE_TRACE',
        data: {
          parsedTrace: makeFakeParsedTrace(),
        },
      } as AIAssistanceModel.AiAgent.AiWidget;
      const message = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'widget',
            widgets: [widget],
          },
          {
            type: 'step',
            step: {
              state: {type: 'completed'},
              widgets: [widget],
            },
          },
        ],
        id: '1',
      } as AiAssistance.ChatMessage.ModelChatMessage;
      const deduplicated = AiAssistance.ChatMessage.getDeduplicatedWidgetsMessage(message);
      assert.lengthOf(deduplicated.parts, 2);
      assert.strictEqual(deduplicated.parts[0].type, 'widget');
      assert.lengthOf(
          (deduplicated.parts[0] as AiAssistance.ChatMessage.WidgetPart).widgets,
          1,
      );
      assert.strictEqual(deduplicated.parts[1].type, 'step');
      assert.lengthOf(
          (deduplicated.parts[1] as AiAssistance.ChatMessage.StepPart).step.widgets!,
          0,
      );
    });

    describe('getWidgetSignature', () => {
      it('should correctly handle COMPUTED_STYLES widget', () => {
        const widget = {
          name: 'COMPUTED_STYLES',
          data: {
            backendNodeId: 1 as Protocol.DOM.BackendNodeId,
            computedStyles: new Map(),
            matchedCascade: {} as unknown as AIAssistanceModel.AiAgent.ComputedStyleAiWidget['data']['matchedCascade'],
            properties: [],
          },
        } as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'COMPUTED_STYLES:1',
        );
      });

      it('should correctly handle CORE_VITALS widget', () => {
        const widget = {
          name: 'CORE_VITALS',
          data: {
            insightSetKey: 'insight1',
            parsedTrace: makeFakeParsedTrace(),
          },
        } as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'CORE_VITALS:insight1',
        );
      });

      it('should correctly handle STYLE_PROPERTIES widget', () => {
        const widget = {
          name: 'STYLE_PROPERTIES',
          data: {
            backendNodeId: 1 as Protocol.DOM.BackendNodeId,
            selector: '.test',
          },
        } as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'STYLE_PROPERTIES:1:.test',
        );
      });

      it('should correctly handle DOM_TREE widget', () => {
        const widget = {
          name: 'DOM_TREE',
          data: {
            root: {
              backendNodeId: () => 1 as Protocol.DOM.BackendNodeId,
            } as unknown as AIAssistanceModel.AiAgent.DomTreeAiWidget['data']['root'],
            title: 'Title' as Platform.UIString.LocalizedString,
            accessibleRevealLabel: 'Label' as Platform.UIString.LocalizedString,
          },
        } as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'DOM_TREE:1',
        );
      });

      it('should correctly handle PERFORMANCE_TRACE widget', () => {
        const widget = {
          name: 'PERFORMANCE_TRACE',
          data: {
            parsedTrace: makeFakeParsedTrace(),
          },
        } as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'PERFORMANCE_TRACE',
        );
      });

      it('should correctly handle PERF_INSIGHT widget', () => {
        const widget = {
          name: 'PERF_INSIGHT',
          data: {
            insight: 'LCPBreakdown',
            insightData: {
              insightKey: 'LCPBreakdown',
              navigation: {
                args: {
                  data: {
                    navigationId: 'nav1',
                  },
                },
              },
            } as unknown as AIAssistanceModel.AiAgent.PerfInsightAiWidget['data']['insightData'],
          },
        } as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'PERF_INSIGHT:LCPBreakdown:LCPBreakdown:nav1',
        );
      });

      it('should correctly handle PERF_INSIGHT widget with render-blocking-request', () => {
        const widget = {
          name: 'PERF_INSIGHT',
          data: {
            insight: 'RenderBlocking',
            insightData: {
              insightKey: 'RenderBlocking',
              navigation: {
                args: {
                  data: {
                    navigationId: 'nav1',
                  },
                },
              },
            } as unknown as AIAssistanceModel.AiAgent.PerfInsightAiWidget['data']['insightData'],
          },
        } as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'PERF_INSIGHT:RenderBlocking:RenderBlocking:nav1',
        );
      });

      it('should correctly handle TIMELINE_RANGE_SUMMARY widget', () => {
        const widget = {
          name: 'TIMELINE_RANGE_SUMMARY',
          data: {
            bounds: microsecondsTraceWindow(100, 200),
            parsedTrace: makeFakeParsedTrace(),
            track: 'main',
          },
        } as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'TIMELINE_RANGE_SUMMARY:main:100-200',
        );
      });

      it('should correctly handle BOTTOM_UP_TREE widget', () => {
        const widget = {
          name: 'BOTTOM_UP_TREE',
          data: {
            bounds: microsecondsTraceWindow(100, 200),
            parsedTrace: makeFakeParsedTrace(),
          },
        } as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'BOTTOM_UP_TREE:100-200',
        );
      });

      it('should correctly handle NETWORK_TRACK widget', () => {
        const widget = {
          name: 'NETWORK_TRACK',
          data: {
            bounds: microsecondsTraceWindow(100, 200),
            parsedTrace: makeFakeParsedTrace(),
          },
        } as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'NETWORK_TRACK:100-200',
        );
      });

      it('should correctly handle LIGHTHOUSE_REPORT widget', () => {
        const widget = {
          name: 'LIGHTHOUSE_REPORT',
          data: {
            report: {
              fetchTime: 123456,
            },
          },
        } as unknown as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'LIGHTHOUSE_REPORT:123456',
        );
      });

      it('should correctly handle TIMELINE_EVENT_SUMMARY widget', () => {
        const widget = {
          name: 'TIMELINE_EVENT_SUMMARY',
          data: {
            event: {
              ts: 1000000,
              name: 'MyTraceEvent',
            },
          },
        } as unknown as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'TIMELINE_EVENT_SUMMARY:1000000:MyTraceEvent',
        );
      });

      it('should correctly handle SOURCE_CODE widget without line/column', () => {
        const widget = {
          name: 'SOURCE_CODE',
          data: {
            url: 'https://example.com/script.js',
            code: 'console.log("hello");',
          },
        } as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'SOURCE_CODE:https://example.com/script.js::',
        );
      });

      it('should correctly handle SOURCE_CODE widget with line/column', () => {
        const widget = {
          name: 'SOURCE_CODE',
          data: {
            url: 'https://example.com/script.js',
            line: 42,
            column: 7,
            code: 'const x = 1;',
          },
        } as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'SOURCE_CODE:https://example.com/script.js:42:7',
        );
      });

      it('distinguishes SOURCE_FILE signatures by project ID and canonicalScriptId', () => {
        const universeA = new TestUniverse();
        const {uiSourceCodes: [fileProjectAScript]} = createContentProviderUISourceCodes({
          items: [{
            url: urlString`https://example.com/script.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          }],
          projectType: Workspace.Workspace.projectTypes.Network,
          projectId: 'PROJECT_A',
          universe: universeA,
        });
        const {uiSourceCodes: [fileProjectBScript]} = createContentProviderUISourceCodes({
          items: [{
            url: urlString`https://example.com/script.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          }],
          projectType: Workspace.Workspace.projectTypes.Network,
          projectId: 'PROJECT_B',
          universe: universeA,
        });

        const universeB = new TestUniverse();
        const {uiSourceCodes: [fileProjectASourceMapScript]} = createContentProviderUISourceCodes({
          items: [{
            url: urlString`https://example.com/script.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.SourceMapScript,
          }],
          projectType: Workspace.Workspace.projectTypes.Network,
          projectId: 'PROJECT_A',
          universe: universeB,
        });

        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature({
              name: 'SOURCE_FILE',
              data: {uiSourceCode: fileProjectAScript},
            }),
            'SOURCE_FILE:PROJECT_A:script,https://example.com/script.js',
        );
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature({
              name: 'SOURCE_FILE',
              data: {uiSourceCode: fileProjectBScript},
            }),
            'SOURCE_FILE:PROJECT_B:script,https://example.com/script.js',
        );
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature({
              name: 'SOURCE_FILE',
              data: {uiSourceCode: fileProjectASourceMapScript},
            }),
            'SOURCE_FILE:PROJECT_A:sm-script,https://example.com/script.js',
        );
      });

      it('should correctly handle SOURCE_FILES_LIST widget', () => {
        const widget = {
          name: 'SOURCE_FILES_LIST',
          data: {
            uiSourceCodes: [
              {url: () => 'https://example.com/script1.js'},
              {url: () => 'https://example.com/script2.js'},
            ],
          },
        } as unknown as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'SOURCE_FILES_LIST:https://example.com/script1.js,https://example.com/script2.js',
        );
      });

      it('should correctly handle STORAGE_BREAKDOWN widget', () => {
        const widget = {
          name: 'STORAGE_BREAKDOWN',
          data: {
            totalUsageBytes: 1000,
            totalQuotaBytes: 10000,
            usageBreakdown: [
              {storageType: 'indexeddb', bytes: 200},
              {storageType: 'cookies', bytes: 15},
            ],
          },
        } as unknown as AIAssistanceModel.AiAgent.AiWidget;
        assert.strictEqual(
            AiAssistance.ChatMessage.getWidgetSignature(widget),
            'STORAGE_BREAKDOWN:1000:indexeddb_200,cookies_15',
        );
      });
    });
  });

  it('should show the feedback form when canShowFreeFormFeedback is true', async () => {
    const [view] = createComponent({
      canShowFreeFormFeedback: true,
    });

    sinon.assert.callCount(view, 1);

    {
      assert.isTrue(view.input.showRateButtons);
      assert.isFalse(view.input.isShowingFeedbackForm);
      view.input.onRatingClick(Host.AidaClient.Rating.POSITIVE);
    }

    sinon.assert.callCount(view, 2);
    {
      assert.isTrue(view.input.isShowingFeedbackForm);
    }
  });

  it('should not show the feedback form when canShowFreeFormFeedback is false', async () => {
    const [view] = createComponent({
      canShowFreeFormFeedback: false,
    });

    sinon.assert.callCount(view, 1);

    {
      assert.isFalse(view.input.isShowingFeedbackForm);
      view.input.onRatingClick(Host.AidaClient.Rating.POSITIVE);
    }

    sinon.assert.callCount(view, 2);
    {
      assert.isFalse(view.input.isShowingFeedbackForm);
    }
  });

  it('should disable the submit button when the input is empty', async () => {
    const [view] = createComponent({
      isLastMessage: false,
    });

    sinon.assert.callCount(view, 1);

    {
      assert.isTrue(view.input.isSubmitButtonDisabled);
      view.input.onRatingClick(Host.AidaClient.Rating.POSITIVE);
    }

    sinon.assert.callCount(view, 2);

    {
      assert.isTrue(view.input.isShowingFeedbackForm);
      view.input.onInputChange('test');
    }

    {
      assert.isFalse(view.input.isSubmitButtonDisabled);
      view.input.onSubmit(new SubmitEvent('submit'));
    }

    {
      assert.isTrue(view.input.isSubmitButtonDisabled);
    }
  });

  it('shows no rate buttons when rpcId is not present', async () => {
    const [view] = createComponent({
      message: {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [],
        id: '1',
      },
    });

    sinon.assert.callCount(view, 1);
    assert.isFalse(view.input.showRateButtons);
  });

  it('opens the legal issue form when the report button is clicked', async () => {
    const openInNewTabStub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'openInNewTab');
    const [view] = createComponent();

    view.input.onReportClick();

    sinon.assert.calledOnceWithExactly(
        openInNewTabStub,
        urlString`https://support.google.com/legal/troubleshooter/1114905?hl=en#ts=1115658%2C13380504`, undefined);
  });

  it('should show actions when it is not the last message and it is loading', async () => {
    const [view] = createComponent({
      isLoading: true,
      isLastMessage: false,
    });

    sinon.assert.callCount(view, 1);
    assert.isTrue(view.input.showActions);
  });

  it('should not show actions when it is the last message and it is loading', async () => {
    const [view] = createComponent({
      isLoading: true,
      isLastMessage: true,
    });

    sinon.assert.callCount(view, 1);
    assert.isFalse(view.input.showActions);
  });

  it('should not show suggestions when it is not the last message', async () => {
    const [view] = createComponent({
      message: {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'answer',
            text: 'test',
            suggestions: ['suggestion'],
          },
        ],
        rpcId: 99,
        id: '1',
      },
      isLastMessage: false,
    });

    sinon.assert.callCount(view, 1);
    assert.isUndefined(view.input.suggestions);
  });

  it('should show suggestions when it is the last message', async () => {
    const [view] = createComponent({
      message: {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'answer',
            text: 'test',
            suggestions: ['suggestion'],
          },
        ],
        rpcId: 99,
        id: '1',
      },
      isLastMessage: true,
    });

    sinon.assert.callCount(view, 1);
    assert.deepEqual(view.input.suggestions, ['suggestion']);
  });

  describe('Walkthrough Rendering', () => {
    const stepMessage: AiAssistance.ChatMessage.ModelChatMessage = {
      entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
      parts: [
        {
          type: 'step',
          step: {
            state: {type: 'completed'},
            title: 'Step 1',
            action: {kind: 'call', code: 'console.log("test")'},
          },
        },
      ],
      rpcId: 99,
      id: '1',
    };

    it('renders "Show thinking" button when there are steps and not inline', () => {
      const target = renderView({
        message: stepMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: false,
        },
      });
      const button = querySelectorErrorOnMissing(
          target,
          '[data-show-walkthrough]',
      );
      assert.strictEqual(button.innerText, 'Show thinking');
    });

    it('renders "Hide thinking" when the walkthrough is open for the message', () => {
      const target = renderView({
        message: stepMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isExpanded: true,
          activeSidebarMessage: stepMessage,
          isInlined: false,
        },
      });
      const button = querySelectorErrorOnMissing(
          target,
          '[data-show-walkthrough]',
      );
      assert.strictEqual(button.innerText, 'Hide thinking');
    });

    it('renders "Show thinking" when the walkthrough is closed but was the active message', () => {
      const target = renderView({
        message: stepMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: false,
          isExpanded: false,
          activeSidebarMessage: stepMessage,
        },
      });
      const button = querySelectorErrorOnMissing(
          target,
          '[data-show-walkthrough]',
      );
      assert.strictEqual(button.innerText, 'Show thinking');
    });

    it('renders "Hide agent walkthrough" when the walkthrough is open and has widgets', () => {
      const widgetMessage: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'step',
            step: {
              state: {type: 'completed'},
              title: 'Step with widget',
              widgets: [
                {
                  name: 'CORE_VITALS',
                } as unknown as AIAssistanceModel.AiAgent.AiWidget,
              ],
            },
          },
        ],
        rpcId: 99,
        id: '1',
      };

      const target = renderView({
        message: widgetMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: false,
          isExpanded: true,
          activeSidebarMessage: widgetMessage,
        },
      });
      const button = querySelectorErrorOnMissing(
          target,
          '[data-show-walkthrough]',
      );
      assert.strictEqual(button.innerText, 'Hide agent walkthrough');
    });

    it('when the step is loading, the walkthrough CTA shows the title of the step', async () => {
      const loadingMessage: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'step',
            step: {
              state: {type: 'in_progress'},
              title: 'Investigating XYZ',
              action: {kind: 'call', code: 'console.log("test")'},
            },
          },
        ],
        rpcId: 99,
        id: '1',
      };
      const target = renderView({
        isLoading: true,
        message: loadingMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: false,
        },
      });
      const button = querySelectorErrorOnMissing(
          target,
          '[data-show-walkthrough]',
      );
      assert.strictEqual(button.innerText, 'Investigating XYZ');
    });

    it('accessible label shows the step title when loading', async () => {
      const loadingMessage: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'step',
            step: {
              state: {type: 'in_progress'},
              title: 'Investigating XYZ',
              action: {kind: 'call', code: 'console.log("test")'},
            },
          },
        ],
        rpcId: 99,
        id: '1',
      };
      const target = renderView({
        isLoading: true,
        message: loadingMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: false,
        },
      });
      const button = querySelectorErrorOnMissing(
          target,
          '[data-show-walkthrough]',
      );
      assert.strictEqual(
          button.getAttribute('accessibleLabel'),
          'Loading: Investigating XYZ',
      );
    });

    it('accessible label defaults to visible text when generic', async () => {
      const target = renderView({
        isLoading: false,
        message: stepMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: false,
        },
      });
      const button = querySelectorErrorOnMissing(
          target,
          '[data-show-walkthrough]',
      );
      assert.strictEqual(
          button.getAttribute('accessibleLabel'),
          'Show thinking for prompt test prompt',
      );
    });

    it('accessible label defaults to visible text when expanded and not loading', async () => {
      const target = renderView({
        isLoading: false,
        message: stepMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: false,
          isExpanded: true,
          activeSidebarMessage: stepMessage,
        },
      });
      const button = querySelectorErrorOnMissing(
          target,
          '[data-show-walkthrough]',
      );
      assert.strictEqual(
          button.getAttribute('accessibleLabel'),
          'Hide thinking for prompt test prompt',
      );
    });

    it('accessible label appends "Loading: " when expanded and loading', async () => {
      const loadingMessage: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'step',
            step: {
              state: {type: 'in_progress'},
              title: 'Investigating XYZ',
              action: {kind: 'call', code: 'console.log("test")'},
            },
          },
        ],
        rpcId: 99,
        id: '1',
      };
      const target = renderView({
        isLoading: true,
        message: loadingMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: false,
          isExpanded: true,
          activeSidebarMessage: loadingMessage,
        },
      });
      const button = querySelectorErrorOnMissing(
          target,
          '[data-show-walkthrough]',
      );
      assert.strictEqual(
          button.getAttribute('accessibleLabel'),
          'Loading: Hide thinking',
      );
    });

    it('does not render "Show thinking" button when inline', () => {
      const target = renderView({
        message: stepMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: true,
        },
      });
      assert.isNull(target.querySelector('[data-show-walkthrough]'));
    });

    it('makes the walkthrough button "Show thinking" if there are no widgets', async () => {
      const messageNoWidgets: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'step',
            step: {
              state: {type: 'completed'},
              title: 'Investigating XYZ',
              action: {kind: 'call', code: 'console.log("test")'},
            },
          },
        ],
        rpcId: 99,
        id: '1',
      };
      const target = renderView({
        isLoading: false,
        message: messageNoWidgets,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: false,
        },
      });
      const button = querySelectorErrorOnMissing(
          target,
          '[data-show-walkthrough]',
      );
      assert.strictEqual(button.innerText, 'Show thinking');
    });

    it('makes the walkthrough button "Show agent walkthrough" if there are widgets', async () => {
      const messageWithWidget: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'step',
            step: {
              state: {type: 'completed'},
              title: 'Investigating XYZ',
              action: {kind: 'call', code: 'console.log("test")'},
              // Don't need a proper widget for this test
              widgets: [{} as AIAssistanceModel.AiAgent.ComputedStyleAiWidget],
            },
          },
        ],
        rpcId: 99,
        id: '1',
      };
      const target = renderView({
        isLoading: false,
        message: messageWithWidget,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: false,
        },
      });
      const button = querySelectorErrorOnMissing(
          target,
          '[data-show-walkthrough]',
      );
      assert.strictEqual(button.innerText, 'Show agent walkthrough');
    });

    it('renders inline walkthrough when inline', () => {
      const target = renderView({
        message: stepMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: true,
          isExpanded: true,
        },
      });
      const walkthrough = target.querySelector('.walkthrough-container');
      assert.isNotNull(walkthrough);
    });

    it('does not render inline walkthrough when not inline', () => {
      const target = renderView({
        message: stepMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: false,
          isExpanded: true,
        },
      });
      const walkthrough = target.querySelector('.walkthrough-container');
      assert.isNull(walkthrough);
    });

    it('renders side effect confirmation regardless of walkthrough expansion state', () => {
      const sideEffectDescription = 'Proceed with cation!';

      const sideEffectMessage: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'step',
            step: {
              state: {
                type: 'needs_approval',
                sideEffectDialog: {
                  description: sideEffectDescription,
                  onAnswer: () => {},
                },
              },
              title: 'Side Effect Step',
              action: {kind: 'call', code: 'doSomethingDangerous()'},
            },
          },
        ],
        rpcId: 99,
        id: '1',
      };

      // Test closed state
      const targetClosed = renderView({
        message: sideEffectMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: false,
          isExpanded: false,
        },
      });
      assert.isNotNull(targetClosed.querySelector('.side-effect-container'));
      assert.include(
          targetClosed.querySelector('.side-effect-container')?.textContent,
          sideEffectDescription,
      );

      // Test open state
      const targetOpen = renderView({
        message: sideEffectMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: false,
          isExpanded: true,
          activeSidebarMessage: sideEffectMessage,
        },
      });
      assert.isNotNull(targetOpen.querySelector('.side-effect-container'));
      assert.include(
          targetOpen.querySelector('.side-effect-container')?.textContent,
          sideEffectDescription,
      );
    });

    it('renders side effect confirmation in inline mode regardless of walkthrough expansion state', () => {
      const sideEffectDescription = 'Proceed with cation!';

      const sideEffectMessage: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'step',
            step: {
              state: {
                type: 'needs_approval',
                sideEffectDialog: {
                  description: sideEffectDescription,
                  onAnswer: () => {},
                },
              },
              title: 'Side Effect Step',
              action: {kind: 'call', code: 'doSomethingDangerous()'},
            },
          },
        ],
        rpcId: 99,
        id: '1',
      };

      // Test closed state
      const targetClosed = renderView({
        message: sideEffectMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: true,
          isExpanded: false,
        },
      });
      assert.isNotNull(targetClosed.querySelector('.side-effect-container'));
      assert.include(
          targetClosed.querySelector('.side-effect-container')?.textContent,
          sideEffectDescription,
      );

      // Test open state
      const targetOpen = renderView({
        message: sideEffectMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: true,
          isExpanded: true,
          inlineExpandedMessages: [sideEffectMessage],
        },
      });
      assert.isNotNull(targetOpen.querySelector('.side-effect-container'));
      assert.include(
          targetOpen.querySelector('.side-effect-container')?.textContent,
          sideEffectDescription,
      );
    });

    it('renders side effect confirmation below the text output', () => {
      const sideEffectDescription = 'Proceed with cation!';
      const textOutput = 'Here is some text output before the action.';

      const message: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'answer',
            text: textOutput,
          },
          {
            type: 'step',
            step: {
              state: {
                type: 'needs_approval',
                sideEffectDialog: {
                  description: sideEffectDescription,
                  onAnswer: () => {},
                },
              },
              title: 'Side Effect Step',
              action: {kind: 'call', code: 'doSomethingDangerous()'},
            },
          },
        ],
        rpcId: 99,
        id: '1',
      };

      const target = renderView({
        message,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: true,
          isExpanded: false,
        },
      });

      const answerBody = target.querySelector('.answer-body-wrapper');
      const sideEffect = target.querySelector('.side-effect-container');

      assert.isNotNull(answerBody);
      assert.isNotNull(sideEffect);

      // Verify that sideEffect appears after answerBody in the DOM
      const position = answerBody.compareDocumentPosition(sideEffect);
      assert.isTrue(
          Boolean(position & Node.DOCUMENT_POSITION_FOLLOWING),
          'Side effect confirmation should render after the text output',
      );
    });

    it('renders new buttons when one prompt replaces another in a single render', () => {
      const stepA: AiAssistance.ChatMessage.Step = {
        state: {type: 'needs_approval', sideEffectDialog: {description: null, onAnswer: () => {}}},
        title: 'Setting the color',
        action: {kind: 'call', code: 'a()'},
      };
      const stepB: AiAssistance.ChatMessage.Step = {
        state: {type: 'needs_approval', sideEffectDialog: {description: null, onAnswer: () => {}}},
        title: 'Setting the background color',
        action: {kind: 'call', code: 'b()'},
      };
      const walkthrough = {...DEFAULT_WALKTHROUGH, isInlined: true, isExpanded: false};
      const target = renderView({
        message: {
          entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
          parts: [{type: 'step', step: stepA}],
          rpcId: 99,
          id: '1',
        },
        walkthrough,
      });
      const buttonA =
          querySelectorErrorOnMissing(target, '.side-effect-container .side-effect-confirmation devtools-button');

      // Prompt A is answered and prompt B appears before the next render.
      stepA.state = {type: 'completed'};
      renderView({
        message: {
          entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
          parts: [{type: 'step', step: stepA}, {type: 'step', step: stepB}],
          rpcId: 99,
          id: '1',
        },
        walkthrough,
      },
                 target);
      const buttonB =
          querySelectorErrorOnMissing(target, '.side-effect-container .side-effect-confirmation devtools-button');

      assert.isFalse(buttonA.isConnected);
      assert.notStrictEqual(buttonA, buttonB);
    });

    it('does not force walkthrough expansion when there are side-effect steps', () => {
      const sideEffectMessage: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'step',
            step: {
              state: {
                type: 'needs_approval',
                sideEffectDialog: {
                  description: 'Confirm!',
                  onAnswer: () => {},
                },
              },
              title: 'Side Effect Step',
              action: {kind: 'call', code: 'doSomethingDangerous()'},
            },
          },
        ],
        rpcId: 99,
        id: '1',
      };

      const target = renderView({
        message: sideEffectMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: true,
          isExpanded: false,
        },
      });

      const walkthrough = target.querySelector('.walkthrough-inline');
      if (walkthrough) {
        assert.isFalse(walkthrough.hasAttribute('open'));
      }
    });

    it('does not render side effect step in the main chat area when canceled', () => {
      const sideEffectMessage: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'step',
            step: {
              state: {type: 'canceled'},
              title: 'Side Effect Step',
              action: {kind: 'call', code: 'doSomethingDangerous()'},
            },
          },
        ],
        rpcId: 99,
        id: '1',
      };

      const target = renderView({
        message: sideEffectMessage,
        walkthrough: {
          ...DEFAULT_WALKTHROUGH,
          isInlined: true,
          isExpanded: false,
        },
      });

      assert.isNull(target.querySelector('.side-effect-container'));
      assert.isNull(target.querySelector('.side-effect-confirmation'));
    });

    describe('permission prompt', () => {
      function createPermissionPromptMessage(
          dialog: Partial<AiAssistance.ChatMessage.ConfirmSideEffectDialog> = {},
          step: Partial<AiAssistance.ChatMessage.Step> = {},
          ): AiAssistance.ChatMessage.ModelChatMessage {
        return {
          entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
          parts: [
            {
              type: 'step',
              step: {
                state: {
                  type: 'needs_approval',
                  sideEffectDialog: {
                    description: 'The AI wants to read the cookie "session" on https://example.com.',
                    permissionTitle: 'Allow reading cookie values?',
                    permissionPrompt: AIAssistanceModel.Tool.PermissionPrompt.ALLOW_ONCE,
                    onAnswer: () => {},
                    ...dialog,
                  },
                },
                title: 'Reading cookie values and metadata',
                action: {kind: 'call', code: 'getCookieValues({cookieNames: ["session"]})'},
                ...step,
              },
            },
          ],
          rpcId: 99,
          id: '1',
        };
      }

      beforeEach(() => {
        updateHostConfig({devToolsAiNaturalLanguageInterface: {enabled: true}});
      });

      it('renders the legacy confirmation when the flag is off', () => {
        updateHostConfig({devToolsAiNaturalLanguageInterface: {enabled: false}});
        const target = renderView({message: createPermissionPromptMessage()});

        assert.isNull(target.querySelector('.permission-prompt'));
        assert.isNotNull(target.querySelector('.side-effect-confirmation'));
      });

      it('renders backtick spans as code elements in the legacy confirmation UI', () => {
        updateHostConfig({devToolsAiNaturalLanguageInterface: {enabled: false}});
        const target = renderView({
          message: createPermissionPromptMessage({
            description: 'Read cookie `session_id` on https://example.com.',
          }),
        });

        const description = querySelectorErrorOnMissing(target, '.side-effect-confirmation p');
        assert.deepEqual(
            Array.from(description.querySelectorAll('code')).map(el => el.textContent),
            ['session_id'],
        );
        assert.notInclude(description.textContent ?? '', '`');
      });

      it('renders neither UI when the flag is on because ChatView renders the prompt', () => {
        const target = renderView({message: createPermissionPromptMessage()});

        assert.isNull(target.querySelector('.permission-prompt'));
        assert.isNull(target.querySelector('.side-effect-confirmation'));
      });

      describe('legacy confirmation', () => {
        beforeEach(() => {
          updateHostConfig({devToolsAiNaturalLanguageInterface: {enabled: false}});
        });

        it('renders a sanitized page tool name without Markdown parsing', () => {
          const target = renderView({
            message: createPermissionPromptMessage({}, {action: {...PAGE_TOOL_ACTION, name: HOSTILE_NAME}}),
          });

          const call = querySelectorErrorOnMissing(target, '.side-effect-container .page-tool-call');
          const codeElements = Array.from(call.querySelectorAll('code'));
          const cleanedName = 'a` **b** [c](https://evil.example) `d';
          assert.lengthOf(codeElements, 1);
          assert.strictEqual(codeElements[0].textContent, cleanedName);
          assert.isNull(call.querySelector('strong, a, devtools-link'));
          assert.strictEqual(call.textContent, `${cleanedName} on https://example.com`);
        });

        it('limits the height of the tool arguments block', () => {
          const target = document.createElement('div');
          renderElementIntoDOM(target);
          renderView(
              {
                message: createPermissionPromptMessage({}, {action: {...PAGE_TOOL_ACTION, argumentsJson: LARGE_JSON}}),
              },
              target,
          );

          const codeBlock = querySelectorErrorOnMissing<MarkdownView.CodeBlock.CodeBlock>(
              target,
              '.side-effect-container devtools-code-block.page-tool-arguments',
          );
          assert.strictEqual(codeBlock.code, LARGE_JSON);
          assert.strictEqual(codeBlock.header, 'Tool arguments');
          assert.strictEqual(
              getComputedStyle(codeBlock).getPropertyValue('--code-block-max-code-height').trim(),
              '112px',
          );
          assert.isNull(target.querySelector('.side-effect-container .action-result'));
        });

        it('focuses the Cancel button when the confirmation appears', async () => {
          const target = document.createElement('div');
          renderElementIntoDOM(target);
          renderView({message: createPermissionPromptMessage()}, target);
          await Promise.resolve();

          const cancelButton = querySelectorErrorOnMissing(target, '.side-effect-buttons-container devtools-button');
          assert.strictEqual(cancelButton.textContent?.trim(), 'Cancel');
          assert.strictEqual(document.activeElement, cancelButton);
        });
      });
    });

    it('renders widget title and reveal button label from widget data', async () => {
      const root = sinon.createStubInstance(SDK.DOMModel.DOMNodeSnapshot);
      const domModel = sinon.createStubInstance(SDK.DOMModel.DOMModel);
      const target = sinon.createStubInstance(SDK.Target.Target);
      root.domModel.returns(domModel);
      domModel.target.returns(target);
      root.backendNodeId.returns(1 as Protocol.DOM.BackendNodeId);

      const messageWithNamedWidget: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'widget',
            widgets: [
              {
                name: 'DOM_TREE',
                data: {
                  root,
                  title: 'Custom Title' as Platform.UIString.LocalizedString,
                  accessibleRevealLabel: 'Custom Reveal Label' as Platform.UIString.LocalizedString,
                },
              },
            ],
          },
        ],
        rpcId: 99,
        id: '1',
      };

      const targetElement = renderView({
        message: messageWithNamedWidget,
      });

      // We need to wait for the async renderWidgets
      const widgetHeader = await waitFor('.widget-header', targetElement);
      assert.isNotNull(widgetHeader);
      assert.strictEqual(
          widgetHeader.querySelector('.widget-name')?.textContent,
          'Custom Title',
      );
      const revealButton = widgetHeader.querySelector('.widget-reveal-button');
      assert.isNotNull(revealButton);
      assert.strictEqual(
          revealButton.getAttribute('accessibleLabel'),
          'Custom Reveal Label',
      );
    });

    it('renders network request image using imageContent.asImagePreviewUrl()', async () => {
      const root = sinon.createStubInstance(SDK.DOMModel.DOMNodeSnapshot);
      const domModel = sinon.createStubInstance(SDK.DOMModel.DOMModel);
      const target = sinon.createStubInstance(SDK.Target.Target);
      root.domModel.returns(domModel);
      domModel.target.returns(target);
      root.backendNodeId.returns(1 as Protocol.DOM.BackendNodeId);

      const mockContentData = sinon.createStubInstance(
          TextUtils.ContentData.ContentData,
      );
      mockContentData.asImagePreviewUrl.returns('blob:http://localhost/123');

      const messageWithWidget: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'widget',
            widgets: [
              {
                name: 'DOM_TREE',
                data: {
                  root,
                  title: 'Title' as Platform.UIString.LocalizedString,
                  accessibleRevealLabel: 'Label' as Platform.UIString.LocalizedString,
                  networkRequest: {
                    url: 'https://example.com/image.png',
                    size: 100,
                    resourceType: 'Image' as Protocol.Network.ResourceType,
                    mimeType: 'image/png',
                    imageContent: mockContentData,
                  },
                },
              },
            ],
          },
        ],
        rpcId: 99,
        id: '1',
      };

      const targetElement = renderView({
        message: messageWithWidget,
      });

      await waitFor('img', targetElement);
      const img = targetElement.querySelector('img');
      assert.exists(img);
      assert.strictEqual(img?.src, 'blob:http://localhost/123');
      sinon.assert.calledOnce(mockContentData.asImagePreviewUrl);
    });

    it('renders the "Export for agents" button after action buttons and before suggestions when onExportClick is provided and it is the last message',
       async () => {
         const onExportClick = sinon.stub();
         const target = renderView({
           onExportClick,
           isLastMessage: true,
           showActions: true,
           suggestions: ['suggestion'],
           message: {
             entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
             parts: [
               {
                 type: 'answer',
                 text: 'test',
                 suggestions: ['suggestion'],
               },
             ],
             rpcId: 99,
             id: '1',
           },
         });

         const row = querySelectorErrorOnMissing(
             target,
             '.ai-assistance-feedback-row',
         );
         const exportButton = querySelectorErrorOnMissing(
             row,
             '.export-for-agents-button',
         );

         assert.strictEqual(
             exportButton.textContent?.trim(),
             'Copy to coding agent',
         );
         assert.strictEqual(
             exportButton.getAttribute('aria-label'),
             'Copy to coding agent',
         );
         exportButton.click();
         sinon.assert.calledOnce(onExportClick);
       });
  });
  describe('view', () => {
    it('renders a minimal model message', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target, {includeCommonStyles: true});
      AiAssistance.ChatMessage.DEFAULT_VIEW(
          {
            onRatingClick: () => {},
            onReportClick: () => {},
            onCopyResponseClick: () => {},
            scrollSuggestionsScrollContainer: () => {},
            onSuggestionsScrollOrResize: () => {},
            onSuggestionClick: () => {},
            onSubmit: () => {},
            onClose: () => {},
            onInputChange: () => {},
            onFeedbackSubmit: () => {},
            showRateButtons: true,
            isSubmitButtonDisabled: false,
            isShowingFeedbackForm: true,
            isLastMessage: true,
            isFirstMessage: false,
            prompt: 'test prompt',
            showActions: true,
            message: {
              entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
              parts: [],
              rpcId: 99,
              id: '1',
            },
            isLoading: false,
            isReadOnly: false,
            canShowFreeFormFeedback: true,
            markdownRenderer: new AiAssistance.MarkdownRendererWithCodeBlock(),
            currentRating: undefined,
            walkthrough: {...DEFAULT_WALKTHROUGH},
          },
          {},
          target,
      );
      await assertScreenshot('ai_assistance/user_action_row_minimal.png');
    });

    it('renders a complete user message', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target, {includeCommonStyles: true});
      AiAssistance.ChatMessage.DEFAULT_VIEW(
          {
            onRatingClick: () => {},
            onReportClick: () => {},
            onCopyResponseClick: () => {},
            scrollSuggestionsScrollContainer: () => {},
            onSuggestionsScrollOrResize: () => {},
            onSuggestionClick: () => {},
            onSubmit: () => {},
            onClose: () => {},
            onInputChange: () => {},
            onFeedbackSubmit: () => {},
            showRateButtons: false,
            isSubmitButtonDisabled: false,
            isShowingFeedbackForm: false,
            isLastMessage: true,
            isFirstMessage: false,
            prompt: 'test prompt',
            showActions: false,
            message: {
              entity: AiAssistance.ChatMessage.ChatMessageEntity.USER,
              text: 'Can you help me fix specific CSS rules?',
              id: '1',
            },
            isLoading: false,
            isReadOnly: false,
            canShowFreeFormFeedback: false,
            markdownRenderer: new AiAssistance.MarkdownRendererWithCodeBlock(),
            currentRating: undefined,
            walkthrough: {...DEFAULT_WALKTHROUGH},
          },
          {},
          target,
      );
      await assertScreenshot('ai_assistance/user_action_row_user_message.png');
    });

    it('renders model message suggestions inline in a wide container', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target, {includeCommonStyles: true, width: 640, height: 160});
      renderView(
          {
            showRateButtons: true,
            onExportClick: () => {},
            suggestions: ['Apply max-width', 'Inspect flex layout'],
            message: {
              entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
              parts: [
                {
                  type: 'answer',
                  text: 'Set max-width: 100% so the card fits.',
                  suggestions: ['Apply max-width', 'Inspect flex layout'],
                },
              ],
              rpcId: 99,
              id: '1',
            },
          },
          target,
      );
      await doubleRaf();
      await assertScreenshot('ai_assistance/user_action_row_suggestions_inline.png');
    });

    it('wraps model message suggestions onto a new row in a narrow container', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target, {includeCommonStyles: true, width: 420, height: 180});
      renderView(
          {
            showRateButtons: true,
            onExportClick: () => {},
            suggestions: ['Apply max-width', 'Inspect flex layout'],
            message: {
              entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
              parts: [
                {
                  type: 'answer',
                  text: 'Set max-width: 100% so the card fits.',
                  suggestions: ['Apply max-width', 'Inspect flex layout'],
                },
              ],
              rpcId: 99,
              id: '1',
            },
          },
          target,
      );
      await doubleRaf();
      await assertScreenshot('ai_assistance/user_action_row_suggestions_wrapped.png');
    });

    it('should apply is-first-message class when isFirstMessage is true', () => {
      const userTarget = document.createElement('div');
      AiAssistance.ChatMessage.DEFAULT_VIEW(
          {
            onRatingClick: () => {},
            onReportClick: () => {},
            onCopyResponseClick: () => {},
            scrollSuggestionsScrollContainer: () => {},
            onSuggestionsScrollOrResize: () => {},
            onSuggestionClick: () => {},
            onSubmit: () => {},
            onClose: () => {},
            onInputChange: () => {},
            onFeedbackSubmit: () => {},
            showRateButtons: false,
            isSubmitButtonDisabled: false,
            isShowingFeedbackForm: false,
            isLastMessage: false,
            isFirstMessage: true,
            prompt: 'test prompt',
            showActions: false,
            message: {
              entity: AiAssistance.ChatMessage.ChatMessageEntity.USER,
              text: 'First user message',
              id: '1',
            },
            isLoading: false,
            isReadOnly: false,
            canShowFreeFormFeedback: false,
            markdownRenderer: new AiAssistance.MarkdownRendererWithCodeBlock(),
            currentRating: undefined,
            walkthrough: {...DEFAULT_WALKTHROUGH},
          },
          {},
          userTarget,
      );
      const userMessage = querySelectorErrorOnMissing(
          userTarget,
          '.chat-message',
      );
      assert.isTrue(userMessage.classList.contains('is-first-message'));

      const modelTarget = document.createElement('div');
      AiAssistance.ChatMessage.DEFAULT_VIEW(
          {
            onRatingClick: () => {},
            onReportClick: () => {},
            onCopyResponseClick: () => {},
            scrollSuggestionsScrollContainer: () => {},
            onSuggestionsScrollOrResize: () => {},
            onSuggestionClick: () => {},
            onSubmit: () => {},
            onClose: () => {},
            onInputChange: () => {},
            onFeedbackSubmit: () => {},
            showRateButtons: false,
            isSubmitButtonDisabled: false,
            isShowingFeedbackForm: false,
            isLastMessage: false,
            isFirstMessage: true,
            prompt: 'test prompt',
            showActions: false,
            message: {
              entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
              parts: [],
              id: '1',
            },
            isLoading: false,
            isReadOnly: false,
            canShowFreeFormFeedback: false,
            markdownRenderer: new AiAssistance.MarkdownRendererWithCodeBlock(),
            currentRating: undefined,
            walkthrough: {...DEFAULT_WALKTHROUGH},
          },
          {},
          modelTarget,
      );
      const modelMessage = querySelectorErrorOnMissing(
          modelTarget,
          '.chat-message',
      );
      assert.isTrue(modelMessage.classList.contains('is-first-message'));
    });

    function createSourceFilesListMessage(count: number): {
      message: AiAssistance.ChatMessage.ModelChatMessage,
      uiSourceCodes: Workspace.UISourceCode.UISourceCode[],
    } {
      const {uiSourceCodes} = createContentProviderUISourceCodes({
        items: Array.from(
            {length: count},
            (_, i) => ({
              url: urlString`https://example.com/path/to/file${i + 1}.js`,
              mimeType: 'application/javascript',
            }),
            ),
        projectType: Workspace.Workspace.projectTypes.Network,
      });
      const message: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'widget',
            widgets: [
              {
                name: 'SOURCE_FILES_LIST',
                data: {
                  uiSourceCodes,
                },
              },
            ],
          },
        ],
        rpcId: 99,
        id: '1',
      };
      return {message, uiSourceCodes};
    }

    async function renderMountedSourceFilesMessage(message: AiAssistance.ChatMessage.ModelChatMessage):
        Promise<AiAssistance.ChatMessage.ChatMessage> {
      const component = new AiAssistance.ChatMessage.ChatMessage();
      component.message = message;
      component.markdownRenderer = new AiAssistance.MarkdownRendererWithCodeBlock();
      renderElementIntoDOM(component);
      await waitFor('.show-all-widget-files-button', component.contentElement);
      return component;
    }

    it('renders SOURCE_FILES_LIST widget without expand button when 10 or fewer files exist', async () => {
      const {message} = createSourceFilesListMessage(2);
      const targetElement = renderView({message});
      const widgetHeader = await waitFor('.widget-header', targetElement);
      assert.isNotNull(widgetHeader);
      assert.strictEqual(
          widgetHeader.querySelector('.widget-name')?.textContent,
          'Inspected file names',
      );

      const listItems = targetElement.querySelectorAll('.source-files-widget .visible-file');
      assert.lengthOf(listItems, 2);

      const fileNames = Array.from(listItems).map(item => item.textContent?.trim());
      assert.deepEqual(fileNames, [
        'example.com/path/to/file1.js',
        'example.com/path/to/file2.js',
      ]);

      assert.isNull(targetElement.querySelector('.show-all-widget-files-button'));
    });

    it('lazily renders first 10 files and mounts remaining files on clicking show all', async () => {
      const {message, uiSourceCodes} = createSourceFilesListMessage(12);
      const component = await renderMountedSourceFilesMessage(message);

      const widgetHeader = querySelectorErrorOnMissing(component.contentElement, '.widget-header');
      assert.strictEqual(
          widgetHeader.querySelector('.widget-name')?.textContent,
          'Inspected file names',
      );

      const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();
      const revealBtn = querySelectorErrorOnMissing(widgetHeader, 'devtools-button.widget-reveal-button');
      revealBtn.click();
      sinon.assert.calledWith(revealStub, uiSourceCodes[0]);

      assert.lengthOf(component.contentElement.querySelectorAll('.source-files-widget .visible-file'), 10);
      const showAllButton = querySelectorErrorOnMissing(component.contentElement, '.show-all-widget-files-button');
      assert.strictEqual(showAllButton.textContent?.trim(), 'Show all 12 files');

      showAllButton.click();
      await waitFor('.source-files-widget .visible-file:nth-child(12)', component.contentElement);

      assert.lengthOf(component.contentElement.querySelectorAll('.source-files-widget .visible-file'), 12);
      assert.isNull(component.contentElement.querySelector('.show-all-widget-files-button'));
    });

    it('keeps SOURCE_FILES_LIST expanded across subsequent host widget updates', async () => {
      const {message} = createSourceFilesListMessage(12);
      const component = await renderMountedSourceFilesMessage(message);

      querySelectorErrorOnMissing(component.contentElement, '.show-all-widget-files-button').click();
      await waitFor('.source-files-widget .visible-file:nth-child(12)', component.contentElement);

      await component.performUpdate();
      await doubleRaf();

      assert.lengthOf(component.contentElement.querySelectorAll('.source-files-widget .visible-file'), 12);
      assert.isNull(component.contentElement.querySelector('.show-all-widget-files-button'));
    });

    it('renders NETWORK_REQUESTS_LIST widget with less than 15 requests, not showing the expand button', async () => {
      function createMockRequest(id: string) {
        return {
          requestId: () => id,
          name: () => id,
          statusCode: 200,
          mimeType: 'text/html',
          transferSize: 1000,
          duration: 1,
        } as unknown as SDK.NetworkRequest.NetworkRequest;
      }

      const requests = [createMockRequest('req1'), createMockRequest('req2')];
      const message: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'widget',
            widgets: [
              {
                name: 'NETWORK_REQUESTS_LIST',
                data: {
                  requests,
                },
              } as unknown as AIAssistanceModel.AiAgent.AiWidget,
            ],
          },
        ],
        rpcId: 99,
        id: '1',
      };

      const targetElement = renderView({message});
      const widgetHeader = await waitFor('.widget-header', targetElement);
      assert.isNotNull(widgetHeader);
      assert.strictEqual(
          widgetHeader.querySelector('.widget-name')?.textContent,
          'Network requests',
      );

      const widgetContainer = (await waitFor(
                                  '.network-requests-widget',
                                  targetElement,
                                  )) as HTMLElement;
      assert.isNotNull(widgetContainer);

      // Verify headers
      const headers = Array
                          .from(
                              widgetContainer.querySelectorAll('table th'),
                              )
                          .map(th => th.id);
      assert.deepEqual(headers, ['name', 'status', 'size', 'time']);

      // Verify that all requests are displayed (table has 1 header row + 2 data rows = 3 rows)
      const rows = widgetContainer.querySelectorAll('table tr');
      assert.lengthOf(rows, 3);

      // Verify that the expand button does NOT exist
      const expandButton = widgetContainer.querySelector(
          'button.show-all-widget-requests-button',
      );
      assert.isNull(expandButton);
    });

    it('renders NETWORK_REQUESTS_LIST widget with more than 15 requests, showing the expand button', async () => {
      function createMockRequest(id: string) {
        return {
          requestId: () => id,
          name: () => id,
          statusCode: 200,
          mimeType: 'text/html',
          transferSize: 1000,
          duration: 1,
        } as unknown as SDK.NetworkRequest.NetworkRequest;
      }

      const requests = Array.from(
          {length: 17},
          (_, i) => createMockRequest(`req${i + 1}`),
      );
      const message: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'widget',
            widgets: [
              {
                name: 'NETWORK_REQUESTS_LIST',
                data: {
                  requests,
                },
              } as unknown as AIAssistanceModel.AiAgent.AiWidget,
            ],
          },
        ],
        rpcId: 99,
        id: '1',
      };

      const targetElement = renderView({message});
      const widgetHeader = await waitFor('.widget-header', targetElement);
      assert.isNotNull(widgetHeader);
      assert.strictEqual(
          widgetHeader.querySelector('.widget-name')?.textContent,
          'Network requests',
      );

      const widgetContainer = (await waitFor(
                                  '.network-requests-widget',
                                  targetElement,
                                  )) as HTMLElement;
      assert.isNotNull(widgetContainer);

      // Verify headers
      const headers = Array
                          .from(
                              widgetContainer.querySelectorAll('table th'),
                              )
                          .map(th => th.id);
      assert.deepEqual(headers, ['name', 'status', 'size', 'time']);

      // Verify that only the first 15 requests are displayed (table has 1 header row + 15 data rows = 16 rows)
      const rowsBefore = widgetContainer.querySelectorAll('table tr');
      assert.lengthOf(rowsBefore, 16);

      // Verify that the expand button exists and has the correct text
      const expandButton = querySelectorErrorOnMissing(
                               widgetContainer,
                               'button.show-all-widget-requests-button',
                               ) as HTMLButtonElement;
      assert.strictEqual(
          expandButton.textContent?.trim(),
          'Show all 17 network requests',
      );
    });

    it('renders the slice range in the NETWORK_REQUESTS_LIST widget header when paginated', async () => {
      const requests = [
        createNetworkRequest({requestId: 'req101', url: 'https://example.com/101'}),
        createNetworkRequest({requestId: 'req102', url: 'https://example.com/102'}),
      ];
      const widget: AIAssistanceModel.AiAgent.NetworkRequestsListAiWidget = {
        name: 'NETWORK_REQUESTS_LIST',
        data: {
          requests,
          pagination: {startIndex: 100, totalCount: 136},
        },
      };
      const message: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [{type: 'widget', widgets: [widget]}],
        rpcId: 99,
        id: '1',
      };

      const targetElement = renderView({message});
      const widgetHeader = await waitFor('.widget-header', targetElement);
      assert.isNotNull(widgetHeader);
      assert.strictEqual(
          widgetHeader.querySelector('.widget-name')?.textContent,
          'Network requests (101\u2013102 of 136)',
      );
    });

    it('labels the expand button with the remaining count when NETWORK_REQUESTS_LIST is paginated', async () => {
      const requests = Array.from(
          {length: 17},
          (_, i) => createNetworkRequest({requestId: `req${i + 1}`, url: `https://example.com/${i + 1}`}),
      );
      const widget: AIAssistanceModel.AiAgent.NetworkRequestsListAiWidget = {
        name: 'NETWORK_REQUESTS_LIST',
        data: {
          requests,
          pagination: {startIndex: 100, totalCount: 117},
        },
      };
      const message: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [{type: 'widget', widgets: [widget]}],
        rpcId: 99,
        id: '1',
      };

      const targetElement = renderView({message});
      const widgetContainer = await waitFor('.network-requests-widget', targetElement);
      assert.instanceOf(widgetContainer, HTMLElement);
      const expandButton = querySelectorErrorOnMissing(
          widgetContainer,
          'button.show-all-widget-requests-button',
      );
      assert.strictEqual(expandButton.textContent?.trim(), 'Show 2 more requests');
    });

    it('uses singular wording when 1 paginated request remains hidden', async () => {
      const requests = Array.from(
          {length: 16},
          (_, i) => createNetworkRequest({requestId: `req${i + 1}`, url: `https://example.com/${i + 1}`}),
      );
      const widget: AIAssistanceModel.AiAgent.NetworkRequestsListAiWidget = {
        name: 'NETWORK_REQUESTS_LIST',
        data: {
          requests,
          pagination: {startIndex: 100, totalCount: 116},
        },
      };
      const message: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [{type: 'widget', widgets: [widget]}],
        rpcId: 99,
        id: '1',
      };

      const targetElement = renderView({message});
      const widgetContainer = await waitFor('.network-requests-widget', targetElement);
      assert.instanceOf(widgetContainer, HTMLElement);
      const expandButton = querySelectorErrorOnMissing(
          widgetContainer,
          'button.show-all-widget-requests-button',
      );
      assert.strictEqual(expandButton.textContent?.trim(), 'Show 1 more request');
    });

    it('renders pending and unknown durations in the NETWORK_REQUESTS_LIST widget time column', async () => {
      const inflight = createNetworkRequest({
        requestId: 'req1',
        url: 'https://example.com/inflight',
      });
      inflight.setIssueTime(1, 1);

      const finishedWithoutTiming = createNetworkRequest({
        requestId: 'req2',
        url: 'https://example.com/finished-no-timing',
        finished: true,
      });

      const preserved = createNetworkRequest({
        requestId: 'req3',
        url: 'https://example.com/preserved',
      });
      preserved.setIssueTime(1, 1);
      preserved.preserved = true;

      const completed = createNetworkRequest({
        requestId: 'req4',
        url: 'https://example.com/completed',
        finished: true,
      });
      completed.setIssueTime(1, 1);
      completed.endTime = 2;

      const widget: AIAssistanceModel.AiAgent.NetworkRequestsListAiWidget = {
        name: 'NETWORK_REQUESTS_LIST',
        data: {
          requests: [inflight, finishedWithoutTiming, preserved, completed],
        },
      };

      const message: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'widget',
            widgets: [widget],
          },
        ],
        rpcId: 99,
        id: '1',
      };

      const targetElement = renderView({message});
      const widgetContainer = await waitFor('.network-requests-widget', targetElement);
      assert.isNotNull(widgetContainer);
      const timeCells =
          Array.from(widgetContainer.querySelectorAll('table tr td:nth-child(4)')).map(td => td.textContent);
      assert.deepEqual(timeCells, ['Pending', '(unknown)', '(unknown)', '1.00\xA0s']);
    });

    it('shows a snackbar with the error message when reveal fails', async () => {
      const root = sinon.createStubInstance(SDK.DOMModel.DOMNodeSnapshot);
      const domModel = sinon.createStubInstance(SDK.DOMModel.DOMModel);
      const target = sinon.createStubInstance(SDK.Target.Target);
      root.domModel.returns(domModel);
      domModel.target.returns(target);
      root.backendNodeId.returns(1 as Protocol.DOM.BackendNodeId);

      const messageWithNamedWidget: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'widget',
            widgets: [
              {
                name: 'DOM_TREE',
                data: {
                  root,
                  title: 'Title' as Platform.UIString.LocalizedString,
                  accessibleRevealLabel: 'Label' as Platform.UIString.LocalizedString,
                },
              },
            ],
          },
        ],
        rpcId: 99,
        id: '1',
      };

      const targetElement = renderView({
        message: messageWithNamedWidget,
      });

      const widgetHeader = (await waitFor(
                               '.widget-header',
                               targetElement,
                               )) as HTMLElement;
      assert.isNotNull(widgetHeader);
      const revealBtn = querySelectorErrorOnMissing(
                            widgetHeader,
                            'devtools-button.widget-reveal-button',
                            ) as HTMLElement;

      const revealError = new Error(
          'Node can’t be found in the current page',
      );
      sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').rejects(revealError);
      const snackbarShowStub = sinon.stub(Snackbars.Snackbar.Snackbar, 'show');
      const snackbarShown = expectCall(snackbarShowStub);

      revealBtn.click();

      await snackbarShown;

      sinon.assert.calledOnceWithExactly(snackbarShowStub, {
        message: 'Node can’t be found in the current page',
      });
    });
    it('renders NETWORK_TRACK widget with correct header and widget element', async () => {
      const parsedTrace = getBaseTraceHandlerData();
      const bounds = microsecondsTraceWindow(100, 200);
      const message: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'widget',
            widgets: [
              {
                name: 'NETWORK_TRACK',
                data: {
                  parsedTrace,
                  bounds,
                },
              },
            ],
          },
        ],
        rpcId: 99,
        id: '1',
      };

      const targetElement =
          renderView({message}, renderElementIntoDOM(new UI.Widget.Widget()).contentElement as HTMLDivElement);
      const widgetHeader = await waitFor('.widget-header', targetElement);
      assert.isNotNull(widgetHeader);
      assert.strictEqual(
          widgetHeader.querySelector('.widget-name')?.textContent,
          'Network activity',
      );

      const devtoolsWidget = await waitFor(
                                 'devtools-widget.network-track-widget',
                                 targetElement,
                                 ) as HTMLElement;
      assert.isNotNull(devtoolsWidget);
      await doubleRaf();
      const container = querySelectorErrorOnMissing(devtoolsWidget, 'devtools-widget.container');
      const canvas = container.shadowRoot?.querySelector('canvas');
      assert.exists(canvas);
      assert.isAtLeast(container.getBoundingClientRect().height, 160);
      assert.isAtLeast(canvas.clientHeight, 158);
      assert.isAbove(canvas.clientWidth, 0);
    });

    it('renders quota error message', async () => {
      const message: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [],
        error: AIAssistanceModel.AiAgent.ErrorType.QUOTA,
        id: '1',
      };

      const targetElement = renderView({message});
      const errorP = targetElement.querySelector('.error');
      assert.isNotNull(errorP);
      assert.strictEqual(
          errorP?.textContent,
          'You reached your limit for AI assistance requests. Try again later.',
      );
    });

    it('renders payload too large error message', async () => {
      const message: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [],
        error: AIAssistanceModel.AiAgent.ErrorType.PAYLOAD_TOO_LARGE,
        id: '1',
      };

      const targetElement = renderView({message});
      const errorP = targetElement.querySelector('.error');
      assert.isNotNull(errorP);
      assert.strictEqual(
          errorP?.textContent,
          'The request payload is too large. Please try a smaller image or a screenshot.',
      );
    });

    it('renders verification link when validationUrl is present', () => {
      const target = renderView({
        message: {
          entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
          parts: [],
          error: AIAssistanceModel.AiAgent.ErrorType.VALIDATION_REQUIRED,
          validationUrl: urlString`https://accounts.google.com/v`,
          id: '1',
        },
      });
      const link = target.querySelector('.error devtools-link');
      assert.strictEqual(link?.getAttribute('href'), 'https://accounts.google.com/v');
    });

    it('renders generic error without link when validationUrl is absent', () => {
      const target = renderView({
        message: {
          entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
          parts: [],
          error: AIAssistanceModel.AiAgent.ErrorType.VALIDATION_REQUIRED,
          id: '2',
        },
      });
      assert.isNull(target.querySelector('.error devtools-link'));
      assert.include(target.querySelector('.error')?.textContent ?? '', 'Something unforeseen happened');
    });

    it('renders LIGHTHOUSE_REPORT widget as revealer-only when score gauges cannot be rendered', async () => {
      const mockReport = {
        lighthouseVersion: '12.0.0',
        fetchTime: '2026-08-13T09:00:00.000Z',
        configSettings: {
          gatherMode: 'snapshot',
        },
      } as unknown as LighthouseModel.ReporterTypes.ActiveLighthouseReport['report'];

      const message: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'widget',
            widgets: [
              {
                name: 'LIGHTHOUSE_REPORT',
                data: {
                  report: mockReport,
                  snapshotReport: true,
                },
              },
            ],
          },
        ],
        rpcId: 99,
        id: '1',
      };

      const targetElement = renderView({message});
      const revealerContainer =
          await waitFor<HTMLElement>('.widget-and-revealer-container.revealer-only', targetElement);
      assert.isNotNull(revealerContainer);

      const revealBtn = querySelectorErrorOnMissing(
                            revealerContainer,
                            'devtools-button.widget-reveal-button',
                            ) as HTMLElement;
      assert.strictEqual(revealBtn.textContent?.trim(), 'Reveal Lighthouse report');
      assert.strictEqual(revealBtn.getAttribute('accessiblelabel'), 'Reveal Lighthouse report');

      const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();
      revealBtn.click();
      sinon.assert.calledOnce(revealStub);
      const [revealedObject] = revealStub.getCall(0).args;
      assert.instanceOf(revealedObject, LighthouseModel.ReporterTypes.ActiveLighthouseReport);
      assert.strictEqual((revealedObject as LighthouseModel.ReporterTypes.ActiveLighthouseReport).report, mockReport);
    });

    it('does not render empty step-widgets-wrapper when step widgets return nothing', () => {
      const step: AiAssistance.ChatMessage.Step = {
        title: 'Investigating',
        state: {type: 'completed'},
        output: 'result',
        widgets: [],
      };
      const container = document.createElement('div');
      // Steps are rendered by WalkthroughView, so call renderStep directly.
      // An empty widget list renders synchronously, so no wait is needed.
      Lit.render(AiAssistance.ChatMessage.renderStep({
        step,
        markdownRenderer: new AiAssistance.MarkdownRendererWithCodeBlock(),
        isLast: true,
      }),
                 container);
      assert.isNotNull(container.querySelector('details'));
      assert.isNull(container.querySelector('.step-widgets-wrapper'));
    });

    it('keeps the page tool call in a completed step', () => {
      const step: AiAssistance.ChatMessage.Step = {
        state: {type: 'completed'},
        title: 'Calling a page tool',
        output: '{}',
        action: PAGE_TOOL_ACTION,
      };
      const container = document.createElement('div');
      Lit.render(AiAssistance.ChatMessage.renderStep({
        step,
        markdownRenderer: new AiAssistance.MarkdownRendererWithCodeBlock(),
        isLast: true,
      }),
                 container);

      const code = querySelectorErrorOnMissing(container, '.page-tool-call code');
      assert.strictEqual(code.textContent, 'search_books');
      const codeBlock =
          querySelectorErrorOnMissing<HTMLElement&{code: string}>(container, 'devtools-code-block.page-tool-arguments');
      assert.strictEqual(codeBlock.code, PAGE_TOOL_ACTION.argumentsJson);
      const details = querySelectorErrorOnMissing(container, 'details.step');
      assert.isFalse(details.classList.contains('empty'));
    });

    it('renders SOURCE_FILE widget using displayName for root document URLs and reveals the file on click',
       async () => {
         const universe = new TestUniverse();
         const {uiSourceCode} = createContentProviderUISourceCode({
           url: urlString`https://example.com/`,
           mimeType: 'text/html',
           projectType: Workspace.Workspace.projectTypes.Network,
           universe,
         });
         const message: AiAssistance.ChatMessage.ModelChatMessage = {
           entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
           parts: [
             {
               type: 'widget',
               widgets: [
                 {
                   name: 'SOURCE_FILE',
                   data: {uiSourceCode},
                 },
               ],
             },
           ],
           rpcId: 99,
           id: '1',
         };

         const targetElement = renderView({message});
         const revealerContainer =
             await waitFor<HTMLElement>('.widget-and-revealer-container.revealer-only', targetElement);
         assert.exists(revealerContainer);

         const revealBtn = querySelectorErrorOnMissing(revealerContainer, 'devtools-button.widget-reveal-button');
         assert.strictEqual(revealBtn.textContent?.trim(), 'Show (index)');
         assert.strictEqual(revealBtn.getAttribute('accessiblelabel'), 'Show (index)');

         const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();
         revealBtn.click();
         sinon.assert.calledOnceWithExactly(revealStub, uiSourceCode, false);
       });

    it('shows snackbar when revealing a file row inside SOURCE_FILES_LIST fails', async () => {
      const universe = new TestUniverse();
      const {uiSourceCodes: [file1, file2]} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`https://example.com/a.js`,
            mimeType: 'application/javascript',
          },
          {
            url: urlString`https://example.com/b.js`,
            mimeType: 'application/javascript',
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        universe,
      });
      const message: AiAssistance.ChatMessage.ModelChatMessage = {
        entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
        parts: [
          {
            type: 'widget',
            widgets: [
              {
                name: 'SOURCE_FILES_LIST',
                data: {uiSourceCodes: [file1, file2]},
              },
            ],
          },
        ],
        rpcId: 99,
        id: '1',
      };

      const targetElement = renderView({message});
      const fileBtn = await waitFor<HTMLElement>('.source-files-widget .visible-file', targetElement);
      assert.exists(fileBtn);

      sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').rejects(new Error('File unavailable'));
      const snackbarShowStub = sinon.stub(Snackbars.Snackbar.Snackbar, 'show');
      const snackbarShown = expectCall(snackbarShowStub);

      fileBtn.click();
      await snackbarShown;
      sinon.assert.calledOnceWithExactly(snackbarShowStub, {message: 'File unavailable'});
    });
  });

  describe('closing fence normalization', () => {
    const overIndentedMarkdown = [
      '1. **Fix**:',
      '  ```ts',
      '  const a = 1;',
      '    ```',
      '2. **Standardize**: ok',
    ].join('\n');

    function getRenderedCodeAndListRaw(renderTokenSpy: sinon.SinonSpy):
        {codeText: string, hasStandardizeList: boolean} {
      const tokens = renderTokenSpy.args.map(([token]) => token);
      const codeToken = tokens.find(token => token.type === 'code');
      assert.exists(codeToken);
      return {
        codeText: 'text' in codeToken && typeof codeToken.text === 'string' ? codeToken.text : '',
        hasStandardizeList: tokens.some(
            token => token.type === 'list' && typeof token.raw === 'string' && token.raw.includes('Standardize'),
            ),
      };
    }

    it('normalizes over-indented closing code fences in model answer messages', () => {
      const markdownRenderer = new AiAssistance.MarkdownRendererWithCodeBlock();
      const renderTokenSpy = sinon.spy(markdownRenderer, 'renderToken');
      renderView({
        markdownRenderer,
        message: {
          entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
          parts: [
            {
              type: 'answer',
              text: overIndentedMarkdown,
            },
          ],
          rpcId: 99,
          id: '1',
        },
      });

      const {codeText, hasStandardizeList} = getRenderedCodeAndListRaw(renderTokenSpy);
      assert.strictEqual(codeText, 'const a = 1;');
      assert.isTrue(hasStandardizeList);
    });

    it('normalizes over-indented closing code fences in step thoughts', () => {
      const markdownRenderer = new AiAssistance.MarkdownRendererWithCodeBlock();
      const renderTokenSpy = sinon.spy(markdownRenderer, 'renderToken');
      Lit.render(
          AiAssistance.ChatMessage.renderStep({
            step: {
              state: {type: 'completed'},
              thought: overIndentedMarkdown,
            },
            markdownRenderer,
            isLast: true,
          }),
          document.createElement('div'),
      );

      const {codeText, hasStandardizeList} = getRenderedCodeAndListRaw(renderTokenSpy);
      assert.strictEqual(codeText, 'const a = 1;');
      assert.isTrue(hasStandardizeList);
    });

    it('leaves user messages unnormalized', () => {
      const markdownRenderer = new AiAssistance.MarkdownRendererWithCodeBlock();
      const renderTokenSpy = sinon.spy(markdownRenderer, 'renderToken');
      renderView({
        markdownRenderer,
        message: {
          entity: AiAssistance.ChatMessage.ChatMessageEntity.USER,
          text: overIndentedMarkdown,
          id: '1',
        },
      });

      const {codeText, hasStandardizeList} = getRenderedCodeAndListRaw(renderTokenSpy);
      assert.include(codeText, 'Standardize');
      assert.isFalse(hasStandardizeList);
    });
  });
});
