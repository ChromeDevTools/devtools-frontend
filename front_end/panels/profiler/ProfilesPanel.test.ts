// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Host from '../../core/host/host.js';
import type * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {renderElementIntoDOM, setTestUniverseForWidgets} from '../../testing/DOMHelpers.js';
import {expectCall} from '../../testing/ExpectStubCall.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {beforeEachWithTeardown} from '../../testing/TestTeardown.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Profiler from './profiler.js';

const RECORD_ACTION_ID = 'profiler.heap-toggle-recording';
const SIDEBAR_ACTION_IDS = [
  'profiler.clear-all',
  'profiler.load-from-file',
  'profiler.save-to-file',
  'components.collect-garbage',
];

function getProfilerActions(): UI.ActionRegistration.ActionRegistration[] {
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

function registerProfilerActions(): void {
  for (const action of getProfilerActions()) {
    UI.ActionRegistration.maybeRemoveActionExtension(action.actionId);
    UI.ActionRegistration.registerActionExtension(action);
  }
  const actionRegistry = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
  UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry});
}

function unregisterProfilerActions(): void {
  UI.ShortcutRegistry.ShortcutRegistry.removeInstance();
  UI.ActionRegistry.ActionRegistry.reset();
  for (const action of getProfilerActions()) {
    UI.ActionRegistration.maybeRemoveActionExtension(action.actionId);
  }
}

