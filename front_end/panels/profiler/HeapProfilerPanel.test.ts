// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import {assertNoAxeViolations} from '../../testing/AxeHelpers.js';
import {doubleRaf, renderElementIntoDOM, setTestUniverseForWidgets} from '../../testing/DOMHelpers.js';
import {registerActions, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {beforeEachWithTeardown} from '../../testing/TestTeardown.js';
import type * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Profiler from './profiler.js';

const {urlString} = Platform.DevToolsPath;

const RECORD_ACTION_ID = 'profiler.heap-toggle-recording';

function getHeapProfilerActions(): UI.ActionRegistration.ActionRegistration[] {
  const title = (text: string) => () => text as Platform.UIString.LocalizedString;
  const category = UI.ActionRegistration.ActionCategory.MEMORY;
  return [
    {
      actionId: RECORD_ACTION_ID,
      category,
      title: title('Start/stop recording'),
      iconClass: UI.ActionRegistration.IconClass.START_RECORDING,
      toggledIconClass: UI.ActionRegistration.IconClass.STOP_RECORDING,
      toggleable: true,
      toggleWithRedColor: true,
      async loadActionDelegate() {
        return Profiler.HeapProfilerPanel.HeapProfilerPanel.instance();
      },
    },
    {
      actionId: 'profiler.clear-all',
      category,
      title: title('Clear all profiles'),
      iconClass: UI.ActionRegistration.IconClass.CLEAR,
    },
    {
      actionId: 'profiler.load-from-file',
      category,
      title: title('Load profile…'),
      iconClass: UI.ActionRegistration.IconClass.IMPORT,
    },
    {
      actionId: 'profiler.save-to-file',
      category,
      title: title('Save profile…'),
      iconClass: UI.ActionRegistration.IconClass.DOWNLOAD,
    },
    {
      actionId: 'components.collect-garbage',
      category,
      title: title('Collect garbage'),
      iconClass: UI.ActionRegistration.IconClass.MOP,
    },
  ];
}

function createSamplingHeapProfile(): Protocol.HeapProfiler.SamplingHeapProfile {
  return {
    head: {
      callFrame: {
        functionName: '(root)',
        scriptId: '0' as Protocol.Runtime.ScriptId,
        url: '',
        lineNumber: 0,
        columnNumber: 0,
      },
      selfSize: 0,
      id: 1,
      children: [{
        callFrame: {
          functionName: 'pageFunction',
          scriptId: '1' as Protocol.Runtime.ScriptId,
          url: 'https://example.com/app.js',
          lineNumber: 29,
          columnNumber: 8,
        },
        selfSize: 0,
        id: 2,
        children: [{
          callFrame: {
            functionName: '',
            scriptId: '1' as Protocol.Runtime.ScriptId,
            url: 'https://example.com/app.js',
            lineNumber: 33,
            columnNumber: 16,
          },
          selfSize: 4194304,
          id: 3,
          children: [],
        }],
      }],
    },
    samples: [
      {size: 4194304, nodeId: 3, ordinal: 1},
    ],
  };
}

describe('HeapProfilerPanel accessibility', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  const env = setupGlobalTestUniverseHooks();

  beforeEachWithTeardown(
      () => {
        setTestUniverseForWidgets(env.universe);
        UI.DockController.DockController.instance({forceNew: true, canDock: false});
        UI.InspectorView.InspectorView.instance({forceNew: true});
        registerActions(getHeapProfilerActions());
      },
      async () => {
        await UI.Widget.Widget.allUpdatesComplete;
        Profiler.ProfilesPanel.ProfilesPanel.resetRegistryForTest();
        Profiler.HeapProfilerPanel.HeapProfilerPanel.removeInstance();
      });

  function createHeapTarget() {
    const startSamplingSpy = sinon.spy();
    const stopSamplingSpy = sinon.spy();
    const connection = new MockCDPConnection();
    connection.setSuccessHandler('Runtime.getIsolateId', () => ({id: 'isolate-1'}));
    connection.setSuccessHandler('Runtime.getHeapUsage', () => ({
                                                           usedSize: 1500000,
                                                           totalSize: 4000000,
                                                           embedderHeapUsedSize: 0,
                                                           backingStorageSize: 0,
                                                         }));
    connection.setSuccessHandler('HeapProfiler.enable', () => ({}));
    connection.setSuccessHandler('HeapProfiler.startSampling', params => {
      startSamplingSpy(params);
      return {};
    });
    connection.setSuccessHandler('HeapProfiler.stopSampling', () => {
      stopSamplingSpy();
      return {profile: createSamplingHeapProfile()};
    });

    const flavorReady = new Promise<void>(resolve => {
      const listener = () => {
        if (UI.Context.Context.instance().flavor(SDK.HeapProfilerModel.HeapProfilerModel)) {
          UI.Context.Context.instance().removeFlavorChangeListener(SDK.HeapProfilerModel.HeapProfilerModel, listener);
          resolve();
        }
      };
      UI.Context.Context.instance().addFlavorChangeListener(SDK.HeapProfilerModel.HeapProfilerModel, listener);
    });

    const target = env.universe.createTarget({
      name: 'Main',
      url: urlString`https://example.com/index.html`,
      connection,
    });
    target.setInspectedURL(urlString`https://example.com/index.html`);
    return {target, flavorReady, startSamplingSpy, stopSamplingSpy};
  }

  function mountPanel(panel: Profiler.HeapProfilerPanel.HeapProfilerPanel): void {
    renderElementIntoDOM(panel, {includeCommonStyles: true, width: 800, height: 600});
    // Establish a containing block for `.panel { position: absolute; inset: 0; }`.
    assert.instanceOf(panel.element.parentElement, HTMLElement);
    panel.element.parentElement.style.position = 'relative';
    panel.doResize();
  }

  async function renderPanelWithSamplingType(flavorReady: Promise<void>):
      Promise<Profiler.HeapProfilerPanel.HeapProfilerPanel> {
    const panel = Profiler.HeapProfilerPanel.HeapProfilerPanel.instance({forceNew: true});
    mountPanel(panel);
    await flavorReady;
    const runtimeModel = env.universe.targetManager.primaryPageTarget()?.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    const isolate = env.universe.isolateManager.isolateByModel(runtimeModel);
    assert.exists(isolate);
    await isolate.update();
    // Stop IsolateManager.#poll()'s 2s setTimeout loop so teardown's flushPendingActivity doesn't pump it.
    env.universe.isolateManager[Symbol.dispose]();
    await panel.updateComplete;
    await UI.Widget.Widget.allUpdatesComplete;

    const samplingRadio = panel.element.querySelector<HTMLInputElement>('#profile-type-SamplingHeap');
    assert.exists(samplingRadio);
    samplingRadio.checked = true;
    samplingRadio.dispatchEvent(new Event('change'));
    await panel.updateComplete;
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();
    return panel;
  }

  it('renders the launcher view and isolate selector without accessibility violations', async () => {
    const {flavorReady} = createHeapTarget();
    const panel = await renderPanelWithSamplingType(flavorReady);
    try {
      const listbox = panel.element.querySelector('.javascript-vm-instances-list');
      assert.exists(listbox);
      assert.strictEqual(listbox.getAttribute('role'), 'listbox');
      assert.strictEqual(listbox.getAttribute('aria-label'), 'JavaScript VM instances');
      const options = listbox.querySelectorAll('[role="option"]');
      assert.lengthOf(options, 1);
      assert.strictEqual(options[0].getAttribute('aria-selected'), 'true');
      assert.include(options[0].textContent, 'Main');
      assert.include(options[0].textContent, '1.5');

      const startButton = panel.element.querySelector<Buttons.Button.Button>(
          '.profile-launcher-buttons devtools-button:nth-of-type(2)');
      assert.exists(startButton);
      assert.strictEqual(startButton.textContent?.trim(), 'Start');
      assert.isFalse(startButton.disabled);

      const panelRect = panel.element.getBoundingClientRect();
      assert.isAbove(panelRect.width, 0);
      assert.isAbove(panelRect.height, 0);
      await assertNoAxeViolations(panel.element);
    } finally {
      panel.detach();
    }
  });

  it('records a sampling heap profile and renders HeapProfileView without accessibility violations', async () => {
    const {flavorReady, startSamplingSpy, stopSamplingSpy} = createHeapTarget();
    const panel = await renderPanelWithSamplingType(flavorReady);
    try {
      const startButton = panel.element.querySelector<Buttons.Button.Button>(
          '.profile-launcher-buttons devtools-button:nth-of-type(2)');
      assert.exists(startButton);
      startButton.click();
      await panel.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;

      sinon.assert.calledOnceWithExactly(startSamplingSpy, {samplingInterval: 16384});
      assert.isTrue(Profiler.ProfilesPanel.ProfilesPanel.registry.samplingHeapProfileType.recording);

      const profileComplete = Profiler.ProfilesPanel.ProfilesPanel.registry.samplingHeapProfileType.once(
          Profiler.ProfileHeader.ProfileEvents.PROFILE_COMPLETE);
      const sidebarRecordButton = panel.element.querySelector<Buttons.Button.Button>(
          '.profiles-tree-sidebar .profiles-toolbar devtools-button');
      assert.exists(sidebarRecordButton);
      sidebarRecordButton.click();
      await profileComplete;
      await panel.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();

      sinon.assert.calledOnce(stopSamplingSpy);
      assert.instanceOf(panel.visibleView, Profiler.HeapProfileView.HeapProfileView);
      const profileView = panel.visibleView;
      assert.isTrue(profileView.isShowing());

      const tree = panel.element.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
      assert.exists(tree);
      tree.flushPendingUpdatesForTesting();
      await UI.Widget.Widget.allUpdatesComplete;
      const selectedSidebarText =
          tree.getInternalTreeOutlineForTest().selectedTreeElement?.listItemElement.textContent ?? '';
      assert.include(selectedSidebarText, 'Profile 1');

      const viewModeSelect = panel.element.querySelector<HTMLSelectElement>('select[aria-label="Profile view mode"]');
      assert.exists(viewModeSelect);
      assert.strictEqual(viewModeSelect.value, Profiler.HeapProfileView.ViewTypes.HEAVY);

      const dataGrid = profileView.contentElement.querySelector('devtools-data-grid');
      assert.exists(dataGrid);
      const gridText = dataGrid.deepInnerText();
      assert.include(gridText, '(anonymous)');
      assert.include(gridText, 'app.js:34');

      const viewRect = profileView.element.getBoundingClientRect();
      assert.isAbove(viewRect.width, 0);
      assert.isAbove(viewRect.height, 0);
      await assertNoAxeViolations(panel.element);
    } finally {
      panel.detach();
    }
  });
});
