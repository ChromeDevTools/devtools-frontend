// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {cleanTestDOM} from '../../testing/DOMHooks.js';
import {createTarget, waitFor} from '../../testing/EnvironmentHelpers.js';
import {expectCall} from '../../testing/ExpectStubCall.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub, type ViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Animation from './animation.js';

const TIME_ANIMATION_PAYLOAD = {
  id: 'animation-id',
  name: 'animation-name',
  pausedState: false,
  playState: 'running',
  playbackRate: 1,
  startTime: 42,
  currentTime: 0,
  type: Protocol.Animation.AnimationType.CSSAnimation,
  source: {
    delay: 0,
    endDelay: 0,
    duration: 10000,
    backendNodeId: 42 as Protocol.DOM.BackendNodeId,
  } as Protocol.Animation.AnimationEffect,
};

const SDA_ANIMATION_PAYLOAD = {
  id: 'animation-id',
  name: 'animation-name',
  pausedState: false,
  playState: 'running',
  playbackRate: 1,
  startTime: 42,
  currentTime: 0,
  type: Protocol.Animation.AnimationType.CSSAnimation,
  source: {
    delay: 0,
    endDelay: 0,
    duration: 10000,
    backendNodeId: 42 as Protocol.DOM.BackendNodeId,
  } as Protocol.Animation.AnimationEffect,
  viewOrScrollTimeline: {
    axis: Protocol.DOM.ScrollOrientation.Vertical,
    sourceNodeId: 42 as Protocol.DOM.BackendNodeId,
    startOffset: 42,
    endOffset: 142,
  },
};

interface AnimationDOMNodeStubs {
  verticalScrollRange: sinon.SinonStub;
  horizontalScrollRange: sinon.SinonStub;
  scrollLeft: sinon.SinonStub;
  scrollTop: sinon.SinonStub;
  addScrollEventListener: sinon.SinonStub;
  removeScrollEventListener: sinon.SinonStub;
}
class ManualPromise {
  #waitPromise: Promise<void>;
  #resolveFn: () => void;
  constructor() {
    const {resolve, promise} = Promise.withResolvers<void>();

    this.#waitPromise = promise;
    this.#resolveFn = resolve;
  }

  resolve() {
    this.#resolveFn();
  }

  wait() {
    return this.#waitPromise;
  }
}

const stubAnimationGroup = () => {
  sinon.stub(SDK.AnimationModel.AnimationGroup.prototype, 'scrollNode')
      .resolves(new SDK.AnimationModel.AnimationDOMNode(null as unknown as SDK.DOMModel.DOMNode));
};

const stubAnimationDOMNode = (): AnimationDOMNodeStubs => {
  const verticalScrollRange =
      sinon.stub(SDK.AnimationModel.AnimationDOMNode.prototype, 'verticalScrollRange').resolves(100);
  const horizontalScrollRange =
      sinon.stub(SDK.AnimationModel.AnimationDOMNode.prototype, 'horizontalScrollRange').resolves(100);
  const scrollLeft = sinon.stub(SDK.AnimationModel.AnimationDOMNode.prototype, 'scrollLeft').resolves(10);
  const scrollTop = sinon.stub(SDK.AnimationModel.AnimationDOMNode.prototype, 'scrollTop').resolves(10);
  const addScrollEventListener =
      sinon.stub(SDK.AnimationModel.AnimationDOMNode.prototype, 'addScrollEventListener').resolves();
  const removeScrollEventListener =
      sinon.stub(SDK.AnimationModel.AnimationDOMNode.prototype, 'removeScrollEventListener').resolves();
  return {
    verticalScrollRange,
    horizontalScrollRange,
    scrollLeft,
    scrollTop,
    addScrollEventListener,
    removeScrollEventListener,
  };
};

