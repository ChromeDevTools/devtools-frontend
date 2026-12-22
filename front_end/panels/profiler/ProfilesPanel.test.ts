// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Host from '../../core/host/host.js';
import type * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import * as HeapSnapshotModel from '../../models/heap_snapshot/heap_snapshot.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {
  assertScreenshot,
  doubleRaf,
  renderElementIntoDOM,
  setTestUniverseForWidgets,
} from '../../testing/DOMHelpers.js';
import {expectCall} from '../../testing/ExpectStubCall.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {beforeEachWithTeardown} from '../../testing/TestTeardown.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html, nothing} from '../../ui/lit/lit.js';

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

const dataDisplayDelegate: Profiler.ProfileHeader.DataDisplayDelegate = {
  showProfile: () => null,
  showObject: () => {},
  linkifyObject: () => Promise.resolve(null),
};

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

  function createPanel() {
    const view = createViewFunctionStub(ProfilesPanel);
    const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID, view);
    return {panel, view};
  }

  function createHeapSnapshotProfile(title = 'Snapshot 1'): Profiler.HeapSnapshotView.HeapProfileHeader {
    return new Profiler.HeapSnapshotView.HeapProfileHeader(null, ProfilesPanel.registry.heapSnapshotProfileType, title);
  }

  interface SidebarTreeNodeSnapshot {
    title: string|null;
    classes: string[];
    hasIcon: boolean;
    selected: boolean;
    children: SidebarTreeNodeSnapshot[];
  }

  function dumpSidebarTree(container: Element): SidebarTreeNodeSnapshot[] {
    const tree = container.querySelector('devtools-tree');
    assert.instanceOf(tree, UI.TreeOutline.TreeViewElement);
    tree.flushPendingUpdatesForTesting();
    const snapshot = (item: UI.TreeOutline.TreeElement): SidebarTreeNodeSnapshot => ({
      title: item.listItemElement.querySelector('.titles .title, .title')?.textContent ?? null,
      classes: [...item.listItemElement.classList],
      hasIcon: Boolean(item.listItemElement.querySelector('.icon')),
      selected: item.selected,
      children: item.children().map(snapshot),
    });
    return tree.getInternalTreeOutlineForTest().rootElement().children().map(snapshot);
  }

  function findSelectedSidebarItem(nodes: SidebarTreeNodeSnapshot[]): SidebarTreeNodeSnapshot|null {
    for (const node of nodes) {
      if (node.selected) {
        return node;
      }
      const selectedChild = findSelectedSidebarItem(node.children);
      if (selectedChild) {
        return selectedChild;
      }
    }
    return null;
  }

  describe('presenter', () => {
    it('shows the launcher view when created', async () => {
      const {panel, view} = createPanel();
      await panel.updateComplete;

      assert.strictEqual(panel.visibleView, panel.launcherView);
      assert.strictEqual(view.input.visibleView, panel.launcherView);
    });

    it('passes the launcher state and one section per profile type to the view', async () => {
      const {panel, view} = createPanel();
      await panel.updateComplete;

      assert.isTrue(view.input.launcherSelected);
      assert.isNull(view.input.selectedSidebarElement);
      assert.deepEqual(
          view.input.sidebarSections,
          panel.profileTypes.map(type => ({
                                   typeId: type.id,
                                   title: type.treeItemTitle,
                                   entries: [],
                                 })),
      );
      assert.isTrue(view.input.profileViewToolbarHidden);
      assert.strictEqual(view.input.profileViewToolbarItems, nothing);
    });

    it('disables the record button while no profiler target is selected', async () => {
      const {panel, view} = createPanel();
      await panel.updateComplete;

      assert.deepEqual(view.input.recordButton, {
        jslogContext: RECORD_ACTION_ID,
        iconName: UI.ActionRegistration.IconClass.START_RECORDING,
        toggledIconName: UI.ActionRegistration.IconClass.STOP_RECORDING,
        toggleType: Buttons.Button.ToggleType.RED,
        title: 'Another profiler is already active',
        enabled: false,
        toggled: false,
      });
    });

    it('executes the recording action when the record button is clicked', async () => {
      const {panel, view} = createPanel();
      await panel.updateComplete;
      const execute = sinon.stub(panel.toggleRecordAction, 'execute').resolves(true);

      view.input.onToggleRecord();

      sinon.assert.calledOnce(execute);
    });

    it('shows a profile view and its toolbar items', async () => {
      const {panel, view} = createPanel();
      const profile = createHeapSnapshotProfile();
      panel.addProfileHeader(profile);

      const profileView = panel.showProfile(profile);

      assert.instanceOf(profileView, Profiler.HeapSnapshotView.HeapSnapshotView);
      assert.strictEqual(panel.visibleView, profileView);
      assert.strictEqual(UI.Context.Context.instance().flavor(Profiler.ProfileHeader.ProfileHeader), profile);
      await panel.updateComplete;
      assert.strictEqual(view.input.visibleView, profileView);
      assert.isFalse(view.input.launcherSelected);
      assert.isNotNull(view.input.selectedSidebarElement);
      assert.isFalse(view.input.profileViewToolbarHidden);
      assert.notStrictEqual(view.input.profileViewToolbarItems, nothing);
    });

    it('groups multiple profiles with the same title in a section', async () => {
      const {panel, view} = createPanel();
      const profile1 = createHeapSnapshotProfile('Snapshot');
      const profile2 = createHeapSnapshotProfile('Snapshot');

      panel.addProfileHeader(profile1);
      panel.addProfileHeader(profile2);
      await panel.updateComplete;

      const heapSection =
          view.input.sidebarSections.find(s => s.typeId === ProfilesPanel.registry.heapSnapshotProfileType.id);
      assert.exists(heapSection);
      assert.lengthOf(heapSection.entries, 1);
      const [groupEntry] = heapSection.entries;
      if (groupEntry instanceof Profiler.ProfileSidebarTreeElement.ProfileSidebarTreeElement) {
        assert.fail('Expected groupEntry to be a SidebarProfileGroup');
      }
      assert.strictEqual(groupEntry.title, 'Snapshot');
      assert.lengthOf(groupEntry.elements, 2);
    });

    it('removes a file-loaded profile whose title matches an existing profile group', async () => {
      const {panel, view} = createPanel();
      const recorded1 = createHeapSnapshotProfile('Snapshot');
      const recorded2 = createHeapSnapshotProfile('Snapshot');
      const loaded = createHeapSnapshotProfile('Snapshot');
      loaded.setFromFile();

      panel.addProfileHeader(recorded1);
      panel.addProfileHeader(recorded2);
      panel.addProfileHeader(loaded);
      panel.removeProfileHeader(loaded);
      await panel.updateComplete;

      const heapSection =
          view.input.sidebarSections.find(s => s.typeId === ProfilesPanel.registry.heapSnapshotProfileType.id);
      assert.exists(heapSection);
      assert.lengthOf(heapSection.entries, 1);
    });

    it('shows the launcher view again when reset', async () => {
      const {panel, view} = createPanel();
      const profile = createHeapSnapshotProfile();
      panel.addProfileHeader(profile);
      panel.showProfile(profile);
      await panel.updateComplete;
      assert.isNotNull(view.input.selectedSidebarElement);

      panel.reset();

      assert.strictEqual(panel.visibleView, panel.launcherView);
      assert.isNull(UI.Context.Context.instance().flavor(Profiler.ProfileHeader.ProfileHeader));
      await panel.updateComplete;
      assert.strictEqual(view.input.visibleView, panel.launcherView);
      assert.isTrue(view.input.launcherSelected);
      assert.isNull(view.input.selectedSidebarElement);
      assert.isTrue(view.input.profileViewToolbarHidden);
      assert.strictEqual(view.input.profileViewToolbarItems, nothing);
    });

    it('opens a file selector to load a profile', () => {
      const {panel} = createPanel();
      const click = sinon.stub(HTMLInputElement.prototype, 'click');

      panel.showLoadFromFileDialog();

      sinon.assert.calledOnce(click);
      const fileSelector = click.firstCall.thisValue;
      assert.instanceOf(fileSelector, HTMLInputElement);
      assert.strictEqual(fileSelector.type, 'file');
    });

    it('dispatches loadFromFile to the matching profile type for .heapsnapshot files', async () => {
      const {panel} = createPanel();
      const heapSnapshotType = ProfilesPanel.registry.heapSnapshotProfileType;
      const snapshotReceived =
          heapSnapshotType.once(Profiler.HeapSnapshotView.HeapSnapshotProfileTypeEvents.SNAPSHOT_RECEIVED);
      const snapshotJson = JSON.stringify({
        snapshot: {
          meta: {
            node_fields: ['type', 'name', 'id', 'self_size', 'retained_size', 'dominator', 'edge_count'],
            node_types: [['hidden'], '', '', '', '', '', ''],
            edge_fields: ['type', 'name_or_index', 'to_node'],
            edge_types: [['element'], '', ''],
          },
          node_count: 1,
          edge_count: 0,
        },
        nodes: [0, 0, 1, 0, 0, 0, 0],
        edges: [],
        strings: [''],
      });
      const file = new File([snapshotJson], 'mock.heapsnapshot', {type: 'text/plain'});

      try {
        await panel.loadFromFile(file);
        const loadedProfile = await snapshotReceived;
        assert.instanceOf(loadedProfile, Profiler.HeapSnapshotView.HeapProfileHeader);
        assert.strictEqual(loadedProfile.title, 'mock');
        assert.isTrue(loadedProfile.fromFile());
        assert.isFalse(loadedProfile.canSaveToFile());
        assert.include(heapSnapshotType.getProfiles(), loadedProfile);
        const snapshotProxy = await loadedProfile.loadPromise;
        function waitForMethodCall<TArgs extends unknown[], TResult>(
            stub: sinon.SinonStub<TArgs, Promise<TResult>>,
            impl: (...args: TArgs) => Promise<TResult>,
            ): Promise<TResult> {
          const {promise, resolve} = Promise.withResolvers<TResult>();
          stub.callsFake((...args: TArgs) => {
            const result = impl(...args);
            resolve(result);
            return result;
          });
          return promise;
        }
        const getStatistics = snapshotProxy.getStatistics.bind(snapshotProxy);
        const getNativeContextSizes = snapshotProxy.getNativeContextSizes.bind(snapshotProxy);
        const aggregatesWithFilter = snapshotProxy.aggregatesWithFilter.bind(snapshotProxy);
        const populateSettled = Promise.all([
          waitForMethodCall(sinon.stub(snapshotProxy, 'getStatistics'), getStatistics),
          waitForMethodCall(sinon.stub(snapshotProxy, 'getNativeContextSizes'), getNativeContextSizes),
          waitForMethodCall(sinon.stub(snapshotProxy, 'aggregatesWithFilter'), aggregatesWithFilter),
        ]);
        panel.showProfile(loadedProfile);
        assert.strictEqual(panel.visibleView, panel.viewForProfile(loadedProfile));
        // Await HeapSnapshotView.populate() worker RPCs before reset() terminates the worker.
        await Promise.all([panel.updateComplete, populateSettled]);
        await UI.Widget.Widget.allUpdatesComplete;
        await panel.updateComplete;
      } finally {
        heapSnapshotType.reset();
      }
    });

    it('disables and ignores save-to-file for detached elements profiles', () => {
      const {panel} = createPanel();
      const saveAction = UI.ActionRegistry.ActionRegistry.instance().getAction('profiler.save-to-file');
      const actionDelegate = new Profiler.ProfilesPanel.ActionDelegate();
      const detachedProfile = new Profiler.HeapDetachedElementsView.DetachedElementsProfileHeader(
          null, ProfilesPanel.registry.detachedElementProfileType, []);
      const detachedSave = sinon.stub(detachedProfile, 'saveToFile');
      const heapProfile = createHeapSnapshotProfile('Snapshot 1');
      const heapSave = sinon.stub(heapProfile, 'saveToFile');

      panel.addProfileHeader(detachedProfile);
      panel.showProfile(detachedProfile);
      assert.isFalse(saveAction.enabled());
      assert.isFalse(actionDelegate.handleAction(UI.Context.Context.instance(), 'profiler.save-to-file'));
      sinon.assert.notCalled(detachedSave);

      panel.addProfileHeader(heapProfile);
      panel.showProfile(heapProfile);
      assert.isTrue(saveAction.enabled());
      assert.isTrue(actionDelegate.handleAction(UI.Context.Context.instance(), 'profiler.save-to-file'));
      sinon.assert.calledOnce(heapSave);

      panel.showProfile(detachedProfile);
      assert.isFalse(saveAction.enabled());
    });
  });

  it('renders the launcher view and selects the launcher item with the default view', async () => {
    const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
    renderElementIntoDOM(panel);
    try {
      await panel.updateComplete;

      const profileViews = panel.contentElement.querySelector('#profile-views');
      assert.exists(profileViews);
      assert.isTrue(profileViews.contains(panel.launcherView.element));
      const [launcherItem] = dumpSidebarTree(panel.contentElement);
      assert.exists(launcherItem);
      assert.isTrue(launcherItem.selected);
      assert.include(launcherItem.classes, 'profile-launcher-view-tree-item');
    } finally {
      panel.detach();
    }
  });

  it('selects newly added profiles in the sidebar tree', async () => {
    const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
    const profile = createHeapSnapshotProfile('Snapshot 1');
    panel.addProfileHeader(profile);
    renderElementIntoDOM(panel);
    try {
      await panel.updateComplete;
      assert.strictEqual(panel.visibleView, panel.viewForProfile(profile));
      await UI.Widget.Widget.allUpdatesComplete;
      const selectedItem = findSelectedSidebarItem(dumpSidebarTree(panel.element));
      assert.strictEqual(selectedItem?.title, 'Snapshot 1');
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

  it('computes the small waiting spinner clip-path from size tokens', async () => {
    const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
    const first = createHeapSnapshotProfile('Snapshot');
    const second = createHeapSnapshotProfile('Snapshot');
    panel.addProfileHeader(first);
    panel.addProfileHeader(second);
    second.updateStatus('Loading\u2026', true);
    panel.showProfile(second);
    renderElementIntoDOM(panel, {includeCommonStyles: true});
    try {
      await panel.updateComplete;
      const tree = panel.element.querySelector('devtools-tree');
      assert.instanceOf(tree, UI.TreeOutline.TreeViewElement);
      tree.flushPendingUpdatesForTesting();
      await UI.Widget.Widget.allUpdatesComplete;

      const selectedItem = tree.getInternalTreeOutlineForTest().selectedTreeElement?.listItemElement;
      assert.exists(selectedItem);
      assert.isTrue(selectedItem.classList.contains('small'));
      assert.isTrue(selectedItem.classList.contains('wait'));
      const spinner = selectedItem.querySelector('.spinner');
      assert.exists(spinner);

      const beforeStyle = window.getComputedStyle(spinner, '::before');
      assert.strictEqual(beforeStyle.width, '14px');
      assert.strictEqual(beforeStyle.borderTopWidth, '2px');
      assert.strictEqual(beforeStyle.clipPath, 'inset(0px calc(100% - 9px) calc(100% - 9px) 0px)');
    } finally {
      panel.detach();
    }
  });

  describe('view', () => {
    const {DEFAULT_VIEW} = Profiler.ProfilesPanel;

    function renderView(input: Partial<Profiler.ProfilesPanel.ViewInput> = {}, target?: HTMLElement) {
      if (!target) {
        target = document.createElement('div');
        renderElementIntoDOM(target);
      }
      DEFAULT_VIEW({
        panelName: 'heap-profiler',
        recordButton: {
          jslogContext: RECORD_ACTION_ID,
          iconName: UI.ActionRegistration.IconClass.START_RECORDING,
          toggledIconName: UI.ActionRegistration.IconClass.STOP_RECORDING,
          toggleType: Buttons.Button.ToggleType.RED,
          title: 'Take heap snapshot',
          enabled: true,
          toggled: false,
        },
        onToggleRecord: () => {},
        launcherSelected: true,
        onSelectLauncher: () => {},
        sidebarSections: [],
        selectedSidebarElement: null,
        profileViewToolbarItems: nothing,
        profileViewToolbarHidden: true,
        visibleView: null,
        ...input,
      },
                   undefined, target);
      return {target};
    }

    function getSidebarButtons(target: HTMLElement): Buttons.Button.Button[] {
      return [...target.querySelectorAll<Buttons.Button.Button>('.profiles-tree-sidebar devtools-button')];
    }

    it('renders the record button with its title and state', () => {
      const {target} = renderView();

      const [recordButton] = getSidebarButtons(target);
      assert.instanceOf(recordButton, Buttons.Button.Button);
      assert.strictEqual(recordButton.title, 'Take heap snapshot');
      assert.strictEqual(recordButton.accessibleLabel, 'Take heap snapshot');
      assert.isFalse(recordButton.disabled);
      assert.isFalse(recordButton.toggled);
    });

    it('disables the record button', () => {
      const {target} = renderView({
        recordButton: {
          jslogContext: RECORD_ACTION_ID,
          iconName: UI.ActionRegistration.IconClass.START_RECORDING,
          toggledIconName: UI.ActionRegistration.IconClass.STOP_RECORDING,
          toggleType: Buttons.Button.ToggleType.RED,
          title: 'Another profiler is already active',
          enabled: false,
          toggled: false,
        },
      });

      const [recordButton] = getSidebarButtons(target);
      assert.isTrue(recordButton.disabled);
      assert.strictEqual(recordButton.accessibleLabel, 'Another profiler is already active');
    });

    it('calls onToggleRecord when the record button is clicked', () => {
      const onToggleRecord = sinon.stub();
      const {target} = renderView({onToggleRecord});

      const [recordButton] = getSidebarButtons(target);
      recordButton.click();

      sinon.assert.calledOnce(onToggleRecord);
    });

    it('binds the remaining sidebar toolbar buttons to their actions', () => {
      const {target} = renderView();

      const [, ...actionButtons] = getSidebarButtons(target);
      assert.deepEqual(actionButtons.map(button => button.jslogContext), SIDEBAR_ACTION_IDS);
    });

    it('renders the launcher item, profile sections, and profile groups in the sidebar tree', () => {
      const profile1 = createHeapSnapshotProfile('Snapshot');
      const profile2 = createHeapSnapshotProfile('Snapshot');
      const element1 = new Profiler.ProfileSidebarTreeElement.ProfileSidebarTreeElement(
          dataDisplayDelegate, profile1, 'heap-snapshot-sidebar-tree-item');
      const element2 = new Profiler.ProfileSidebarTreeElement.ProfileSidebarTreeElement(
          dataDisplayDelegate, profile2, 'heap-snapshot-sidebar-tree-item');
      const {target} = renderView({
        sidebarSections: [{
          typeId: 'HEAP',
          title: 'HEAP SNAPSHOTS',
          entries: [{
            title: 'Snapshot',
            elements: [element1, element2],
          }],
        }],
      });

      const [launcherItem, sectionItem] = dumpSidebarTree(target);
      assert.exists(launcherItem);
      assert.include(launcherItem.classes, 'profile-launcher-view-tree-item');
      assert.strictEqual(launcherItem.title, 'Profiles');
      assert.exists(sectionItem);
      assert.include(sectionItem.classes, 'profiles-tree-section');
      const [groupItem] = sectionItem.children;
      assert.exists(groupItem);
      assert.include(groupItem.classes, 'profile-group-sidebar-tree-item');
      assert.strictEqual(groupItem.title, 'Snapshot');
      assert.isTrue(groupItem.hasIcon);
      assert.lengthOf(groupItem.children, 2);
      assert.include(groupItem.children[0].classes, 'heap-snapshot-sidebar-tree-item');
      assert.include(groupItem.children[1].classes, 'heap-snapshot-sidebar-tree-item');
      target.remove();
    });

    it('renders the profile view toolbar items', () => {
      const {target} = renderView({
        profileViewToolbarItems: html`<span class="test-toolbar-item">Item</span>`,
        profileViewToolbarHidden: false,
      });

      const toolbar = target.querySelector('[slot="main"] .profiles-toolbar');
      assert.exists(toolbar);
      assert.isFalse(toolbar.hasAttribute('hidden'));
      assert.strictEqual(toolbar.querySelector('.test-toolbar-item')?.textContent, 'Item');
    });

    it('hides the profile view toolbar', () => {
      const {target} = renderView({profileViewToolbarHidden: true});

      const toolbar = target.querySelector('[slot="main"] .profiles-toolbar');
      assert.exists(toolbar);
      assert.isTrue(toolbar.hasAttribute('hidden'));
    });

    it('shows and detaches the visible view', () => {
      const view = new UI.Widget.VBox();
      const {target} = renderView({visibleView: view});
      const profileViews = target.querySelector('#profile-views');
      assert.exists(profileViews);
      assert.isTrue(profileViews.contains(view.element));

      renderView({visibleView: null}, target);
      assert.isFalse(profileViews.contains(view.element));
    });

    it('marks the sidebar tree with autofocus', () => {
      const {target} = renderView();

      const tree = target.querySelector('devtools-tree');
      assert.exists(tree);
      assert.isTrue(tree.hasAttribute('autofocus'));
    });
  });

  it('preserves HeapProfileView toolbar button state across panel updates', async () => {
    const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
    const profileType = ProfilesPanel.registry.samplingHeapProfileType;
    const profile = new Profiler.HeapProfileView.SamplingHeapProfileHeader(null, profileType, 'Profile 1');
    const samplingProfile: Protocol.HeapProfiler.SamplingHeapProfile = {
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
            functionName: 'allocate',
            scriptId: '1' as Protocol.Runtime.ScriptId,
            url: 'app.js',
            lineNumber: 1,
            columnNumber: 1,
          },
          selfSize: 1024,
          id: 2,
          children: [],
        }],
      },
      samples: [{size: 1024, nodeId: 2, ordinal: 1}],
    };
    sinon.stub(profile, 'protocolProfile').returns(samplingProfile);
    panel.addProfileHeader(profile);
    const view = panel.showProfile(profile) as Profiler.HeapProfileView.HeapProfileView;
    renderElementIntoDOM(panel);
    try {
      await UI.Widget.Widget.allUpdatesComplete;
      assert.exists(view.focusButton);
      assert.exists(view.excludeButton);
      assert.exists(view.resetButton);
      assert.isTrue(view.focusButton.disabled);
      assert.isTrue(view.excludeButton.disabled);
      assert.isTrue(view.resetButton.disabled);

      const dataGrid = view.contentElement.querySelector('devtools-data-grid');
      const row = dataGrid?.templateRoot.querySelector('tr[data-uid]');
      assert.exists(row);
      row.dispatchEvent(new CustomEvent('select'));
      view.focusClicked();
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isFalse(view.focusButton.disabled);
      assert.isFalse(view.excludeButton.disabled);
      assert.isFalse(view.resetButton.disabled);

      profile.updateStatus('Updated');
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isFalse(view.focusButton.disabled);
      assert.isFalse(view.excludeButton.disabled);
      assert.isFalse(view.resetButton.disabled);
    } finally {
      panel.detach();
    }
  });

  it('clears selected size text and updates toolbar without error when switching between sampling profiles',
     async () => {
       const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
       const profileType = ProfilesPanel.registry.samplingHeapProfileType;
       const first = new Profiler.HeapProfileView.SamplingHeapProfileHeader(null, profileType, 'Profile 1');
       const second = new Profiler.HeapProfileView.SamplingHeapProfileHeader(null, profileType, 'Profile 2');
       panel.addProfileHeader(first);
       panel.addProfileHeader(second);
       const firstView = panel.showProfile(first) as Profiler.HeapProfileView.HeapProfileView;
       sinon.stub(firstView, 'setSelectionRange');
       renderElementIntoDOM(panel);
       try {
         await UI.Widget.Widget.allUpdatesComplete;
         firstView.onIdsRangeChanged({data: {minId: 0, maxId: 10, size: 999}, source: firstView.timelineOverview});
         await UI.Widget.Widget.allUpdatesComplete;
         assert.include(firstView.selectedSizeText?.textContent, 'Selected size:');

         const secondView = panel.showProfile(second) as Profiler.HeapProfileView.HeapProfileView;
         await UI.Widget.Widget.allUpdatesComplete;
         assert.exists(secondView.selectedSizeText);
         const secondSelectedSize = secondView.selectedSizeText.textContent?.trim();

         panel.showProfile(first);
         await UI.Widget.Widget.allUpdatesComplete;

         assert.strictEqual(secondSelectedSize, '');
         assert.isTrue(panel.contentElement.querySelector('#profile-views')?.contains(firstView.element));
         assert.include(firstView.selectedSizeText?.textContent, 'Selected size:');
       } finally {
         panel.detach();
       }
     });

  describe('screenshots', () => {
    async function renderPanelAndAssertScreenshot(
        panel: Profiler.ProfilesPanel.ProfilesPanel,
        screenshot: string,
        prepare?: () => Promise<void>| void,
        ): Promise<void> {
      renderElementIntoDOM(panel, {includeCommonStyles: true, width: 900, height: 600});
      // Establish a containing block for `.panel { position: absolute; inset: 0; }`.
      assert.instanceOf(panel.element.parentElement, HTMLElement);
      panel.element.parentElement.style.position = 'relative';
      try {
        panel.doResize();
        await UI.Widget.Widget.allUpdatesComplete;
        await doubleRaf();
        if (prepare) {
          await prepare();
          await UI.Widget.Widget.allUpdatesComplete;
          await doubleRaf();
        }
        await UI.Widget.Widget.allUpdatesComplete;
        await doubleRaf();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        await assertScreenshot(screenshot);
      } finally {
        panel.detach();
      }
    }

    function createPopulatedHeapSnapshot():
        sinon.SinonStubbedInstance<HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy> {
      const snapshot = sinon.createStubInstance(HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy);
      sinon.stub(snapshot, 'totalSize').get(() => 100000);
      snapshot.aggregatesWithFilter.resolves({
        '(string)': {count: 120, distance: 3, self: 40000, maxRet: 40000, name: '(string)', idxs: [0, 1]},
        Array: {count: 45, distance: 4, self: 25000, maxRet: 35000, name: 'Array', idxs: [2]},
        Object: {count: 80, distance: 5, self: 15000, maxRet: 20000, name: 'Object', idxs: [3]},
      });
      snapshot.getNativeContextSizes.resolves({nativeContexts: [], sharedSize: 0, noAttributionSize: 0});
      snapshot.getStatistics.resolves({
        total: 100000,
        v8heap: {total: 100000, code: 15000, jsArrays: 25000, strings: 40000, system: 20000},
        native: {total: 0, typedArrays: 0},
      });
      return snapshot;
    }

    function createPopulatedTrackingHeapSnapshot():
        sinon.SinonStubbedInstance<HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy> {
      const snapshot = createPopulatedHeapSnapshot();
      snapshot.getSamples.resolves(new HeapSnapshotModel.HeapSnapshotModel.Samples(
          [0, 3000, 6000, 9000, 12000, 15000, 18000, 21000, 24000, 27000, 30000],
          [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110],
          [0, 4096, 12288, 8192, 24576, 16384, 32768, 20480, 28672, 12288, 6144],
          ));
      snapshot.allocationStack.resolves([
        {functionName: 'allocateBuffer', scriptName: 'app.js', scriptId: 1, line: 42, column: 8},
        {functionName: 'renderList', scriptName: 'app.js', scriptId: 1, line: 18, column: 4},
        {functionName: '', scriptName: 'main.js', scriptId: 0, line: 5, column: 1},
      ]);
      snapshot.allocationTracesTops.resolves([
        new HeapSnapshotModel.HeapSnapshotModel.SerializedAllocationNode(1, 'allocateBuffer', 'app.js', 1, 42, 8, 120,
                                                                         49152, 80, 32768, true),
        new HeapSnapshotModel.HeapSnapshotModel.SerializedAllocationNode(2, 'createItem', 'app.js', 1, 24, 4, 60, 24576,
                                                                         40, 16384, false),
        new HeapSnapshotModel.HeapSnapshotModel.SerializedAllocationNode(3, 'parsePayload', 'parser.js', 2, 11, 2, 30,
                                                                         12288, 15, 6144, false),
      ]);
      snapshot.areNodesIgnoredInRetainersView.resolves(false);

      const emptyProvider = sinon.createStubInstance(HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProviderProxy);
      emptyProvider.isEmpty.resolves(true);
      emptyProvider.sortAndRewind.resolves();
      emptyProvider.serializeItemsRange.resolves(new HeapSnapshotModel.HeapSnapshotModel.ItemsRange(0, 0, 0, []));

      const retainersProvider = sinon.createStubInstance(HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProviderProxy);
      retainersProvider.isEmpty.resolves(false);
      retainersProvider.sortAndRewind.resolves();
      const storeNode = new HeapSnapshotModel.HeapSnapshotModel.Node(101, 'AppStore', 2, 10, 40000, 1024, 'object');
      const detachedNode =
          new HeapSnapshotModel.HeapSnapshotModel.Node(202, 'Detached HTMLDivElement', 3, 20, 20000, 512, 'object');
      detachedNode.detachedDOMTreeNode = true;
      retainersProvider.serializeItemsRange.resolves(new HeapSnapshotModel.HeapSnapshotModel.ItemsRange(0, 2, 2, [
        new HeapSnapshotModel.HeapSnapshotModel.Edge('cache', storeNode, 'property', 1),
        new HeapSnapshotModel.HeapSnapshotModel.Edge('node', detachedNode, 'property', 2),
      ]));

      snapshot.createRetainingEdgesProvider.returns(emptyProvider);
      snapshot.createRetainingEdgesProvider.withArgs(1).returns(retainersProvider);
      return snapshot;
    }

    it('renders the profiles panel with sidebar and launcher view', async () => {
      const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
      const profile = createHeapSnapshotProfile('Snapshot 1');
      panel.addProfileHeader(profile);
      panel.showLauncherView();
      await renderPanelAndAssertScreenshot(panel, 'profiler/profiles_panel_launcher.png');
    });

    it('renders a heap snapshot summary view with constructors grid and retainers split', async () => {
      const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
      const profile = createHeapSnapshotProfile('Snapshot 1');
      profile.fulfillLoad(createPopulatedHeapSnapshot());
      panel.addProfileHeader(profile);
      panel.showProfile(profile);
      await renderPanelAndAssertScreenshot(panel, 'profiler/profiles_panel_heap_snapshot.png');
    });

    it('renders a heap snapshot statistics view with pie chart', async () => {
      const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
      const profile = createHeapSnapshotProfile('Snapshot 1');
      profile.fulfillLoad(createPopulatedHeapSnapshot());
      panel.addProfileHeader(profile);
      const view = panel.showProfile(profile) as Profiler.HeapSnapshotView.HeapSnapshotView;
      await renderPanelAndAssertScreenshot(panel, 'profiler/profiles_panel_heap_statistics.png', () => {
        const statsIdx =
            view.perspectives.findIndex(p => p.type === Profiler.HeapSnapshotView.PerspectiveType.STATISTICS);
        view.changePerspective(statsIdx);
      });
    });

    it('renders a sampling heap profile flame chart inside the panel', async () => {
      const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
      const profileType = ProfilesPanel.registry.samplingHeapProfileType;
      const profile = new Profiler.HeapProfileView.SamplingHeapProfileHeader(null, profileType, 'Profile 1');
      const samplingProfile: Protocol.HeapProfiler.SamplingHeapProfile = {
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
          children: [
            {
              callFrame: {
                functionName: 'render',
                scriptId: '1' as Protocol.Runtime.ScriptId,
                url: 'app.js',
                lineNumber: 12,
                columnNumber: 4,
              },
              selfSize: 24576,
              id: 2,
              children: [{
                callFrame: {
                  functionName: 'allocate',
                  scriptId: '1' as Protocol.Runtime.ScriptId,
                  url: 'app.js',
                  lineNumber: 42,
                  columnNumber: 8,
                },
                selfSize: 75424,
                id: 3,
                children: [],
              }],
            },
          ],
        },
        samples: [{size: 24576, nodeId: 2, ordinal: 1}, {size: 75424, nodeId: 3, ordinal: 2}],
      };
      sinon.stub(profile, 'protocolProfile').returns(samplingProfile);
      panel.addProfileHeader(profile);
      const view = panel.showProfile(profile) as Profiler.HeapProfileView.HeapProfileView;
      await renderPanelAndAssertScreenshot(panel, 'profiler/profiles_panel_sampling_flame_chart.png', () => {
        view.viewType.set(Profiler.HeapProfileView.ViewTypes.FLAME);
        view.changeView();
      });
    });

    it('renders a tracking heap snapshot with timeline overview and allocation stack tab', async () => {
      const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
      const profileType = ProfilesPanel.registry.trackingHeapSnapshotProfileType;
      profileType.recordAllocationStacksSetting().set(true);
      const profile = new Profiler.HeapSnapshotView.HeapProfileHeader(null, profileType, 'Snapshot 1');
      profile.setFromFile();
      const snapshot = createPopulatedTrackingHeapSnapshot();
      profile.fulfillLoad(snapshot);
      panel.addProfileHeader(profile);
      const view = panel.showProfile(profile) as Profiler.HeapSnapshotView.HeapSnapshotView;
      await renderPanelAndAssertScreenshot(
          panel, 'profiler/profiles_panel_heap_timeline_allocation_stack.png', async () => {
            const selectedNode = sinon.createStubInstance(Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode);
            selectedNode.retainersDataSource.returns({snapshot, snapshotNodeIndex: 1, snapshotNodeId: 42});
            view.setSelectedNodeForDetailsView(selectedNode);
            await UI.Widget.Widget.allUpdatesComplete;
            await doubleRaf();

            const tabbedPane = panel.contentElement.querySelector<UI.TabbedPane.TabbedPaneElement>(
                'devtools-tabbed-pane#heap-snapshot-details-resizer');
            assert.isNotNull(tabbedPane);
            tabbedPane.selectedTab = 'allocation-stack';

            const overviewElement = panel.contentElement.querySelector('#heap-recording-view');
            assert.instanceOf(overviewElement, UI.Widget.WidgetElement);
            const overview = overviewElement.getWidget();
            assert.instanceOf(overview, Profiler.HeapTimelineOverview.HeapTimelineOverview);
            overview.update();
          });
    });

    it('renders a tracking heap snapshot allocation perspective with retainers tab', async () => {
      const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
      const profileType = ProfilesPanel.registry.trackingHeapSnapshotProfileType;
      profileType.recordAllocationStacksSetting().set(true);
      const profile = new Profiler.HeapSnapshotView.HeapProfileHeader(null, profileType, 'Snapshot 1');
      const snapshot = createPopulatedTrackingHeapSnapshot();
      profile.fulfillLoad(snapshot);
      panel.addProfileHeader(profile);
      const view = panel.showProfile(profile) as Profiler.HeapSnapshotView.HeapSnapshotView;
      await renderPanelAndAssertScreenshot(panel, 'profiler/profiles_panel_heap_allocation.png', async () => {
        const allocIdx =
            view.perspectives.findIndex(p => p.type === Profiler.HeapSnapshotView.PerspectiveType.ALLOCATION);
        view.changePerspective(allocIdx);
        await UI.Widget.Widget.allUpdatesComplete;
        await doubleRaf();

        const allocSplitEl =
            panel.contentElement.querySelector('devtools-split-view[resizer="heap-snapshot-allocation-resizer"]');
        const allocSplit = allocSplitEl ? UI.Widget.Widget.get(allocSplitEl) : null;
        assert.instanceOf(allocSplit, UI.SplitWidget.SplitWidget);
        allocSplit.setSidebarSize(340);

        const mainSplitEl =
            panel.contentElement.querySelector('devtools-split-view[resizer="heap-snapshot-details-resizer"]');
        const mainSplit = mainSplitEl ? UI.Widget.Widget.get(mainSplitEl) : null;
        assert.instanceOf(mainSplit, UI.SplitWidget.SplitWidget);
        mainSplit.setSidebarSize(140);

        const allocationNode = sinon.createStubInstance(Profiler.HeapSnapshotGridNodes.AllocationGridNode);
        allocationNode.allocationNodeId.returns(1);
        view.onSelectAllocationNode(allocationNode);
        await UI.Widget.Widget.allUpdatesComplete;
        await doubleRaf();

        const selectedNode = sinon.createStubInstance(Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode);
        selectedNode.retainersDataSource.returns({snapshot, snapshotNodeIndex: 1, snapshotNodeId: 42});
        view.setSelectedNodeForDetailsView(selectedNode);
      });
    });

    it('renders a detached elements profile inside the panel', async () => {
      void universe.debuggerWorkspaceBinding;
      void universe.cssWorkspaceBinding;
      const target = universe.createTarget();
      const heapProfilerModel = target.model(SDK.HeapProfilerModel.HeapProfilerModel);
      assert.exists(heapProfilerModel);

      const panel = new ProfilesPanel('heap-profiler', RECORD_ACTION_ID);
      const detachedElements: Protocol.DOM.DetachedElementInfo[] = [
        {
          treeNode: {
            nodeId: 1 as Protocol.DOM.NodeId,
            backendNodeId: 1 as Protocol.DOM.BackendNodeId,
            nodeType: Node.ELEMENT_NODE,
            nodeName: 'DIV',
            localName: 'div',
            nodeValue: '',
            childNodeCount: 1,
            children: [{
              nodeId: 2 as Protocol.DOM.NodeId,
              backendNodeId: 2 as Protocol.DOM.BackendNodeId,
              nodeType: Node.TEXT_NODE,
              nodeName: '#text',
              localName: '',
              nodeValue: 'Detached item',
            }],
          },
          retainedNodeIds: [1, 2] as Protocol.DOM.NodeId[],
        },
        {
          treeNode: {
            nodeId: 3 as Protocol.DOM.NodeId,
            backendNodeId: 3 as Protocol.DOM.BackendNodeId,
            nodeType: Node.ELEMENT_NODE,
            nodeName: 'SECTION',
            localName: 'section',
            nodeValue: '',
            childNodeCount: 2,
            children: [
              {
                nodeId: 4 as Protocol.DOM.NodeId,
                backendNodeId: 4 as Protocol.DOM.BackendNodeId,
                nodeType: Node.ELEMENT_NODE,
                nodeName: 'DIV',
                localName: 'div',
                nodeValue: '',
              },
              {
                nodeId: 5 as Protocol.DOM.NodeId,
                backendNodeId: 5 as Protocol.DOM.BackendNodeId,
                nodeType: Node.ELEMENT_NODE,
                nodeName: 'SPAN',
                localName: 'span',
                nodeValue: '',
                childNodeCount: 1,
                children: [{
                  nodeId: 6 as Protocol.DOM.NodeId,
                  backendNodeId: 6 as Protocol.DOM.BackendNodeId,
                  nodeType: Node.TEXT_NODE,
                  nodeName: '#text',
                  localName: '',
                  nodeValue: 'Nested label',
                }],
              },
            ],
          },
          retainedNodeIds: [3, 4, 5, 6] as Protocol.DOM.NodeId[],
        },
      ];
      const profile = new Profiler.HeapDetachedElementsView.DetachedElementsProfileHeader(
          heapProfilerModel, ProfilesPanel.registry.detachedElementProfileType, detachedElements);
      panel.addProfileHeader(profile);
      panel.showProfile(profile);
      await renderPanelAndAssertScreenshot(panel, 'profiler/profiles_panel_detached_elements.png');
    });
  });
});
