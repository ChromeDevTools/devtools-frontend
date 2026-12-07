// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import type * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {registerTestTeardown} from '../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Profiler from './profiler.js';

class TestProfileType extends Profiler.ProfileHeader.ProfileType {
  readonly #description: string;
  readonly #instant: boolean;
  readonly #customContent: UI.UIUtils.CheckboxLabel|null;

  constructor(id: string, name: string, description: string, instant: boolean, customContentLabel?: string) {
    super(id, name);
    this.#description = description;
    this.#instant = instant;
    this.#customContent = customContentLabel ?
        UI.UIUtils.CheckboxLabel.create(customContentLabel as Platform.UIString.LocalizedString, false) :
        null;
  }

  override get description(): string {
    return this.#description;
  }

  override isInstantProfile(): boolean {
    return this.#instant;
  }

  override customContent(): Element|null {
    return this.#customContent;
  }

  override setCustomContentEnabled(enable: boolean): void {
    if (this.#customContent) {
      this.#customContent.disabled = !enable;
    }
  }
}

describe('ProfileLauncherView', () => {
  setupLocaleHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;
  let isolates: SDK.IsolateManager.Isolate[];
  let panel: Profiler.ProfilesPanel.ProfilesPanel;

  beforeEach(() => {
    universe = new TestUniverse();
    isolates = [];
    panel = {
      toggleRecord: sinon.spy(),
    } as unknown as Profiler.ProfilesPanel.ProfilesPanel;

    sinon.stub(Common.Settings.Settings, 'instance').returns(universe.settings);
    sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(universe.targetManager);
    sinon.stub(SDK.IsolateManager.IsolateManager, 'instance').returns(universe.isolateManager);
    sinon.stub(universe.isolateManager, 'observeIsolates').callsFake(observer => {
      for (const isolate of isolates) {
        observer.isolateAdded(isolate);
      }
    });
    sinon.stub(universe.isolateManager, 'isolates').callsFake(() => isolates.values());
    registerTestTeardown(() => {
      UI.Context.Context.removeInstance();
      universe.dispose();
    });
  });

  function createIsolate(id: string, name: string, usedHeapSize: number): SDK.IsolateManager.Isolate {
    const target = universe.createTarget({
      id: id as Protocol.Target.TargetID,
      name,
    });
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.isNotNull(runtimeModel);
    const isolate = new SDK.IsolateManager.Isolate(id, universe.isolateManager);
    isolate.models().add(runtimeModel);
    sinon.stub(isolate, 'usedHeapSize').returns(usedHeapSize);
    sinon.stub(isolate, 'usedHeapSizeGrowRate').returns(0);
    isolates.push(isolate);
    return isolate;
  }

  it('renders profile types, embedded isolate selector, and action buttons', async () => {
    const mainIsolate = createIsolate('isolate-1', 'Main', 12_400_000);
    const workerIsolate = createIsolate('isolate-2', 'Worker', 1_600_000);

    const view = new Profiler.ProfileLauncherView.ProfileLauncherView(panel);
    const heapSnapshotType = new TestProfileType(
        'HEAP',
        'Heap snapshot',
        'Snapshot heap objects.',
        true,
    );
    const allocationType = new TestProfileType(
        'TIMELINE',
        'Allocations on timeline',
        'Record allocations.',
        false,
        'Record allocation stacks',
    );
    view.addProfileType(heapSnapshotType);
    view.addProfileType(allocationType);
    view.restoreSelectedProfileType();
    view.updateProfileType(heapSnapshotType, true);

    renderElementIntoDOM(view, {includeCommonStyles: true, width: 600, height: 480});
    await UI.Widget.Widget.allUpdatesComplete;

    universe.isolateManager.dispatchEventToListeners(SDK.IsolateManager.Events.MEMORY_CHANGED, mainIsolate);
    universe.isolateManager.dispatchEventToListeners(SDK.IsolateManager.Events.MEMORY_CHANGED, workerIsolate);
    await UI.Widget.Widget.allUpdatesComplete;

    await assertScreenshot('profiler/profile_launcher_view.png');
  });
});