describe('AnimationTimeline', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let target: SDK.Target.Target;
  let view: Animation.AnimationTimeline.AnimationTimeline;

  beforeEach(() => {
    target = createTarget();

    const runtimeAgent = target.model(SDK.RuntimeModel.RuntimeModel)?.agent!;

    const stub = sinon.stub(runtimeAgent, 'invoke_evaluate');
    stub.callsFake(params => {
      if (params.expression === 'window.devicePixelRatio') {
        return Promise.resolve({
          result: {
            type: 'number' as Protocol.Runtime.RemoteObjectType,
            value: 1,
          },
          getError: () => undefined,
        });
      }

      return stub.wrappedMethod(params);
    });
  });

  afterEach(async () => {
    view.detach();
    cleanTestDOM();
    await raf();
  });

  const updatesUiOnEvent = (inScope: boolean) => async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(inScope ? target : null);
    const model = target.model(SDK.AnimationModel.AnimationModel);
    assert.exists(model);

    view = Animation.AnimationTimeline.AnimationTimeline.instance({forceNew: true});
    view.markAsRoot();
    renderElementIntoDOM(view);
    await view.updateComplete;

    const previewContainer = view.contentElement.querySelector<HTMLElement>('.animation-timeline-buffer');
    assert.exists(previewContainer);

    await model.animationStarted({
      id: 'id',
      name: 'name',
      pausedState: false,
      playState: 'playState',
      playbackRate: 1,
      startTime: 42,
      currentTime: 43,
      type: Protocol.Animation.AnimationType.CSSAnimation,
      source: {
        delay: 0,
        duration: 1001,
        backendNodeId: 42 as Protocol.DOM.BackendNodeId,
      } as Protocol.Animation.AnimationEffect,
    });

    if (inScope) {
      await expectCall(sinon.stub(view, 'previewsCreatedForTest'));
      await view.updateComplete;
    }
    const preview = previewContainer.querySelectorAll('.animation-buffer-preview');
    assert.lengthOf(preview, inScope ? 1 : 0);
  };

  it('updates UI on in scope animation group start', updatesUiOnEvent(true));
  it('does not update UI on out of scope animation group start', updatesUiOnEvent(false));

  describe('suspended animation inspection', () => {
    let targetManager: SDK.TargetManager.TargetManager;
    let allTargetsSuspended: sinon.SinonStub;

    beforeEach(async () => {
      targetManager = SDK.TargetManager.TargetManager.instance();
      allTargetsSuspended = sinon.stub(targetManager, 'allTargetsSuspended').returns(false);
      view = Animation.AnimationTimeline.AnimationTimeline.instance({forceNew: true});
      renderElementIntoDOM(view);
      await view.updateComplete;
    });

    const setSuspended = async(suspended: boolean): Promise<void> => {
      allTargetsSuspended.returns(suspended);
      targetManager.dispatchEventToListeners(SDK.TargetManager.Events.SUSPEND_STATE_CHANGED);
      await view.updateComplete;
    };

    const resetAnimationModel = async(): Promise<void> => {
      const animationModel = target.model(SDK.AnimationModel.AnimationModel);
      assert.exists(animationModel);
      animationModel.dispatchEventToListeners(SDK.AnimationModel.Events.ModelReset);
      await view.updateComplete;
    };

    const assertControlsDisabled = (disabled: boolean): void => {
      const toolbar = view.contentElement.querySelector('.animation-timeline-toolbar');
      assert.exists(toolbar);
      const buttons = toolbar.querySelectorAll('devtools-button');
      assert.lengthOf(buttons, 2);
      for (const button of buttons) {
        assert.strictEqual(button.disabled, disabled);
      }
      const speedButtons = view.contentElement.querySelectorAll<HTMLButtonElement>('.animation-playback-rate-button');
      assert.lengthOf(speedButtons, Animation.AnimationTimeline.GlobalPlaybackRates.length);
      for (const button of speedButtons) {
        assert.strictEqual(button.disabled, disabled);
      }
    };

    it('disables clear, pause, and speed controls while suspended and restores them on resume', async () => {
      assertControlsDisabled(false);
      await setSuspended(true);
      assertControlsDisabled(true);

      const animationModel = target.model(SDK.AnimationModel.AnimationModel);
      assert.exists(animationModel);
      const setPlaybackRate = sinon.spy(animationModel, 'setPlaybackRate');
      const toolbar = view.contentElement.querySelector('.animation-timeline-toolbar');
      assert.exists(toolbar);
      for (const button of toolbar.querySelectorAll('devtools-button')) {
        button.click();
      }
      for (const button of view.contentElement.querySelectorAll<HTMLButtonElement>('.animation-playback-rate-button')) {
        button.click();
      }
      sinon.assert.notCalled(setPlaybackRate);

      await resetAnimationModel();
      assertControlsDisabled(true);

      await setSuspended(false);
      assertControlsDisabled(false);
    });

    it('shows a paused status during suspension and restores the preview bar on resume', async () => {
      const previewBar = view.contentElement.querySelector<HTMLElement>('.animation-timeline-buffer');
      const pausedStatus = view.contentElement.querySelector<HTMLElement>('.animation-timeline-paused');
      const playbackArea = view.contentElement.querySelector<HTMLElement>('.animation-timeline-header');
      const waitingHint = view.contentElement.querySelector<HTMLElement>('.animation-timeline-buffer-hint');
      assert.exists(previewBar);
      assert.exists(pausedStatus);
      assert.exists(playbackArea);
      assert.exists(waitingHint);
      assert.isTrue(previewBar.checkVisibility({visibilityProperty: true}));
      assert.isTrue(pausedStatus.hidden);
      assert.isTrue(playbackArea.checkVisibility({visibilityProperty: true}));
      assert.isTrue(waitingHint.checkVisibility({visibilityProperty: true}));

      await setSuspended(true);
      assert.isFalse(previewBar.checkVisibility({visibilityProperty: true}));
      assert.isFalse(pausedStatus.hidden);
      assert.isFalse(playbackArea.checkVisibility({visibilityProperty: true}));
      assert.isFalse(waitingHint.checkVisibility({visibilityProperty: true}));
      assert.strictEqual(pausedStatus.getAttribute('role'), 'status');

      await resetAnimationModel();
      assert.isFalse(pausedStatus.hidden);

      await setSuspended(false);
      assert.isTrue(previewBar.checkVisibility({visibilityProperty: true}));
      assert.isTrue(pausedStatus.hidden);
      assert.isTrue(playbackArea.checkVisibility({visibilityProperty: true}));
      assert.isTrue(waitingHint.checkVisibility({visibilityProperty: true}));
    });

    it('refreshes the paused status when shown after the suspension state changes while hidden', async () => {
      view.detach();
      allTargetsSuspended.returns(true);
      targetManager.dispatchEventToListeners(SDK.TargetManager.Events.SUSPEND_STATE_CHANGED);
      renderElementIntoDOM(view);
      await view.updateComplete;

      const pausedStatus = view.contentElement.querySelector<HTMLElement>('.animation-timeline-paused');
      assert.exists(pausedStatus);
      assert.isFalse(pausedStatus.hidden);
      assertControlsDisabled(true);

      view.detach();
      allTargetsSuspended.returns(false);
      targetManager.dispatchEventToListeners(SDK.TargetManager.Events.SUSPEND_STATE_CHANGED);
      renderElementIntoDOM(view);
      await view.updateComplete;
      assert.isTrue(pausedStatus.hidden);
      assertControlsDisabled(false);
    });
  });

  describe('replaying closed animation groups', () => {
    let model: SDK.AnimationModel.AnimationModel;
    let clearButton: HTMLElement;
    let previewsCreated: sinon.SinonStub;
    let group: SDK.AnimationModel.AnimationGroup;

    beforeEach(async () => {
      const animationModel = target.model(SDK.AnimationModel.AnimationModel);
      assert.exists(animationModel);
      model = animationModel;

      view = new Animation.AnimationTimeline.AnimationTimeline();
      view.markAsRoot();
      renderElementIntoDOM(view);
      await view.updateComplete;
      const button = view.contentElement.querySelector<HTMLElement>('devtools-button[title="Clear all"]');
      assert.exists(button);
      clearButton = button;
      previewsCreated = sinon.stub(view, 'previewsCreatedForTest');
      const previewCreated = expectCall(previewsCreated);
      await model.animationStarted(TIME_ANIMATION_PAYLOAD);
      await previewCreated;

      assert.lengthOf(view.groupBuffer, 1);
      group = view.groupBuffer[0];
    });

    const getPreviews = async(): Promise<UI.Widget.Widget[]> => {
      await view.updateComplete;
      return [...view.contentElement.querySelectorAll<HTMLElement>('.preview-ui-container > devtools-widget')].map(
          element => {
            const preview = UI.Widget.Widget.get(element);
            assert.exists(preview);
            return preview;
          });
    };

    const closeGroup = async(): Promise<void> => {
      const [preview] = await getPreviews();
      assert.exists(preview);
      await waitFor('.animation-remove-button', preview.contentElement);
      const removeButton = preview.contentElement.querySelector<HTMLButtonElement>('.animation-remove-button');
      assert.exists(removeButton);
      removeButton.click();
    };

    const clearGroups = (): void => {
      clearButton.click();
    };

    // Wait for child previews to render, then verify state and DOM agree so stale or duplicate previews cannot hide.
    const assertPreviewCount = async(count: number): Promise<void> => {
      assert.lengthOf(view.groupBuffer, count);
      const previews = await getPreviews();
      assert.lengthOf(previews, count);
      for (const preview of previews) {
        await waitFor('.animation-buffer-preview', preview.contentElement);
      }
      assert.lengthOf(view.contentElement.querySelectorAll('.animation-buffer-preview'), count);
    };

    for (const {description, close} of [{description: 'closing one group', close: closeGroup},
                                        {description: 'clearing all groups', close: clearGroups},
    ]) {
      describe(description, () => {
        it('restores the preview when a known animation runs again', async () => {
          const [previousPreview] = await getPreviews();
          const releaseAnimations = sinon.spy(model.agent, 'invoke_releaseAnimations');
          await close();
          await assertPreviewCount(0);
          assert.isFalse(model.animationGroups.has(group.id()));
          sinon.assert.notCalled(releaseAnimations);

          previewsCreated.resetHistory();
          const previewCreated = expectCall(previewsCreated);
          await model.animationUpdated({...TIME_ANIMATION_PAYLOAD, startTime: 100});
          await previewCreated;

          assert.lengthOf(view.groupBuffer, 1);
          const restoredGroup = view.groupBuffer[0];
          assert.notStrictEqual(restoredGroup, group);
          const [restoredPreview] = await getPreviews();
          assert.exists(restoredPreview);
          assert.notStrictEqual(restoredPreview, previousPreview);
          await assertPreviewCount(1);
        });
      });
    }

    it('restores the preview when a new animation matches the closed group', async () => {
      await closeGroup();
      await assertPreviewCount(0);
      previewsCreated.resetHistory();
      const previewCreated = expectCall(previewsCreated);
      await model.animationStarted({...TIME_ANIMATION_PAYLOAD, id: 'replayed-animation-id', startTime: 100});
      await previewCreated;

      assert.lengthOf(view.groupBuffer, 1);
      assert.notStrictEqual(view.groupBuffer[0], group);
      await assertPreviewCount(1);
    });

    it('focuses the clear button after closing the last group', async () => {
      await closeGroup();

      assert.isTrue(clearButton.shadowRoot?.querySelector('button')?.hasFocus());
    });

    it('announces when an animation group is closed', async () => {
      const alertSpy = sinon.spy(UI.ARIAUtils.LiveAnnouncer, 'alert');

      await closeGroup();

      sinon.assert.calledOnceWithExactly(alertSpy, 'Animation group closed');
    });

    it('announces when all animation groups are cleared', () => {
      const alertSpy = sinon.spy(UI.ARIAUtils.LiveAnnouncer, 'alert');

      clearGroups();

      sinon.assert.calledOnceWithExactly(alertSpy, 'All animation groups cleared');
    });

    it('creates only one preview for repeated updates before rendering', async () => {
      await closeGroup();
      await assertPreviewCount(0);
      previewsCreated.resetHistory();
      const previewCreated = expectCall(previewsCreated);
      void model.animationUpdated({...TIME_ANIMATION_PAYLOAD, startTime: 100});
      void model.animationUpdated({...TIME_ANIMATION_PAYLOAD, startTime: 100});
      sinon.assert.notCalled(previewsCreated);
      assert.lengthOf(view.groupBuffer, 0);
      await previewCreated;

      assert.lengthOf(view.groupBuffer, 1);
      assert.notStrictEqual(view.groupBuffer[0], group);
      await assertPreviewCount(1);
    });

    it('restores all cleared groups when they update together', async () => {
      const secondPayload = {...TIME_ANIMATION_PAYLOAD, id: 'second-animation-id', cssId: 'second', startTime: 100};
      previewsCreated.resetHistory();
      let previewCreated = expectCall(previewsCreated);
      await model.animationStarted(secondPayload);
      await previewCreated;
      assert.lengthOf(view.groupBuffer, 2);
      const groups = [...view.groupBuffer];

      clearGroups();
      await assertPreviewCount(0);
      assert.strictEqual(model.animationGroups.size, 0);
      previewsCreated.resetHistory();
      previewCreated = expectCall(previewsCreated);
      void model.animationUpdated({...TIME_ANIMATION_PAYLOAD, startTime: 200});
      void model.animationUpdated({...secondPayload, startTime: 300});
      sinon.assert.notCalled(previewsCreated);
      assert.lengthOf(view.groupBuffer, 0);
      await previewCreated;

      assert.lengthOf(view.groupBuffer, 2);
      for (const restoredGroup of view.groupBuffer) {
        assert.notInclude(groups, restoredGroup);
      }
      await assertPreviewCount(2);
    });

    it('discards pending previews when clearing all groups', async () => {
      await closeGroup();
      previewsCreated.resetHistory();
      let previewCreated = expectCall(previewsCreated);
      model.dispatchEventToListeners(SDK.AnimationModel.Events.AnimationGroupUpdated, group);
      sinon.assert.notCalled(previewsCreated);
      assert.lengthOf(view.groupBuffer, 0);
      clearGroups();
      await previewCreated;

      await assertPreviewCount(0);

      previewsCreated.resetHistory();
      previewCreated = expectCall(previewsCreated);
      await model.animationUpdated({...TIME_ANIMATION_PAYLOAD, startTime: 100});
      await previewCreated;
      assert.lengthOf(view.groupBuffer, 1);
      assert.notStrictEqual(view.groupBuffer[0], group);
      await assertPreviewCount(1);
    });
  });

  describe('resizing time controls', () => {
    it('updates --timeline-controls-width and calls onResize', async () => {
      view = Animation.AnimationTimeline.AnimationTimeline.instance({forceNew: true});
      view.markAsRoot();
      renderElementIntoDOM(view);
      const onResizeStub = sinon.stub(view, 'onResize');
      await view.updateComplete;

      const resizer = view.contentElement.querySelector('.timeline-controls-resizer');
      assert.exists(resizer);

      const initialWidth = view.element.style.getPropertyValue('--timeline-controls-width');
      assert.strictEqual(initialWidth, '144px');

      const resizerRect = resizer.getBoundingClientRect();
      resizer.dispatchEvent(
          new PointerEvent('pointerdown', {
            clientX: resizerRect.x + resizerRect.width / 2,
            clientY: resizerRect.y + resizerRect.height / 2,
          }),
      );
      resizer.ownerDocument.dispatchEvent(
          new PointerEvent('pointermove', {
            buttons: 1,
            clientX: (resizerRect.x + resizerRect.width / 2) + 20,
            clientY: resizerRect.y + resizerRect.height / 2,
          }),
      );
      resizer.ownerDocument.dispatchEvent(new PointerEvent('pointerup'));
      await view.updateComplete;

      const afterResizeWidth = view.element.style.getPropertyValue('--timeline-controls-width');
      assert.strictEqual(afterResizeWidth, '164px');
      sinon.assert.calledOnce(onResizeStub);
    });
  });

  describe('Animation group nodes are removed', () => {
    let waitForPreviewsManualPromise: ManualPromise;
    let waitForAnimationGroupSelectedPromise: ManualPromise;

    let domModel: SDK.DOMModel.DOMModel;
    let animationModel: SDK.AnimationModel.AnimationModel;
    let contentDocument: SDK.DOMModel.DOMDocument;
    beforeEach(async () => {
      waitForPreviewsManualPromise = new ManualPromise();
      waitForAnimationGroupSelectedPromise = new ManualPromise();

      view = Animation.AnimationTimeline.AnimationTimeline.instance({forceNew: true});
      view.markAsRoot();
      renderElementIntoDOM(view);

      sinon.stub(view, 'animationGroupSelectedForTest').callsFake(() => {
        waitForAnimationGroupSelectedPromise.resolve();
      });
      sinon.stub(view, 'previewsCreatedForTest').callsFake(() => {
        waitForPreviewsManualPromise.resolve();
      });

      const model = target.model(SDK.AnimationModel.AnimationModel);
      assert.exists(model);
      animationModel = model;

      const modelForDom = target.model(SDK.DOMModel.DOMModel);
      assert.exists(modelForDom);
      domModel = modelForDom;

      contentDocument = SDK.DOMModel.DOMDocument.create(domModel, null, false, {
        nodeId: 0 as Protocol.DOM.NodeId,
        backendNodeId: 0 as Protocol.DOM.BackendNodeId,
        nodeType: Node.DOCUMENT_NODE,
        nodeName: '#document',
        localName: 'document',
        nodeValue: '',
      }) as SDK.DOMModel.DOMDocument;

      void animationModel.animationStarted(TIME_ANIMATION_PAYLOAD);

      await waitForPreviewsManualPromise.wait();
    });

    describe('when the animation group is already selected', () => {
      it('should hide scrubber, disable control button and make current time empty', async () => {
        const domNode = SDK.DOMModel.DOMNode.create(domModel, contentDocument, false, {
          nodeId: 1 as Protocol.DOM.NodeId,
          backendNodeId: 1 as Protocol.DOM.BackendNodeId,
          nodeType: Node.ELEMENT_NODE,
          nodeName: 'div',
          localName: 'div',
          nodeValue: '',
        });
        sinon.stub(SDK.DOMModel.DeferredDOMNode.prototype, 'resolvePromise').resolves(domNode);

        const preview = await waitFor('.animation-buffer-preview', view.element.shadowRoot!) as HTMLElement;
        preview.click();
        await waitForAnimationGroupSelectedPromise.wait();
        await view.updateComplete;

        const gridHeader = view.element.shadowRoot!.querySelector('.animation-grid-header');
        assert.exists(gridHeader);
        assert.isTrue(gridHeader.classList.contains('scrubber-enabled'));

        const scrubber = view.element.shadowRoot!.querySelector<HTMLElement>('.animation-scrubber');
        assert.exists(scrubber);
        assert.isFalse(scrubber.hidden);

        const controlButton =
            view.element.shadowRoot!.querySelector<HTMLButtonElement>('.animation-controls-toolbar devtools-button');
        assert.exists(controlButton);
        assert.isFalse(controlButton.disabled);

        const currentTime = view.element.shadowRoot!.querySelector('.animation-timeline-current-time');
        assert.exists(currentTime);

        domModel.dispatchEventToListeners(SDK.DOMModel.Events.NodeRemoved, {node: domNode, parent: contentDocument});
        await view.updateComplete;
        assert.isFalse(gridHeader.classList.contains('scrubber-enabled'));
        assert.isTrue(scrubber.hidden);
        assert.isTrue(controlButton.disabled);
        assert.strictEqual(currentTime.textContent, '');
      });

      it('should mark the animation node as removed in the NodeUI', async () => {
        const domNode = SDK.DOMModel.DOMNode.create(domModel, contentDocument, false, {
          nodeId: 1 as Protocol.DOM.NodeId,
          backendNodeId: 1 as Protocol.DOM.BackendNodeId,
          nodeType: Node.ELEMENT_NODE,
          nodeName: 'div',
          localName: 'div',
          nodeValue: '',
        });
        sinon.stub(SDK.DOMModel.DeferredDOMNode.prototype, 'resolvePromise').resolves(domNode);

        const preview = await waitFor('.animation-buffer-preview', view.element.shadowRoot!) as HTMLElement;
        preview.click();
        await waitForAnimationGroupSelectedPromise.wait();

        // Wait for the animation group to be fully selected and scrubber enabled.
        await view.updateComplete;
        const gridHeader = view.element.shadowRoot!.querySelector('.animation-grid-header');
        assert.exists(gridHeader);
        assert.isTrue(gridHeader.classList.contains('scrubber-enabled'));

        const animationNodeRow = view.element.shadowRoot!.querySelector('.animation-node-row') as HTMLElement;
        assert.exists(animationNodeRow);
        assert.strictEqual(animationNodeRow.getAttribute('data-backend-node-id'), '1');
        assert.strictEqual(animationNodeRow.getAttribute('data-target-id'), target.id());
        assert.isFalse(animationNodeRow.classList.contains('animation-node-removed'));

        domModel.dispatchEventToListeners(SDK.DOMModel.Events.NodeRemoved, {node: domNode, parent: contentDocument});
        await view.updateComplete;
        assert.isTrue(animationNodeRow.classList.contains('animation-node-removed'));
      });

      it('passes the backend node id and target id of the resolved node to the view', () => {
        const nodeUi = new Animation.AnimationTimeline.NodeUI();
        const domNode = SDK.DOMModel.DOMNode.create(domModel, contentDocument, false, {
          nodeId: 2 as Protocol.DOM.NodeId,
          backendNodeId: 123 as Protocol.DOM.BackendNodeId,
          nodeType: Node.ELEMENT_NODE,
          nodeName: 'div',
          localName: 'div',
          nodeValue: '',
        });
        nodeUi.nodeResolved(domNode);
        const nodeRow = nodeUi.toViewInput(123);
        assert.strictEqual(nodeRow.node, domNode);
        assert.strictEqual(nodeRow.backendNodeId, '123');
        assert.strictEqual(nodeRow.targetId, target.id());
        assert.isFalse(nodeRow.removed);
      });

      it('falls back to an unresolved node only if no animation of the row resolved it', () => {
        const unresolvedNodeUi = new Animation.AnimationTimeline.NodeUI();
        assert.isUndefined(unresolvedNodeUi.toViewInput(1).node);
        unresolvedNodeUi.nodeResolved(null);
        assert.isNull(unresolvedNodeUi.toViewInput(1).node);

        const resolvedNodeUi = new Animation.AnimationTimeline.NodeUI();
        const domNode = SDK.DOMModel.DOMNode.create(domModel, contentDocument, false, {
          nodeId: 3 as Protocol.DOM.NodeId,
          backendNodeId: 124 as Protocol.DOM.BackendNodeId,
          nodeType: Node.ELEMENT_NODE,
          nodeName: 'div',
          localName: 'div',
          nodeValue: '',
        });
        resolvedNodeUi.nodeResolved(domNode);
        resolvedNodeUi.nodeResolved(null);
        assert.strictEqual(resolvedNodeUi.toViewInput(124).node, domNode);
      });
    });

    describe('when the animation group is not selected and the nodes are removed', () => {
      it('should scrubber be hidden, control button be disabled and current time be empty', async () => {
        // Owner document is null for the resolved deferred nodes that are already removed from the DOM.
        const domNode = SDK.DOMModel.DOMNode.create(domModel, null, false, {
          nodeId: 1 as Protocol.DOM.NodeId,
          backendNodeId: 1 as Protocol.DOM.BackendNodeId,
          nodeType: Node.ELEMENT_NODE,
          nodeName: 'div',
          localName: 'div',
          nodeValue: '',
        });
        sinon.stub(SDK.DOMModel.DeferredDOMNode.prototype, 'resolvePromise').resolves(domNode);

        const preview = await waitFor('.animation-buffer-preview', view.element.shadowRoot!) as HTMLElement;
        preview.click();
        await waitForAnimationGroupSelectedPromise.wait();
        await view.updateComplete;

        const gridHeader = view.element.shadowRoot!.querySelector('.animation-grid-header');
        assert.exists(gridHeader);
        assert.isFalse(gridHeader.classList.contains('scrubber-enabled'));

        const scrubber = view.element.shadowRoot!.querySelector<HTMLElement>('.animation-scrubber');
        assert.exists(scrubber);
        assert.isTrue(scrubber.hidden);

        const controlButton =
            view.element.shadowRoot!.querySelector<HTMLButtonElement>('.animation-controls-toolbar devtools-button');
        assert.exists(controlButton);
        assert.isTrue(controlButton.disabled);

        const currentTime = view.element.shadowRoot!.querySelector('.animation-timeline-current-time');
        assert.exists(currentTime);
        assert.strictEqual(currentTime.textContent, '');
      });
    });
  });

  describe('time animations', () => {
    let waitForPreviewsManualPromise: ManualPromise;
    let waitForAnimationGroupSelectedPromise: ManualPromise;
    let waitForScheduleRedrawAfterAnimationGroupUpdated: ManualPromise;

    const finishScrubber = async(): Promise<void> => {
      const scrubber = view.element.shadowRoot!.querySelector('.animation-scrubber');
      assert.exists(scrubber);
      const [scrubberPlayer] = scrubber.getAnimations();
      assert.exists(scrubberPlayer);
      scrubberPlayer.finish();
      await scrubberPlayer.finished;
    };

    let domModel: SDK.DOMModel.DOMModel;
    let animationModel: SDK.AnimationModel.AnimationModel;
    let contentDocument: SDK.DOMModel.DOMDocument;
    beforeEach(async () => {
      waitForPreviewsManualPromise = new ManualPromise();
      waitForAnimationGroupSelectedPromise = new ManualPromise();
      waitForScheduleRedrawAfterAnimationGroupUpdated = new ManualPromise();

      view = Animation.AnimationTimeline.AnimationTimeline.instance({forceNew: true});
      view.markAsRoot();
      renderElementIntoDOM(view);

      sinon.stub(view, 'animationGroupSelectedForTest').callsFake(() => {
        waitForAnimationGroupSelectedPromise.resolve();
      });
      sinon.stub(view, 'previewsCreatedForTest').callsFake(() => {
        waitForPreviewsManualPromise.resolve();
      });
      sinon.stub(view, 'scheduledRedrawAfterAnimationGroupUpdatedForTest').callsFake(() => {
        waitForScheduleRedrawAfterAnimationGroupUpdated.resolve();
      });

      const model = target.model(SDK.AnimationModel.AnimationModel);
      assert.isNotNull(model);
      animationModel = model;

      const modelForDom = target.model(SDK.DOMModel.DOMModel);
      assert.isNotNull(modelForDom);
      domModel = modelForDom;

      contentDocument = SDK.DOMModel.DOMDocument.create(domModel, null, false, {
        nodeId: 0 as Protocol.DOM.NodeId,
        backendNodeId: 0 as Protocol.DOM.BackendNodeId,
        nodeType: Node.DOCUMENT_NODE,
        nodeName: '#document',
        localName: 'document',
        nodeValue: '',
      }) as SDK.DOMModel.DOMDocument;

      const domNode = SDK.DOMModel.DOMNode.create(domModel, contentDocument, false, {
        nodeId: 1 as Protocol.DOM.NodeId,
        backendNodeId: 1 as Protocol.DOM.BackendNodeId,
        nodeType: Node.ELEMENT_NODE,
        nodeName: 'div',
        localName: 'div',
        nodeValue: '',
      });
      sinon.stub(SDK.DOMModel.DeferredDOMNode.prototype, 'resolvePromise').resolves(domNode);

      void animationModel.animationStarted(TIME_ANIMATION_PAYLOAD);

      await waitForPreviewsManualPromise.wait();
    });

    it('animates scrubber when revealing an animation group before the initial render completes', async () => {
      view.detach();
      view = Animation.AnimationTimeline.AnimationTimeline.instance({forceNew: true});
      sinon.stub(UI.ViewManager.ViewManager.instance(), 'moveView').callsFake(() => {
        if (view.isHidden()) {
          view.markAsRoot();
          renderElementIntoDOM(view);
        }
      });

      const [group] = animationModel.animationGroups.values();
      assert.exists(group);
      await view.revealAnimationGroup(group);
      await view.updateComplete;

      await finishScrubber();
    });

    describe('animationGroupUpdated', () => {
      it('should update duration on animationGroupUpdated', async () => {
        const preview = await waitFor('.animation-buffer-preview', view.element.shadowRoot!) as HTMLElement;
        assert.isNotNull(preview);
        preview.click();
        await waitForAnimationGroupSelectedPromise.wait();

        void animationModel.animationUpdated({
          ...TIME_ANIMATION_PAYLOAD,
          source: {
            ...TIME_ANIMATION_PAYLOAD.source,
            iterations: 3,
            duration: 10,
          },
        });

        await waitForScheduleRedrawAfterAnimationGroupUpdated.wait();
        // 3 (iterations) * 10 (iteration duration)
        assert.strictEqual(view.duration(), 30);
        await finishScrubber();
      });

      it('should schedule re-draw on animationGroupUpdated', async () => {
        const preview = await waitFor('.animation-buffer-preview', view.element.shadowRoot!) as HTMLElement;
        assert.isNotNull(preview);
        preview.click();
        await waitForAnimationGroupSelectedPromise.wait();

        void animationModel.animationUpdated({
          ...TIME_ANIMATION_PAYLOAD,
          source: {
            ...TIME_ANIMATION_PAYLOAD.source,
            iterations: 3,
            duration: 10,
          },
        });

        await waitForScheduleRedrawAfterAnimationGroupUpdated.wait();
        await finishScrubber();
      });
    });
  });

  describe('scroll driven animations', () => {
    let stubbedAnimationDOMNode: AnimationDOMNodeStubs;
    let waitForPreviewsManualPromise: ManualPromise;
    let waitForAnimationGroupSelectedPromise: ManualPromise;
    let waitForScheduleRedrawAfterAnimationGroupUpdated: ManualPromise;

    let viewStub: ViewFunctionStub<typeof Animation.AnimationTimeline.AnimationTimeline>;
    let domModel: SDK.DOMModel.DOMModel;
    let animationModel: SDK.AnimationModel.AnimationModel;
    let contentDocument: SDK.DOMModel.DOMDocument;
    beforeEach(async () => {
      waitForPreviewsManualPromise = new ManualPromise();
      waitForAnimationGroupSelectedPromise = new ManualPromise();
      waitForScheduleRedrawAfterAnimationGroupUpdated = new ManualPromise();

      stubbedAnimationDOMNode = stubAnimationDOMNode();
      stubAnimationGroup();

      viewStub = createViewFunctionStub(Animation.AnimationTimeline.AnimationTimeline);
      // Record the view input and still render the default view for the DOM based assertions.
      view = new Animation.AnimationTimeline.AnimationTimeline(undefined, (input, output, target) => {
        viewStub(input, output, target);
        Animation.AnimationTimeline.DEFAULT_VIEW(input, output, target);
      });
      view.markAsRoot();
      renderElementIntoDOM(view);

      sinon.stub(view, 'animationGroupSelectedForTest').callsFake(() => {
        waitForAnimationGroupSelectedPromise.resolve();
      });
      sinon.stub(view, 'previewsCreatedForTest').callsFake(() => {
        waitForPreviewsManualPromise.resolve();
      });
      sinon.stub(view, 'scheduledRedrawAfterAnimationGroupUpdatedForTest').callsFake(() => {
        waitForScheduleRedrawAfterAnimationGroupUpdated.resolve();
      });

      const model = target.model(SDK.AnimationModel.AnimationModel);
      assert.exists(model);
      animationModel = model;

      const modelForDom = target.model(SDK.DOMModel.DOMModel);
      assert.exists(modelForDom);
      domModel = modelForDom;

      contentDocument = SDK.DOMModel.DOMDocument.create(domModel, null, false, {
        nodeId: 0 as Protocol.DOM.NodeId,
        backendNodeId: 0 as Protocol.DOM.BackendNodeId,
        nodeType: Node.DOCUMENT_NODE,
        nodeName: '#document',
        localName: 'document',
        nodeValue: '',
      }) as SDK.DOMModel.DOMDocument;

      const domNode = SDK.DOMModel.DOMNode.create(domModel, contentDocument, false, {
        nodeId: 1 as Protocol.DOM.NodeId,
        backendNodeId: 1 as Protocol.DOM.BackendNodeId,
        nodeType: Node.ELEMENT_NODE,
        nodeName: 'div',
        localName: 'div',
        nodeValue: '',
      });
      sinon.stub(SDK.DOMModel.DeferredDOMNode.prototype, 'resolvePromise').resolves(domNode);

      void animationModel.animationStarted({
        id: 'animation-id',
        name: 'animation-name',
        pausedState: false,
        playState: 'running',
        playbackRate: 1,
        startTime: 42,
        currentTime: 0,
        type: Protocol.Animation.AnimationType.CSSAnimation,
        source: {
          delay: 0,
          endDelay: 0,
          duration: 10000,
          backendNodeId: 42 as Protocol.DOM.BackendNodeId,
        } as Protocol.Animation.AnimationEffect,
        viewOrScrollTimeline: {
          axis: Protocol.DOM.ScrollOrientation.Vertical,
          sourceNodeId: 42 as Protocol.DOM.BackendNodeId,
          startOffset: 42,
          endOffset: 142,
        },
      });

      await waitForPreviewsManualPromise.wait();
    });

    it('disables playback controls but keeps clear enabled for a scroll driven animation', async () => {
      const preview = await waitFor('.animation-buffer-preview', view.element.shadowRoot!) as HTMLElement;
      preview.click();

      const viewInput = await viewStub.nextInput;

      assert.isTrue(viewInput.controlsEnabled);
      assert.isFalse(viewInput.playbackControlsEnabled);
    });

    it('enables playback controls after suspension clears a scroll driven animation', async () => {
      const targetManager = SDK.TargetManager.TargetManager.instance();
      const allTargetsSuspended = sinon.stub(targetManager, 'allTargetsSuspended').returns(false);
      const shadowRoot = view.element.shadowRoot;
      assert.isNotNull(shadowRoot);
      const preview = await waitFor('.animation-buffer-preview', shadowRoot) as HTMLElement;
      preview.click();
      await waitForAnimationGroupSelectedPromise.wait();

      allTargetsSuspended.returns(true);
      let nextInput = viewStub.nextInput;
      targetManager.dispatchEventToListeners(SDK.TargetManager.Events.SUSPEND_STATE_CHANGED);
      let input = await nextInput;
      assert.isFalse(input.controlsEnabled);
      assert.isFalse(input.playbackControlsEnabled);

      nextInput = viewStub.nextInput;
      animationModel.dispatchEventToListeners(SDK.AnimationModel.Events.ModelReset);
      input = await nextInput;
      assert.isFalse(input.controlsEnabled);
      assert.isFalse(input.playbackControlsEnabled);

      allTargetsSuspended.returns(false);
      nextInput = viewStub.nextInput;
      targetManager.dispatchEventToListeners(SDK.TargetManager.Events.SUSPEND_STATE_CHANGED);
      input = await nextInput;
      assert.isTrue(input.controlsEnabled);
      assert.isTrue(input.playbackControlsEnabled);
    });

    it('should show current time text in pixels', async () => {
      const preview = await waitFor('.animation-buffer-preview', view.element.shadowRoot!) as HTMLElement;
      preview.click();
      await waitForAnimationGroupSelectedPromise.wait();
      await view.updateComplete;

      const currentTimeElement = view.element.shadowRoot!.querySelector('.animation-timeline-current-time')!;
      assert.isTrue(currentTimeElement.textContent?.includes('px'));
    });

    it('should show timeline grid values in pixels', async () => {
      const preview = await waitFor('.animation-buffer-preview', view.element.shadowRoot!) as HTMLElement;
      preview.click();
      await waitForAnimationGroupSelectedPromise.wait();
      await view.updateComplete;

      const labelElements = [...view.element.shadowRoot!.querySelectorAll('.animation-timeline-grid-label')];
      assert.isTrue(
          labelElements.every(el => el.textContent?.includes('px')),
          'Label is expected to be a pixel value but it is not');
    });

    describe('animationGroupUpdated', () => {
      it('should re-draw preview after receiving animationGroupUpdated', async () => {
        const preview = await waitFor('.animation-buffer-preview', view.element.shadowRoot!) as HTMLElement;
        preview.click();
        await waitForAnimationGroupSelectedPromise.wait();
        const initialPreviewLine = preview.querySelector('line');
        const s = new XMLSerializer();
        const initialLine = s.serializeToString(initialPreviewLine!);
        assert.isNotNull(initialPreviewLine);
        const initialPreviewLineLength = Number.parseInt(initialPreviewLine.getAttribute('x2')!, 10) -
            Number.parseInt(initialPreviewLine.getAttribute('x1')!, 10);

        void animationModel.animationUpdated({
          ...SDA_ANIMATION_PAYLOAD,
          source: {
            ...SDA_ANIMATION_PAYLOAD.source,
            duration: 50,
          },
        });
        await waitForScheduleRedrawAfterAnimationGroupUpdated.wait();
        await UI.Widget.Widget.allUpdatesComplete;

        const currentPreviewLine = preview.querySelector('line');
        assert.isNotNull(currentPreviewLine);
        assert.notStrictEqual(s.serializeToString(currentPreviewLine), initialLine);
        const currentPreviewLineLength = Number.parseInt(currentPreviewLine.getAttribute('x2')!, 10) -
            Number.parseInt(currentPreviewLine.getAttribute('x1')!, 10);
        assert.isTrue(currentPreviewLineLength < initialPreviewLineLength);
      });

      it('should update duration if the scroll range is changed on animationGroupUpdated', async () => {
        const SCROLL_RANGE = 20;
        const preview = await waitFor('.animation-buffer-preview', view.element.shadowRoot!) as HTMLElement;
        preview.click();
        await waitForAnimationGroupSelectedPromise.wait();

        stubbedAnimationDOMNode.verticalScrollRange.resolves(SCROLL_RANGE);
        void animationModel.animationUpdated(SDA_ANIMATION_PAYLOAD);

        await waitForScheduleRedrawAfterAnimationGroupUpdated.wait();
        assert.strictEqual(view.duration(), SCROLL_RANGE);
      });

      it('should update current time text if the scroll top is changed on animationGroupUpdated', async () => {
        const SCROLL_TOP = 5;
        stubbedAnimationDOMNode.scrollTop.resolves(SCROLL_TOP);
        const preview = await waitFor('.animation-buffer-preview', view.element.shadowRoot!) as HTMLElement;
        await view.updateComplete;
        const currentTimeElement = view.element.shadowRoot!.querySelector('.animation-timeline-current-time');
        assert.isNotNull(currentTimeElement);
        assert.isNotNull(preview);

        preview.click();
        await waitForAnimationGroupSelectedPromise.wait();
        void animationModel.animationUpdated(SDA_ANIMATION_PAYLOAD);

        await waitForScheduleRedrawAfterAnimationGroupUpdated.wait();
        await view.updateComplete;
        assert.strictEqual(currentTimeElement.textContent, '5px');
      });

      it('should update scrubber position if the scroll top is changed on animationGroupUpdated', async () => {
        const SCROLL_TOP = 5;
        stubbedAnimationDOMNode.scrollTop.resolves(SCROLL_TOP);
        const preview = await waitFor('.animation-buffer-preview', view.element.shadowRoot!) as HTMLElement;
        await view.updateComplete;
        const timelineScrubberElement = view.element.shadowRoot!.querySelector('.animation-scrubber') as HTMLElement;
        preview.click();
        await waitForAnimationGroupSelectedPromise.wait();

        void animationModel.animationUpdated(SDA_ANIMATION_PAYLOAD);

        await waitForScheduleRedrawAfterAnimationGroupUpdated.wait();
        await view.updateComplete;
        const translateX = Number.parseFloat(timelineScrubberElement.style.transform.match(/translateX\((.*)px\)/)![1]);
        assert.closeTo(translateX, SCROLL_TOP * view.pixelTimeRatio(), 0.5);
      });

      it('should schedule re-draw selected group after receiving animationGroupUpdated', async () => {
        const preview = await waitFor('.animation-buffer-preview', view.element.shadowRoot!) as HTMLElement;
        preview.click();
        await waitForAnimationGroupSelectedPromise.wait();

        void animationModel.animationUpdated(SDA_ANIMATION_PAYLOAD);

        await waitForScheduleRedrawAfterAnimationGroupUpdated.wait();
      });
    });
  });

  describe('presenter', () => {
    let viewStub: ViewFunctionStub<typeof Animation.AnimationTimeline.AnimationTimeline>;
    let focusClearButton: sinon.SinonSpy;

    beforeEach(async () => {
      sinon.stub(SDK.DOMModel.DeferredDOMNode.prototype, 'resolvePromise').resolves(null);
      focusClearButton = sinon.spy();
      viewStub = createViewFunctionStub(Animation.AnimationTimeline.AnimationTimeline, {focusClearButton});
      view = new Animation.AnimationTimeline.AnimationTimeline(undefined, viewStub);
      renderElementIntoDOM(view);
      await viewStub.nextInput;

      const previewInput = viewStub.nextInput;
      const animationModel = target.model(SDK.AnimationModel.AnimationModel);
      assert.exists(animationModel);
      void animationModel.animationStarted(TIME_ANIMATION_PAYLOAD);
      await previewInput;
    });

    it('passes a focusable preview for a started animation group to the view', () => {
      assert.lengthOf(viewStub.input.previews, 1);
      assert.strictEqual(viewStub.input.previews[0].label, 'Animation preview 1');
      assert.isTrue(viewStub.input.previews[0].focusable);
      assert.isFalse(viewStub.input.previews[0].selected);
      assert.isFalse(viewStub.input.previews[0].paused);
    });

    it('marks the preview as selected when its animation group is selected', async () => {
      const selected = expectCall(sinon.stub(view, 'animationGroupSelectedForTest'));

      viewStub.input.previews[0].onSelectAnimationGroup();
      await selected;
      await view.updateComplete;

      assert.lengthOf(viewStub.input.previews, 1);
      assert.isTrue(viewStub.input.previews[0].selected);
      assert.lengthOf(viewStub.input.nodeRows, 1);
      assert.isNull(viewStub.input.nodeRows[0].node);
      assert.isFalse(viewStub.input.controlButtonEnabled);
      assert.isFalse(viewStub.input.scrubberEnabled);
    });

    it('removes the preview and focuses the clear button when the last animation group is removed', async () => {
      const removedInput = viewStub.nextInput;

      viewStub.input.previews[0].onRemoveAnimationGroup();

      sinon.assert.calledOnce(focusClearButton);
      assert.lengthOf((await removedInput).previews, 0);
      assert.isEmpty(view.groupBuffer);
    });
  });
});

