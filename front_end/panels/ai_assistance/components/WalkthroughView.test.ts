// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import type * as AiAssistanceModel from '../../../models/ai_assistance/ai_assistance.js';
import {assertScreenshot, querySelectorErrorOnMissing, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {makeFakeParsedTrace} from '../../../testing/TraceHelpers.js';
import type {Icon} from '../../../ui/kit/kit.js';
import * as Lit from '../../../ui/lit/lit.js';
import * as AiAssistance from '../ai_assistance.js';

describe('WalkthroughView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  const {WalkthroughView} = AiAssistance.WalkthroughView;

  async function makeWalkthrough(state: {
    isLoading: boolean,
    message: AiAssistance.ChatMessage.ModelChatMessage|null,
    isInlined: boolean,
    isExpanded: boolean,
    prompt?: string,
    element?: HTMLElement,
    renderOptions?: {includeCommonStyles?: boolean, width?: number},
  }): Promise<AiAssistance.WalkthroughView.WalkthroughView> {
    const view = new WalkthroughView(state.element);
    view.isLoading = state.isLoading;
    view.message = state.message;
    view.isInlined = state.isInlined;
    view.isExpanded = state.isExpanded;
    view.prompt = state.prompt ?? '';
    view.markdownRenderer = new AiAssistance.MarkdownRendererWithCodeBlock();

    renderElementIntoDOM(view, state.renderOptions);
    view.performUpdate();
    await view.updateComplete;
    return view;
  }

  it('renders empty state when there is no messsage', async () => {
    const view = await makeWalkthrough({
      isLoading: false,
      message: null,
      isInlined: false,
      isExpanded: false,
    });

    const emptyState = view.contentElement.querySelector('.empty-state');
    assert.isNotNull(emptyState);
    assert.include(emptyState?.textContent, 'No walkthrough steps available yet.');
  });

  it('renders empty state when there is a message but it has no steps', async () => {
    const emptyMessage: AiAssistance.ChatMessage.ModelChatMessage = {
      entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
      id: '1',
      parts: [],
    };
    const view = await makeWalkthrough({
      isLoading: false,
      message: emptyMessage,
      isInlined: false,
      isExpanded: false,
    });

    const emptyState = view.contentElement.querySelector('.empty-state');
    assert.isNotNull(emptyState);
    assert.include(emptyState?.textContent, 'No walkthrough steps available yet.');
  });

  it('can render a step correctly when expanded', async () => {
    const message: AiAssistance.ChatMessage.ModelChatMessage = {
      entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
      id: '1',
      parts: [{
        type: 'step',
        step: {
          state: {type: 'completed'},
          title: 'Test step 1',
        },
      }],
    };
    const view = await makeWalkthrough({
      isLoading: false,
      message,
      isInlined: false,
      isExpanded: true,
    });

    const stepsWrapper = querySelectorErrorOnMissing(view.contentElement, '.step-wrapper');
    assert.lengthOf(stepsWrapper.children, 1);
    const stepTitle = querySelectorErrorOnMissing(stepsWrapper, '.title');
    assert.strictEqual(stepTitle.innerText, 'Test step 1');
    assert.strictEqual(stepTitle.getAttribute('aria-label'), 'Test step 1');
  });

  it('does not render steps that require approval', async () => {
    const message: AiAssistance.ChatMessage.ModelChatMessage = {
      entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
      id: '1',
      parts: [
        {
          type: 'step',
          step: {
            state: {type: 'completed'},
            title: 'Normal step',
          },
        },
        {
          type: 'step',
          step: {
            state: {
              type: 'needs_approval',
              sideEffectDialog: {
                description: 'Confirm this action',
                onAnswer: () => {},
              },
            },
            title: 'Approval step',
          },
        },
      ],
    };
    const view = await makeWalkthrough({
      isLoading: false,
      message,
      isInlined: false,
      isExpanded: true,
    });

    const steps = view.contentElement.querySelectorAll('.walkthrough-step');
    assert.lengthOf(steps, 1);
    assert.strictEqual(querySelectorErrorOnMissing(steps[0] as HTMLElement, '.title').innerText, 'Normal step');
    assert.notInclude(view.contentElement.textContent, 'Approval step');
  });

  it('renders canceled steps in the walkthrough', async () => {
    const message: AiAssistance.ChatMessage.ModelChatMessage = {
      entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
      id: '1',
      parts: [
        {
          type: 'step',
          step: {
            state: {type: 'canceled'},
            title: 'Canceled step',
            action: {kind: 'call', code: 'doSomethingDangerous()'},
          },
        },
      ],
    };
    const view = await makeWalkthrough({
      isLoading: false,
      message,
      isInlined: false,
      isExpanded: true,
    });

    const steps = view.contentElement.querySelectorAll('.walkthrough-step');
    assert.lengthOf(steps, 1);
    assert.strictEqual(querySelectorErrorOnMissing(steps[0] as HTMLElement, '.title').innerText, 'Canceled step');
    const indicator = querySelectorErrorOnMissing(steps[0] as HTMLElement, 'devtools-icon.indicator');
    assert.strictEqual(indicator.getAttribute('aria-label'), 'Aborted');
  });

  it('uses the title of the last step (even if it requires approval) for the walkthrough header', async () => {
    const message: AiAssistance.ChatMessage.ModelChatMessage = {
      entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
      id: '1',
      parts: [
        {
          type: 'step',
          step: {
            state: {type: 'completed'},
            title: 'Analyzing data',
          },
        },
        {
          type: 'step',
          step: {
            state: {
              type: 'needs_approval',
              sideEffectDialog: {
                description: 'Confirm this action',
                onAnswer: () => {},
              },
            },
            title: 'Running JS',
          },
        },
      ],
    };

    const view = await makeWalkthrough({
      isLoading: true,
      message,
      isInlined: true,
      isExpanded: false,
    });

    const summary = querySelectorErrorOnMissing(view.contentElement, 'summary');
    assert.strictEqual(summary.innerText.trim(), 'Running JS');
  });

  it('renders the details/summary in inline mode', async () => {
    const message: AiAssistance.ChatMessage.ModelChatMessage = {
      entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
      id: '1',
      parts: [{
        type: 'step',
        step: {
          state: {type: 'completed'},
          title: 'Test step 1',
        },
      }],
    };
    const view = await makeWalkthrough({
      isLoading: false,
      message,
      isInlined: true,
      isExpanded: true,
    });

    const inlineWalkthrough = querySelectorErrorOnMissing(view.contentElement, '.walkthrough-inline');
    assert.isTrue(inlineWalkthrough.hasAttribute('open'));

    view.isExpanded = false;
    await view.updateComplete;
    assert.isFalse(inlineWalkthrough.hasAttribute('open'));
  });

  it('renders spinner with aria-label when loading', async () => {
    const message: AiAssistance.ChatMessage.ModelChatMessage = {
      entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
      id: '1',
      parts: [{
        type: 'step',
        step: {
          state: {type: 'in_progress'},
          title: 'Test step 1',
        },
      }],
    };
    const view = await makeWalkthrough({
      isLoading: true,
      message,
      isInlined: true,
      isExpanded: true,
    });

    const headerSpinner = view.contentElement.querySelector('.inline-icon devtools-spinner');
    assert.isNotNull(headerSpinner);
    assert.strictEqual(headerSpinner?.getAttribute('aria-label'), 'In progress');

    const stepSpinner = view.contentElement.querySelector('.summary devtools-spinner');
    assert.isNotNull(stepSpinner);
    assert.strictEqual(stepSpinner?.getAttribute('aria-label'), 'In progress');
  });

  it('renders the titlebar in sidebar mode', async () => {
    const message: AiAssistance.ChatMessage.ModelChatMessage = {
      entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
      id: '1',
      parts: [{
        type: 'step',
        step: {
          state: {type: 'completed'},
          title: 'Test step 1',
        },
      }],
    };
    const view = await makeWalkthrough({
      isLoading: false,
      message,
      isInlined: false,
      isExpanded: true,
    });

    const title = querySelectorErrorOnMissing(view.contentElement, '.walkthrough-title');
    assert.strictEqual(title.innerText, 'Agent walkthrough');
  });

  it('renders an expanded walkthrough screenshot', async () => {
    const message: AiAssistance.ChatMessage.ModelChatMessage = {
      entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
      id: '1',
      parts: [
        {
          type: 'step',
          step: {
            state: {type: 'completed'},
            title: 'Inspecting page layout',
            thought: 'Checking the computed flex styles on the container.',
            action: {kind: 'call', code: 'getComputedStyle($0).display'},
            output: '"flex"',
          },
        },
        {
          type: 'step',
          step: {
            state: {type: 'completed'},
            title: 'Checking child alignment',
            thought: 'Verifying alignment properties on child elements.',
          },
        },
      ],
    };

    await makeWalkthrough({
      isLoading: false,
      message,
      isInlined: true,
      isExpanded: true,
      element: document.createElement('devtools-widget'),
      renderOptions: {includeCommonStyles: true, width: 600},
    });

    await assertScreenshot('ai_assistance/walkthrough_view.png');
  });

  it('calls scrollIntoView on the last step when it is loading', async () => {
    const message: AiAssistance.ChatMessage.ModelChatMessage = {
      entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
      id: '1',
      parts: [
        {
          type: 'step',
          step: {
            state: {type: 'completed'},
            title: 'Step 1',
            widgets: [
              {
                name: 'CORE_VITALS',
                data: {
                  insightSetKey: 'test-key',
                  parsedTrace: makeFakeParsedTrace(),
                },
              } as unknown as AiAssistanceModel.AiAgent.AiWidget,
            ],
          },
        },
        {type: 'step', step: {state: {type: 'completed'}, title: 'Step 2', widgets: []}},
      ],
    };

    const view = new WalkthroughView();
    renderElementIntoDOM(view);
    view.markdownRenderer = new AiAssistance.MarkdownRendererWithCodeBlock();
    view.isLoading = true;

    const scrollIntoViewSpy = sinon.spy(HTMLElement.prototype, 'scrollIntoView');

    view.message = message;
    view.performUpdate();
    await view.updateComplete;

    // We need to wait for the requestAnimationFrame in scrollToBottom
    await new Promise(resolve => window.requestAnimationFrame(resolve));

    const steps = view.contentElement.querySelectorAll('.walkthrough-step');
    const lastStep = steps[steps.length - 1] as HTMLElement;

    // Verify it was called with the right options
    sinon.assert.calledWithMatch(scrollIntoViewSpy, {behavior: 'smooth', block: 'end'});
    // Verify it was called on the last element
    sinon.assert.calledOn(scrollIntoViewSpy, lastStep);
  });

  it('does not call scrollIntoView on the last step when it is not loading', async () => {
    const message: AiAssistance.ChatMessage.ModelChatMessage = {
      entity: AiAssistance.ChatMessage.ChatMessageEntity.MODEL,
      id: '1',
      parts: [
        {type: 'step', step: {state: {type: 'completed'}, title: 'Step 1', widgets: []}},
      ],
    };

    const view = new WalkthroughView();
    renderElementIntoDOM(view);
    view.markdownRenderer = new AiAssistance.MarkdownRendererWithCodeBlock();
    view.isLoading = false;

    const scrollIntoViewSpy = sinon.spy(HTMLElement.prototype, 'scrollIntoView');

    view.message = message;
    view.performUpdate();
    await view.updateComplete;

    // We need to wait for the requestAnimationFrame in scrollToBottom
    await new Promise(resolve => window.requestAnimationFrame(resolve));

    // Verify it was NOT called
    sinon.assert.notCalled(scrollIntoViewSpy);
  });

  describe('walkthrough titles', () => {
    it('returns the correct walkthrough title when not loading', () => {
      const lastStep: AiAssistance.ChatMessage.Step = {state: {type: 'completed'}, title: 'Step 1'};
      assert.strictEqual(
          AiAssistance.WalkthroughView.walkthroughTitle({
            isLoading: false,
            hasWidgets: false,
            lastStep,
          }),
          'Show thinking');

      assert.strictEqual(
          AiAssistance.WalkthroughView.walkthroughTitle({
            isLoading: false,
            hasWidgets: true,
            lastStep,
          }),
          'Show agent walkthrough');
    });

    it('returns the step title when loading', () => {
      const lastStep: AiAssistance.ChatMessage.Step = {state: {type: 'in_progress'}, title: 'Investigating...'};
      assert.strictEqual(
          AiAssistance.WalkthroughView.walkthroughTitle({
            isLoading: true,
            hasWidgets: false,
            lastStep,
          }),
          'Investigating...');
    });

    it('returns the correct walkthrough close title', () => {
      assert.strictEqual(
          AiAssistance.WalkthroughView.walkthroughCloseTitle({
            hasWidgets: false,
          }),
          'Hide thinking');

      assert.strictEqual(
          AiAssistance.WalkthroughView.walkthroughCloseTitle({
            hasWidgets: true,
          }),
          'Hide agent walkthrough');

      assert.strictEqual(
          AiAssistance.WalkthroughView.walkthroughCloseTitle({
            hasWidgets: false,
            isInlined: true,
          }),
          'Agent walkthrough');

      assert.strictEqual(
          AiAssistance.WalkthroughView.walkthroughCloseTitle({
            hasWidgets: true,
            isInlined: true,
          }),
          'Agent walkthrough');
    });
  });

  describe('renderStep status icons', () => {
    function testStepBadge(step: AiAssistance.ChatMessage.Step, expectedLabel: string, expectedIcon: string) {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      Lit.render(
          AiAssistance.ChatMessage.renderStep({
            step,
            markdownRenderer: new AiAssistance.MarkdownRendererWithCodeBlock(),
            isLast: true,
          }),
          container);

      const indicator = container.querySelector('.indicator');
      assert.isNotNull(indicator);
      assert.strictEqual(indicator?.getAttribute('aria-label'), expectedLabel);
      assert.strictEqual((indicator as Icon).name, expectedIcon);
    }

    it('renders pause icon with Paused label', () => {
      testStepBadge({
        state: {
          type: 'needs_approval',
          sideEffectDialog: {description: 'Confirm', onAnswer: () => {}},
        },
      },
                    'Paused', 'pause-circle');
    });

    it('renders cross icon with Aborted label when canceled', () => {
      testStepBadge({
        state: {type: 'canceled'},
      },
                    'Aborted', 'cross');
    });

    it('renders checkmark icon with Completed label', () => {
      testStepBadge({
        state: {type: 'completed'},
      },
                    'Completed', 'checkmark');
    });
  });
});