describe('ProfilesPanel', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  const {ProfilesPanel} = Profiler.ProfilesPanel;
  let universe: TestUniverse;

  beforeEachWithTeardown(
      () => {
        universe = new TestUniverse();
        setTestUniverseForWidgets(universe);
        sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(universe.targetManager);
        sinon.stub(SDK.IsolateManager.IsolateManager, 'instance').returns(universe.isolateManager);
        sinon.stub(universe.isolateManager, 'observeIsolates');
        sinon.stub(Workspace.Workspace.WorkspaceImpl, 'instance').returns(universe.workspace);
        UI.ZoomManager.ZoomManager.instance(
            {forceNew: true, win: window, frontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance});
        registerProfilerActions();
      },
      async () => {
        // Let pending launcher view updates run before the environment is torn down.
        await UI.Widget.Widget.allUpdatesComplete;
        UI.Context.Context.instance().setFlavor(Profiler.ProfileHeader.ProfileHeader, null);
        UI.Context.Context.instance().setFlavor(ProfilesPanel, null);
        UI.Context.Context.removeInstance();
        UI.ZoomManager.ZoomManager.removeInstance();
        unregisterProfilerActions();
        ProfilesPanel.resetRegistryForTest();
        universe.dispose();
      });

  it('renders the sidebar toolbar buttons', async () => {
    const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
    await panel.updateComplete;
    const [recordButton, ...actionButtons] =
        [...panel.element.querySelectorAll<Buttons.Button.Button>('.profiles-tree-sidebar devtools-button')];
    assert.instanceOf(recordButton, Buttons.Button.Button);
    assert.isTrue(recordButton.disabled);
    assert.deepEqual(actionButtons.map(b => b.jslogContext), SIDEBAR_ACTION_IDS);
  });

  it('opens a file selector when showing load from file dialog', () => {
    const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
    const click = sinon.stub(HTMLInputElement.prototype, 'click');
    panel.showLoadFromFileDialog();
    sinon.assert.calledOnce(click);
  });

  it('renders and selects the launcher item in the sidebar tree by default', async () => {
    const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
    renderElementIntoDOM(panel);
    try {
      await panel.updateComplete;
      assert.exists(panel.contentElement.querySelector('devtools-split-view'));
      assert.isTrue(panel.contentElement.querySelector('#profile-views')?.contains(panel.launcherView.element));
      const tree = panel.contentElement.querySelector('devtools-tree')!;
      assert.isTrue(tree.hasAttribute('autofocus'));
      tree.flushPendingUpdatesForTesting();
      assert.isTrue(tree.getInternalTreeOutlineForTest().firstChild()?.selected);
    } finally {
      panel.detach();
    }
  });

  it('selects newly added profiles in the sidebar tree', async () => {
    const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
    const profile = new Profiler.HeapSnapshotView.HeapProfileHeader(
        null, ProfilesPanel.registry.heapSnapshotProfileType, 'Snapshot 1');
    panel.addProfileHeader(profile);
    renderElementIntoDOM(panel);
    try {
      await panel.updateComplete;
      assert.strictEqual(panel.visibleView, panel.viewForProfile(profile));
      const section = panel.typeIdToSidebarSection[profile.profileType().id].toSidebarSection();
      assert.lengthOf(section.entries, 1);
      const tree = panel.element.querySelector('devtools-tree')!;
      tree.flushPendingUpdatesForTesting();
      await UI.Widget.Widget.allUpdatesComplete;
      assert.strictEqual(tree.getInternalTreeOutlineForTest()
                             .selectedTreeElement?.listItemElement.querySelector('.title')
                             ?.textContent,
                         'Snapshot 1');
    } finally {
      panel.detach();
    }
  });

  it('opens the profile options menu when clicking the rendered menu button', async () => {
    const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
    const profile = new Profiler.HeapSnapshotView.HeapProfileHeader(
        null, ProfilesPanel.registry.heapSnapshotProfileType, 'Snapshot 1');
    panel.addProfileHeader(profile);
    renderElementIntoDOM(panel);
    try {
      await panel.updateComplete;
      const tree = panel.element.querySelector('devtools-tree')!;
      tree.flushPendingUpdatesForTesting();
      await UI.Widget.Widget.allUpdatesComplete;

      const selectedItem = tree.getInternalTreeOutlineForTest().selectedTreeElement?.listItemElement;
      assert.exists(selectedItem);
      const menuButton = selectedItem.querySelector<UI.ContextMenu.MenuButton>('devtools-menu-button');
      assert.exists(menuButton);

      const appendItems = sinon.spy(UI.ContextMenu.ContextMenu.prototype, 'appendItemsAtLocation');
      const show = sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show');
      const showCalled = expectCall(show, {fakeFn: () => Promise.resolve()});
      const innerButton = menuButton.shadowRoot?.querySelector<HTMLElement>('devtools-button');
      assert.exists(innerButton);
      innerButton.click();
      await showCalled;

      sinon.assert.calledOnceWithExactly(appendItems, 'profilerMenu');
      sinon.assert.calledOnce(show);
    } finally {
      panel.detach();
    }
  });

  it('updates subtitle, aria-label, and preserves an in-progress rename across updates', async () => {
    const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
    const profile = new Profiler.HeapSnapshotView.HeapProfileHeader(
        null, ProfilesPanel.registry.heapSnapshotProfileType, 'Snapshot 1');
    panel.addProfileHeader(profile);
    renderElementIntoDOM(panel);
    try {
      await panel.updateComplete;
      const tree = panel.element.querySelector('devtools-tree')!;
      tree.flushPendingUpdatesForTesting();
      await UI.Widget.Widget.allUpdatesComplete;

      const treeElement = tree.getInternalTreeOutlineForTest().selectedTreeElement!;
      const listItem = treeElement.listItemElement;
      const prompt = listItem.querySelector<UI.TextPrompt.TextPromptElement>('devtools-prompt');
      assert.exists(prompt);

      listItem.dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
      await panel.updateComplete;
      tree.flushPendingUpdatesForTesting();
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isTrue(prompt.hasAttribute('editing'));
      const editable = prompt.shadowRoot?.querySelector<HTMLElement>('.text-prompt');
      assert.exists(editable);
      editable.textContent = 'Draft';

      profile.updateStatus('Loading\u2026', true);
      await panel.updateComplete;
      tree.flushPendingUpdatesForTesting();
      await UI.Widget.Widget.allUpdatesComplete;

      // Prompt element and in-progress draft survive status updates without DOM recreation.
      assert.strictEqual(listItem.querySelector('devtools-prompt'), prompt);
      assert.isTrue(prompt.hasAttribute('editing'));
      assert.strictEqual(editable.textContent, 'Draft');
      assert.strictEqual(listItem.querySelector('.subtitle')?.textContent, '(Loading\u2026)');
      assert.isTrue(listItem.classList.contains('wait'));
      assert.strictEqual(listItem.getAttribute('aria-label'), 'Snapshot 1, Loading\u2026');

      const sidebarEntry = panel.typeIdToSidebarSection[profile.profileType().id].sidebarElementForProfile(profile)!;
      sidebarEntry.setMainTitle('Run 2');
      await panel.updateComplete;
      tree.flushPendingUpdatesForTesting();
      await UI.Widget.Widget.allUpdatesComplete;
      assert.strictEqual(editable.textContent, 'Draft');

      editable.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
      await panel.updateComplete;
      tree.flushPendingUpdatesForTesting();
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isFalse(prompt.hasAttribute('editing'));
      assert.strictEqual(prompt.textContent, 'Run 2');
    } finally {
      panel.detach();
    }
  });

  it('removes a profile on Delete keydown and ignores Delete while editing', async () => {
    const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
    const profileType = ProfilesPanel.registry.heapSnapshotProfileType;
    const profile = new Profiler.HeapSnapshotView.HeapProfileHeader(null, profileType, 'Snapshot 1');
    panel.addProfileHeader(profile);
    renderElementIntoDOM(panel);
    try {
      await panel.updateComplete;
      const tree = panel.element.querySelector('devtools-tree')!;
      tree.flushPendingUpdatesForTesting();
      await UI.Widget.Widget.allUpdatesComplete;

      const listItem = tree.getInternalTreeOutlineForTest().selectedTreeElement!.listItemElement;
      const removeProfile = sinon.stub(profileType, 'removeProfile');

      listItem.dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
      await panel.updateComplete;
      tree.flushPendingUpdatesForTesting();
      await UI.Widget.Widget.allUpdatesComplete;
      listItem.dispatchEvent(new KeyboardEvent('keydown', {key: 'Delete', bubbles: true, cancelable: true}));
      sinon.assert.notCalled(removeProfile);

      const sidebarEntry = panel.typeIdToSidebarSection[profileType.id].sidebarElementForProfile(profile)!;
      sidebarEntry.cancelEditing();
      await panel.updateComplete;
      tree.flushPendingUpdatesForTesting();
      await UI.Widget.Widget.allUpdatesComplete;

      listItem.dispatchEvent(new KeyboardEvent('keydown', {key: 'Delete', bubbles: true, cancelable: true}));
      sinon.assert.calledOnceWithExactly(removeProfile, profile);
    } finally {
      panel.detach();
    }
  });

  it('keeps section headers expanded on ArrowLeft and makes group headers non-selectable toggle-on-click', async () => {
    const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
    const profileType = ProfilesPanel.registry.heapSnapshotProfileType;
    const first = new Profiler.HeapSnapshotView.HeapProfileHeader(null, profileType, 'Snapshot 1');
    const second = new Profiler.HeapSnapshotView.HeapProfileHeader(null, profileType, 'Snapshot 1');
    panel.addProfileHeader(first);
    panel.addProfileHeader(second);
    renderElementIntoDOM(panel);
    try {
      await panel.updateComplete;
      const tree = panel.element.querySelector('devtools-tree')!;
      tree.flushPendingUpdatesForTesting();
      await UI.Widget.Widget.allUpdatesComplete;

      const outline = tree.getInternalTreeOutlineForTest();
      const sectionElement = outline.rootElement().childAt(1)!;
      assert.isFalse(sectionElement.isCollapsible());
      assert.isTrue(sectionElement.expanded);

      const groupElement = sectionElement.childAt(0)!;
      assert.isFalse(groupElement.selectable);
      assert.isTrue(groupElement.toggleOnClick);
      assert.isTrue(groupElement.expanded);

      // Clicking the group header collapses it rather than selecting it.
      groupElement.listItemElement.click();
      assert.isFalse(groupElement.expanded);
      groupElement.listItemElement.click();
      assert.isTrue(groupElement.expanded);

      // ArrowLeft on a top-level item in a section must not collapse the section header.
      const third = new Profiler.HeapSnapshotView.HeapProfileHeader(null, profileType, 'Standalone');
      panel.addProfileHeader(third);
      panel.showProfile(third);
      await panel.updateComplete;
      tree.flushPendingUpdatesForTesting();
      await UI.Widget.Widget.allUpdatesComplete;
      const standaloneElement = sectionElement.childAt(1)!;
      standaloneElement.select();
      outline.contentElement.dispatchEvent(
          new KeyboardEvent('keydown', {key: 'ArrowLeft', bubbles: true, cancelable: true}));
      assert.isTrue(sectionElement.expanded);
    } finally {
      panel.detach();
    }
  });

  it('selects remaining profile when deleting selected run of a 2-run group and handles renamed/prototype titles',
     async () => {
       const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
       const profileType = ProfilesPanel.registry.heapSnapshotProfileType;
       const first = new Profiler.HeapSnapshotView.HeapProfileHeader(null, profileType, 'constructor');
       const second = new Profiler.HeapSnapshotView.HeapProfileHeader(null, profileType, 'constructor');
       panel.addProfileHeader(first);
       panel.addProfileHeader(second);
       panel.showProfile(first);
       renderElementIntoDOM(panel);
       try {
         await panel.updateComplete;
         const tree = panel.element.querySelector('devtools-tree')!;
         tree.flushPendingUpdatesForTesting();
         await UI.Widget.Widget.allUpdatesComplete;

         // Rename the first grouped run before deleting it.
         const firstEntry = panel.typeIdToSidebarSection[profileType.id].sidebarElementForProfile(first)!;
         firstEntry.ondblclick();
         firstEntry.commitEditing('Renamed run');
         assert.strictEqual(firstEntry.mainTitle, 'Renamed run');

         panel.removeProfileHeader(first);
         await panel.updateComplete;
         tree.flushPendingUpdatesForTesting();
         await UI.Widget.Widget.allUpdatesComplete;

         assert.strictEqual(panel.visibleView, panel.viewForProfile(second));
         const entries = panel.typeIdToSidebarSection[profileType.id].toSidebarSection().entries;
         assert.lengthOf(entries, 1);
         assert.strictEqual(tree.getInternalTreeOutlineForTest()
                                .selectedTreeElement?.listItemElement.querySelector('.title')
                                ?.textContent,
                            'constructor');

         panel.removeProfileHeader(second);
         await panel.updateComplete;
         assert.strictEqual(panel.visibleView, panel.launcherView);
         assert.strictEqual(panel.typeIdToSidebarSection[profileType.id].profileGroups.size, 0);
       } finally {
         panel.detach();
       }
     });
});