describe('AnimationTimeline', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('shows placeholder showing that the panel is waiting for animations', async () => {
    const view = Animation.AnimationTimeline.AnimationTimeline.instance({forceNew: true});
    // Render into document in order to see the computed styles.
    view.markAsRoot();
    renderElementIntoDOM(view);
    await view.updateComplete;

    const placeholder = view.contentElement.querySelector('.animation-timeline-buffer-hint');
    assert.exists(placeholder);
    assert.deepEqual(window.getComputedStyle(placeholder).display, 'flex');

    const emptyWidget = placeholder.firstElementChild as HTMLElement;
    assert.exists(emptyWidget);
    assert.deepEqual(emptyWidget.shadowRoot?.querySelector('.empty-state-header')?.textContent,
                     'Currently waiting for animations');
    assert.deepEqual(emptyWidget.shadowRoot?.querySelector('.empty-state-description span')?.textContent,
                     'On this page you can inspect and modify animations');

    view.detach();
  });

  it('shows placeholder if no animation has been selected', async () => {
    const target = createTarget();
    const model = target.model(SDK.AnimationModel.AnimationModel);
    assert.exists(model);

    const dummyGroups = new Map<string, SDK.AnimationModel.AnimationGroup>();
    sinon.stub(model, 'animationGroups').value(dummyGroups);
    dummyGroups.set('dummy', new SDK.AnimationModel.AnimationGroup(model, 'dummy', []));

    // Render into document in order to update the shown empty state.
    const view = Animation.AnimationTimeline.AnimationTimeline.instance({forceNew: true});
    view.markAsRoot();
    renderElementIntoDOM(view);

    const previewUpdatePromise = new ManualPromise();
    sinon.stub(view, 'previewsCreatedForTest').callsFake(() => {
      previewUpdatePromise.resolve();
    });

    await previewUpdatePromise.wait();
    await view.updateComplete;
    const placeholder = view.contentElement.querySelector('.animation-timeline-rows-hint');
    assert.exists(placeholder);

    assert.deepEqual(window.getComputedStyle(placeholder).display, 'flex');
    const emptyWidget = placeholder.firstElementChild as HTMLElement;
    assert.exists(emptyWidget);
    assert.deepEqual(emptyWidget.shadowRoot?.querySelector('.empty-state-header')?.textContent,
                     'No animation effect selected');
    assert.deepEqual(emptyWidget.shadowRoot?.querySelector('.empty-state-description span')?.textContent,
                     'Select an effect above to inspect and modify');

    view.detach();
  });
});

