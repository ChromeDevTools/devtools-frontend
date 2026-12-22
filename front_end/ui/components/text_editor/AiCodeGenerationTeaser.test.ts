// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../core/common/common.js';
import * as Root from '../../../core/root/root.js';
import {assertScreenshot, querySelectorErrorOnMissing, raf, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {updateHostConfig} from '../../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {createViewFunctionStub} from '../../../testing/ViewFunctionHelpers.js';
import * as UI from '../../legacy/legacy.js';

import * as TextEditor from './text_editor.js';

const {AiCodeGenerationTeaser, AiCodeGenerationTeaserDisplayState, DEFAULT_VIEW} = TextEditor.AiCodeGenerationTeaser;

describe('AiCodeGenerationTeaser', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  beforeEach(() => {
    Common.Settings.Settings.instance().createSetting('ai-code-generation-used', false);
    AiCodeGenerationTeaser.setDiscoveryTeaserShownInSessionForTest(false);
    AiCodeGenerationTeaser.setShowDataUsageTeaserForTest(true);
  });

  afterEach(() => {
    Common.Settings.Settings.instance().settingForTest('ai-code-generation-used').set(false);
  });

  async function createTeaser() {
    const setTimerText = sinon.spy();
    const view = createViewFunctionStub(AiCodeGenerationTeaser, {setTimerText});
    const widget = new AiCodeGenerationTeaser(view);
    widget.markAsRoot();
    renderElementIntoDOM(widget);
    await view.nextInput;
    return {view, widget, setTimerText};
  }

  it('displayState state is updated', async () => {
    const {view, widget} = await createTeaser();
    assert.deepEqual(view.input.displayState, AiCodeGenerationTeaserDisplayState.DISCOVERY);

    widget.displayState = AiCodeGenerationTeaserDisplayState.TRIGGER;
    await view.nextInput;

    assert.deepEqual(view.input.displayState, AiCodeGenerationTeaserDisplayState.TRIGGER);
  });

  it('updates spinner and timer when loading', async () => {
    const clock =
        sinon.useFakeTimers({toFake: ['performance', 'setInterval', 'clearInterval'], shouldAdvanceTime: true});
    clock.tick(1);  // initial time increment
    const {view, widget, setTimerText} = await createTeaser();

    widget.displayState = AiCodeGenerationTeaserDisplayState.LOADING;
    await view.nextInput;
    await widget.updateComplete;

    sinon.assert.calledOnce(setTimerText);
    assert.deepEqual(setTimerText.firstCall.args[0], '(0s)');

    clock.tick(1100);

    sinon.assert.calledTwice(setTimerText);
    assert.deepEqual(setTimerText.secondCall.args[0], '(1s)');

    widget.displayState = AiCodeGenerationTeaserDisplayState.TRIGGER;
    await view.nextInput;

    const timerCallCount = setTimerText.callCount;

    // Wait to ensure no more updates happen after loading is false.
    clock.tick(1100);

    assert.strictEqual(timerCallCount, setTimerText.callCount);
  });

  it('does not start loading timer if state leaves LOADING before updateComplete resolves', async () => {
    const clock =
        sinon.useFakeTimers({toFake: ['performance', 'setInterval', 'clearInterval'], shouldAdvanceTime: true});
    const {view, widget, setTimerText} = await createTeaser();

    widget.displayState = AiCodeGenerationTeaserDisplayState.LOADING;
    widget.displayState = AiCodeGenerationTeaserDisplayState.TRIGGER;
    await view.nextInput;
    await widget.updateComplete;

    clock.tick(1100);
    sinon.assert.notCalled(setTimerText);
    clock.restore();
  });

  it('disclaimerTextVariant is updated', async () => {
    const {view, widget} = await createTeaser();
    assert.isUndefined(view.input.disclaimerTextVariant);

    widget.disclaimerTextVariant = 'console';
    await view.nextInput;

    assert.deepEqual(view.input.disclaimerTextVariant, 'console');
  });

  it('disclaimerTooltipId is updated', async () => {
    const {view, widget} = await createTeaser();
    assert.isUndefined(view.input.disclaimerTooltipId);

    widget.disclaimerTooltipId = 'id';
    await view.nextInput;

    assert.deepEqual(view.input.disclaimerTooltipId, 'id');
  });

  it('should show disclaimer with no logging text when enterprise policy value is ALLOW_WITHOUT_LOGGING', async () => {
    updateHostConfig({
      aidaAvailability: {enterprisePolicyValue: Root.Runtime.GenAiEnterprisePolicyValue.ALLOW_WITHOUT_LOGGING},
    });

    const {view} = await createTeaser();

    assert.isTrue(view.input.noLogging);
  });

  it('should show disclaimer without no logging text when enterprise policy value is ALLOW', async () => {
    updateHostConfig({aidaAvailability: {enterprisePolicyValue: Root.Runtime.GenAiEnterprisePolicyValue.ALLOW}});

    const {view} = await createTeaser();

    assert.isFalse(view.input.noLogging);
  });

  it('should open settings on manage in settings tooltip click', async () => {
    const {view} = await createTeaser();
    const showViewStub = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView');

    view.input.onManageInSettingsTooltipClick(new Event('click'));

    assert.isTrue(showViewStub.calledOnceWith('chrome-ai'));
  });

  it('dataUsageTeaserShown is true after leaving TRIGGER state', async () => {
    const {view, widget} = await createTeaser();
    assert.isTrue(view.input.showDataUsageTeaser);

    widget.displayState = AiCodeGenerationTeaserDisplayState.TRIGGER;
    await view.nextInput;
    assert.isTrue(view.input.showDataUsageTeaser);

    widget.displayState = AiCodeGenerationTeaserDisplayState.DISCOVERY;
    await view.nextInput;
    assert.isFalse(view.input.showDataUsageTeaser);

    widget.displayState = AiCodeGenerationTeaserDisplayState.TRIGGER;
    await view.nextInput;
    assert.isFalse(view.input.showDataUsageTeaser);
  });

  it('discovery teaser is hidden if feature is used', async () => {
    Common.Settings.Settings.instance().settingForTest('ai-code-generation-used').set(true);
    const {view} = await createTeaser();

    assert.isFalse(view.input.showDiscoveryTeaser);
  });

  it('discovery teaser is shown once per session', async () => {
    const {view, widget} = await createTeaser();

    assert.isTrue(view.input.showDiscoveryTeaser);

    widget.displayState = AiCodeGenerationTeaserDisplayState.TRIGGER;
    await view.nextInput;

    widget.displayState = AiCodeGenerationTeaserDisplayState.DISCOVERY;
    await view.nextInput;

    assert.isFalse(view.input.showDiscoveryTeaser);
  });

  describe('DEFAULT_VIEW', () => {
    it('renders the trigger state', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target, {includeCommonStyles: true, width: 380, height: 32});

      DEFAULT_VIEW({
        displayState: AiCodeGenerationTeaserDisplayState.TRIGGER,
        disclaimerTooltipId: 'ai-code-generation-disclaimer-tooltip',
        noLogging: false,
        onManageInSettingsTooltipClick: () => {},
        showDataUsageTeaser: false,
        showDiscoveryTeaser: false,
        disclaimerTextVariant: 'sources',
      },
                   {}, target);

      await assertScreenshot('text_editor/ai_code_generation_teaser_trigger.png');
    });

    it('styles the open disclaimer tooltip text as a block container without gap', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target, {includeCommonStyles: true, width: 460, height: 180});

      const inspectorViewStub = sinon.createStubInstance(UI.InspectorView.InspectorView);
      Object.assign(inspectorViewStub, {element: target});
      sinon.stub(UI.InspectorView.InspectorView, 'maybeGetInspectorViewInstance').returns(inspectorViewStub);

      const output: TextEditor.AiCodeGenerationTeaser.ViewOutput = {};
      DEFAULT_VIEW({
        displayState: AiCodeGenerationTeaserDisplayState.TRIGGER,
        disclaimerTooltipId: 'ai-code-generation-disclaimer-tooltip',
        noLogging: false,
        onManageInSettingsTooltipClick: () => {},
        showDataUsageTeaser: true,
        showDiscoveryTeaser: false,
        disclaimerTextVariant: 'sources',
      },
                   output, target);

      output.showTooltip?.();
      await raf();

      const tooltip = querySelectorErrorOnMissing(target, 'devtools-tooltip');
      assert.isTrue(tooltip.matches(':popover-open'));
      const tooltipText = querySelectorErrorOnMissing(tooltip, '.tooltip-text');
      const style = getComputedStyle(tooltipText);
      assert.strictEqual(style.display, 'block');
      assert.strictEqual(style.gap, 'normal');
      assert.strictEqual(style.alignItems, 'normal');
      assert.strictEqual(style.padding, '0px 8px');

      output.hideTooltip?.();
    });
  });
});