describe('AnimationTimeline view', () => {
  setupLocaleHooks();
  const createViewInput =
      (overrides: Partial<Animation.AnimationTimeline.ViewInput> = {}): Animation.AnimationTimeline.ViewInput => ({
        selectedPlaybackRate: 1,
        controlsEnabled: true,
        playbackControlsEnabled: true,
        allPaused: false,
        onClearClick: () => {},
        onTogglePauseAllClick: () => {},
        onSetPlaybackRateClick: () => {},
        suspended: false,
        timelineControlsWidth: 150,
        previews: [],
        currentTimeText: '',
        controlState: Animation.AnimationTimeline.ControlState.REPLAY,
        controlButtonEnabled: false,
        scrubberEnabled: false,
        scrubberOffset: undefined,
        gridLines: [],
        gridLabels: [],
        nodeRows: [],
        onControlButtonClick: () => {},
        onTimelineControlsResizeStart: () => true,
        onTimelineControlsResize: () => {},
        onTimelineControlsResizeEnd: () => {},
        onScrubberDragStart: () => true,
        onScrubberDrag: () => {},
        onScrubberDragEnd: () => {},
        ...overrides,
      });

  const renderView = (
      input: Animation.AnimationTimeline.ViewInput,
      output: Animation.AnimationTimeline.ViewOutput = {},
      ): {host: HTMLElement, shadowRoot: ShadowRoot} => {
    const host = document.createElement('div');
    renderElementIntoDOM(host, {allowMultipleChildren: true});
    const shadowRoot = UI.UIUtils.createShadowRootWithCoreStyles(host);
    Animation.AnimationTimeline.DEFAULT_VIEW(input, output, shadowRoot);
    return {host, shadowRoot};
  };

  afterEach(() => {
    cleanTestDOM();
  });

  it('applies the suspended state and the timeline controls width to the host container', () => {
    const {host, shadowRoot} = renderView(createViewInput({suspended: true, timelineControlsWidth: 200}));

    assert.isTrue(host.classList.contains('animations-timeline'));
    assert.isTrue(host.classList.contains('suspended'));
    assert.strictEqual(host.style.getPropertyValue('--timeline-controls-width'), '200px');
    const pausedStatus = shadowRoot.querySelector<HTMLElement>('.animation-timeline-paused');
    assert.exists(pausedStatus);
    assert.isFalse(pausedStatus.hidden);
  });

  it('renders the grid, the current time and the scrubber', () => {
    const {shadowRoot} = renderView(createViewInput({
      gridLines: [10, 60],
      gridLabels: [{x: 12, text: '0px'}],
      currentTimeText: '5px',
      scrubberEnabled: true,
      scrubberOffset: 42,
    }));

    assert.lengthOf(shadowRoot.querySelectorAll('.animation-timeline-grid-line'), 2);
    assert.deepEqual([...shadowRoot.querySelectorAll('.animation-timeline-grid-label')].map(label => label.textContent),
                     ['0px']);
    assert.strictEqual(shadowRoot.querySelector('.animation-timeline-current-time')?.textContent, '5px');
    const scrubber = shadowRoot.querySelector<HTMLElement>('.animation-scrubber');
    assert.exists(scrubber);
    assert.isFalse(scrubber.hidden);
    assert.strictEqual(scrubber.style.transform, 'translateX(42px)');
    assert.isTrue(shadowRoot.querySelector('.animation-grid-header')?.classList.contains('scrubber-enabled'));
  });

  it('renders the control button for the control state and calls back on click', () => {
    const onControlButtonClick = sinon.spy();
    const {shadowRoot} = renderView(createViewInput({
      controlState: Animation.AnimationTimeline.ControlState.PAUSE,
      controlButtonEnabled: true,
      onControlButtonClick,
    }));

    const controlButton = shadowRoot.querySelector('.animation-controls-toolbar')?.querySelector('devtools-button');
    assert.exists(controlButton);
    assert.strictEqual(controlButton.title, 'Pause timeline');
    assert.strictEqual(controlButton.accessibleLabel, 'Pause timeline');
    controlButton.click();
    sinon.assert.calledOnce(onControlButtonClick);
  });

  it('renders node rows with their node state', () => {
    const {shadowRoot} = renderView(createViewInput({
      nodeRows: [{
        key: 1,
        node: null,
        linkOptions: {},
        backendNodeId: '123',
        targetId: 'target-id',
        removed: true,
        selected: true,
        animations: [],
      }],
    }));

    const row = shadowRoot.querySelector('.animation-node-row');
    assert.exists(row);
    assert.strictEqual(row.getAttribute('data-backend-node-id'), '123');
    assert.strictEqual(row.getAttribute('data-target-id'), 'target-id');
    assert.isTrue(row.classList.contains('animation-node-removed'));
    assert.isTrue(row.classList.contains('animation-node-selected'));
    assert.strictEqual(row.querySelector('.animation-node-description')?.textContent, '<node>');
    assert.exists(row.querySelector('.animation-node-removed-overlay'));
  });

  it('provides the imperative actions through the view output', () => {
    const output: Animation.AnimationTimeline.ViewOutput = {};
    renderView(createViewInput(), output);

    assert.isFunction(output.focusClearButton);
    assert.isFunction(output.replayPreview);
    assert.isFunction(output.focusPreview);
    assert.isFunction(output.animateScrubber);
    assert.isFunction(output.getGridOffsetLeft);
  });
});
