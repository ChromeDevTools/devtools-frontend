// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import {
  assertScreenshot,
  raf,
  renderElementIntoDOM,
  setTestUniverseForWidgets,
} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html, render} from '../../ui/lit/lit.js';

import * as Profiler from './profiler.js';

describe('HeapFlameChartDataProvider', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('prepares popover element', () => {
    const mockProfile = {
      root: {
        functionName: 'root',
        self: 0,
        total: 100,
        children: [
          {
            functionName: 'child1',
            self: 10,
            total: 50,
            children: [],
            callFrame: {
              functionName: 'child1',
              scriptId: '1',
              url: 'test.js',
              lineNumber: 10,
              columnNumber: 0,
            },
          },
        ],
        callFrame: {
          functionName: 'root',
          scriptId: '0',
          url: '',
          lineNumber: 0,
          columnNumber: 0,
        },
      },
    };

    const mockHeapProfilerModel = sinon.createStubInstance(SDK.HeapProfilerModel.HeapProfilerModel);

    const dataProvider = new Profiler.HeapProfileView.HeapFlameChartDataProvider(
        mockProfile as unknown as ConstructorParameters<typeof Profiler.HeapProfileView.HeapFlameChartDataProvider>[0],
        mockHeapProfilerModel as unknown as
            ConstructorParameters<typeof Profiler.HeapProfileView.HeapFlameChartDataProvider>[1]);

    dataProvider.calculateTimelineData();

    const popover = dataProvider.preparePopoverElement(1);

    assert.isNotNull(popover);
    const container = document.createElement('div');
    render(html`${popover}`, container);
    const text = container.deepInnerText();
    assert.include(text, 'Name');
    assert.include(text, 'child1');
    assert.include(text, 'Self size');
    assert.include(text, '10');
    assert.include(text, 'Total size');
    assert.include(text, '50');
    assert.include(text, 'URL');
    assert.include(text, 'test.js');
  });
});

describe('HeapProfileView', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();
  function createMockHeader(): Profiler.HeapProfileView.SamplingHeapProfileHeader {
    return {
      profileType: () => ({
        hasTemporaryView: () => false,
        addEventListener: () => ({} as Common.EventTarget.EventDescriptor),
        removeEventListener: () => {},
      } as unknown as Profiler.HeapProfileView.SamplingHeapProfileTypeBase),
      heapProfilerModel: () => null,
      protocolProfile: () => ({
        head: {
          callFrame: {
            functionName: 'root',
            scriptId: '0' as Protocol.Runtime.ScriptId,
            url: '',
            lineNumber: 0,
            columnNumber: 0,
          },
          children: [],
          selfSize: 0,
          id: 0,
        },
        samples: [],
        startTime: 0,
        endTime: 0,
        nodes: [],
      }),
    } as unknown as Profiler.HeapProfileView.SamplingHeapProfileHeader;
  }

  it('returns correct column headers', () => {
    const mockHeader = createMockHeader();

    const view = new Profiler.HeapProfileView.HeapProfileView(mockHeader);
    assert.strictEqual(view.columnHeader('self'), 'Self size');
    assert.strictEqual(view.columnHeader('total'), 'Total size');
    assert.strictEqual(view.columnHeader('unknown'), '');
  });

  it('updates selected size text on range change', async () => {
    const mockHeader = createMockHeader();

    const view = new Profiler.HeapProfileView.HeapProfileView(mockHeader);
    const setSelectionRangeStub = sinon.stub(view, 'setSelectionRange');

    view.onIdsRangeChanged({data: {minId: 0, maxId: 10, size: 999}} as unknown as
                           Parameters<typeof view.onIdsRangeChanged>[0]);

    sinon.assert.calledWith(setSelectionRangeStub, 0, 10);
    const template = await view.toolbarItems();
    const container = document.createElement('div');
    render(template, container);
    assert.include(container.textContent, 'Selected size:');
    assert.include(container.textContent, '999');
  });

  it('updates profile statistics on stats update', () => {
    const mockHeader = createMockHeader();

    const view = new Profiler.HeapProfileView.HeapProfileView(mockHeader);
    const setSamplesSpy = sinon.spy(view.timelineOverview, 'setSamples');

    const mockProfile = {
      samples: [
        {ordinal: 1, size: 100, nodeId: 1},
      ],
    };

    view.onStatsUpdate({data: mockProfile} as unknown as Parameters<typeof view.onStatsUpdate>[0]);

    sinon.assert.called(setSamplesSpy);
    const samples = setSamplesSpy.firstCall.args[0];
    assert.strictEqual(samples.sizes[0], 100);
  });

  it('changes view correctly', () => {
    const mockHeader = createMockHeader();

    const view = new Profiler.HeapProfileView.HeapProfileView(mockHeader);

    // Initial view should be HEAVY
    assert.strictEqual(view.viewType.get(), Profiler.HeapProfileView.ViewTypes.HEAVY);

    // Change to TREE
    view.viewType.set(Profiler.HeapProfileView.ViewTypes.TREE);
    view.changeView();
    assert.isDefined(view.profileDataGridTree);

    // Change to FLAME
    view.viewType.set(Profiler.HeapProfileView.ViewTypes.FLAME);
    view.changeView();
  });

  it('displays pageFunction and anonymous functions in the tree', async () => {
    const mockHeader = {
      profileType: () => ({
        hasTemporaryView: () => false,
        addEventListener: () => ({} as Common.EventTarget.EventDescriptor),
        removeEventListener: () => {},
      } as unknown as Profiler.HeapProfileView.SamplingHeapProfileTypeBase),
      heapProfilerModel: () => null,
      protocolProfile: () => ({
        head: {
          callFrame: {
            functionName: 'root',
            scriptId: '0' as Protocol.Runtime.ScriptId,
            url: '',
            lineNumber: 0,
            columnNumber: 0,
          },
          selfSize: 0,
          id: 0,
          children: [{
            callFrame: {
              functionName: 'pageFunction',
              scriptId: '1' as Protocol.Runtime.ScriptId,
              url: 'test.js',
              lineNumber: 1,
              columnNumber: 1,
            },
            selfSize: 0,
            id: 1,
            children: [{
              callFrame: {
                functionName: '(anonymous)',
                scriptId: '1' as Protocol.Runtime.ScriptId,
                url: 'test.js',
                lineNumber: 2,
                columnNumber: 1,
              },
              selfSize: 1000000,
              id: 2,
              children: [],
            }],
          }],
        },
        samples: [],
        startTime: 0,
        endTime: 0,
        nodes: [],
      }),
    } as unknown as Profiler.HeapProfileView.SamplingHeapProfileHeader;

    const view = new Profiler.HeapProfileView.HeapProfileView(mockHeader);

    // Test TREE view
    view.viewType.set(Profiler.HeapProfileView.ViewTypes.TREE);
    view.changeView();

    let tree = view.profileDataGridTree;
    assert.exists(tree);

    let children = tree!.children as Profiler.ProfileDataGrid.ProfileEntry[];
    assert.lengthOf(children, 1);
    const pageFunctionNode = children[0];
    assert.strictEqual(pageFunctionNode.functionName, 'pageFunction');
    assert.strictEqual(pageFunctionNode.url, 'test.js');

    pageFunctionNode.populate();
    const pageFunctionChildren = pageFunctionNode.children as Profiler.ProfileDataGrid.ProfileEntry[];
    assert.lengthOf(pageFunctionChildren, 1);
    const anonymousNode = pageFunctionChildren[0];
    assert.strictEqual(anonymousNode.functionName, '(anonymous)');
    assert.strictEqual(anonymousNode.url, 'test.js');

    // Test HEAVY view
    view.viewType.set(Profiler.HeapProfileView.ViewTypes.HEAVY);
    view.changeView();

    tree = view.profileDataGridTree;
    assert.exists(tree);

    children = tree!.children as Profiler.ProfileDataGrid.ProfileEntry[];
    const anonymousNodeHeavy = children.find(node => node.functionName === '(anonymous)');
    assert.isDefined(anonymousNodeHeavy);
    assert.strictEqual(anonymousNodeHeavy!.url, 'test.js');

    anonymousNodeHeavy!.populate();
    const anonymousChildrenHeavy = anonymousNodeHeavy!.children as Profiler.ProfileDataGrid.ProfileEntry[];
    const pageFunctionNodeHeavy = anonymousChildrenHeavy.find(node => node.functionName === 'pageFunction');
    assert.isDefined(pageFunctionNodeHeavy);
  });

  it('renders sampling heap profile data grid view', async () => {
    setTestUniverseForWidgets(env.universe);
    const mockProfileType = sinon.createStubInstance(Profiler.HeapProfileView.SamplingHeapProfileType);
    mockProfileType.hasTemporaryView.returns(false);

    const mockHeader = sinon.createStubInstance(Profiler.HeapProfileView.SamplingHeapProfileHeader);
    mockHeader.profileType.returns(mockProfileType);
    mockHeader.heapProfilerModel.returns(null);
    mockHeader.protocolProfile.returns({
      head: {
        callFrame: {
          functionName: 'root',
          scriptId: '0' as Protocol.Runtime.ScriptId,
          url: '',
          lineNumber: 0,
          columnNumber: 0,
        },
        selfSize: 0,
        id: 0,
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
            id: 1,
            children: [{
              callFrame: {
                functionName: 'alloc',
                scriptId: '1' as Protocol.Runtime.ScriptId,
                url: 'app.js',
                lineNumber: 42,
                columnNumber: 8,
              },
              selfSize: 75424,
              id: 2,
              children: [],
            }],
          },
          {
            callFrame: {
              functionName: 'work',
              scriptId: '2' as Protocol.Runtime.ScriptId,
              url: 'b.js',
              lineNumber: 5,
              columnNumber: 2,
            },
            selfSize: 50000,
            id: 3,
            children: [],
          },
        ],
      },
      samples: [],
    });

    const view = new Profiler.HeapProfileView.HeapProfileView(mockHeader);
    renderElementIntoDOM(view, {includeCommonStyles: true, width: 600, height: 400});
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    (document.activeElement as HTMLElement | null)?.blur();

    await assertScreenshot('profiler/heap_profile_view.png');
  });

  it('inherits selected row text color on script location links when focused', async () => {
    setTestUniverseForWidgets(env.universe);
    const mockProfileType = sinon.createStubInstance(Profiler.HeapProfileView.SamplingHeapProfileType);
    mockProfileType.hasTemporaryView.returns(false);

    const mockHeader = sinon.createStubInstance(Profiler.HeapProfileView.SamplingHeapProfileHeader);
    mockHeader.profileType.returns(mockProfileType);
    mockHeader.heapProfilerModel.returns(null);
    mockHeader.protocolProfile.returns({
      head: {
        callFrame: {
          functionName: 'root',
          scriptId: '0' as Protocol.Runtime.ScriptId,
          url: '',
          lineNumber: 0,
          columnNumber: 0,
        },
        selfSize: 0,
        id: 0,
        children: [{
          callFrame: {
            functionName: 'render',
            scriptId: '1' as Protocol.Runtime.ScriptId,
            url: 'https://example.com/app.js',
            lineNumber: 12,
            columnNumber: 4,
          },
          selfSize: 24576,
          id: 1,
          children: [],
        }],
      },
      samples: [],
    });

    const view = new Profiler.HeapProfileView.HeapProfileView(mockHeader);
    renderElementIntoDOM(view, {includeCommonStyles: true, width: 600, height: 400});
    try {
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const dataGridHost = view.contentElement.querySelector('devtools-data-grid');
      assert.exists(dataGridHost?.shadowRoot);
      const dataGrid = dataGridHost.shadowRoot.querySelector<HTMLElement>('.data-grid');
      assert.exists(dataGrid);
      const row = dataGrid.querySelector<HTMLElement>('tbody tr.data-grid-data-grid-node');
      assert.exists(row);
      const link = row.querySelector<HTMLElement>('button.profile-node-file');
      assert.exists(link);

      const unselectedColor = getComputedStyle(link).color;
      const unselectedRowColor = getComputedStyle(row).color;
      assert.notStrictEqual(unselectedColor, unselectedRowColor);

      row.dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
      dataGrid.focus();
      await raf();

      assert.isTrue(row.classList.contains('selected'));
      assert.isTrue(dataGrid.matches(':focus'));
      assert.notStrictEqual(getComputedStyle(row).color, unselectedRowColor);
      assert.strictEqual(getComputedStyle(link).color, getComputedStyle(row).color);
      assert.notStrictEqual(getComputedStyle(link).color, unselectedColor);
    } finally {
      view.detach();
    }
  });

  describe('with the sampling heap profiler timeline', () => {
    const {HeapProfileView, SamplingHeapProfileHeader, SamplingHeapProfileType} = Profiler.HeapProfileView;
    const {ProfileEvents} = Profiler.ProfileHeader;

    function createProfileType(): Profiler.HeapProfileView.SamplingHeapProfileType {
      Common.Settings.Settings.instance().createSetting('record-sampling-heap-profiler-timeline', false).set(true);
      return new SamplingHeapProfileType();
    }

    function startRecording(profileType: Profiler.HeapProfileView.SamplingHeapProfileType):
        Profiler.HeapProfileView.SamplingHeapProfileHeader {
      const profile = new SamplingHeapProfileHeader(null, profileType);
      profileType.setProfileBeingRecorded(profile);
      profileType.addProfile(profile);
      return profile;
    }

    function createView(profile: Profiler.HeapProfileView.SamplingHeapProfileHeader):
        Profiler.HeapProfileView.HeapProfileView {
      return new HeapProfileView(profile, createViewFunctionStub(HeapProfileView));
    }

    function assertNoTimelineListeners(profileType: Profiler.HeapProfileView.SamplingHeapProfileType): void {
      assert.isFalse(profileType.hasEventListeners(SamplingHeapProfileType.Events.STATS_UPDATE));
      assert.isFalse(profileType.hasEventListeners(ProfileEvents.PROFILE_COMPLETE));
      assert.isFalse(profileType.hasEventListeners(ProfileEvents.REMOVE_PROFILE_HEADER));
    }

    it('does not track heap stats for profiles that are not being recorded', () => {
      const profileType = createProfileType();
      const recordedProfile = new SamplingHeapProfileHeader(null, profileType);
      profileType.addProfile(recordedProfile);
      // Profiles loaded from a file are marked as being recorded while they load.
      const loadedProfile = new SamplingHeapProfileHeader(null, profileType);
      loadedProfile.setFromFile();
      profileType.setProfileBeingRecorded(loadedProfile);
      profileType.addProfile(loadedProfile);

      const views = [createView(recordedProfile), createView(loadedProfile)];

      assertNoTimelineListeners(profileType);
      for (const view of views) {
        assert.isNotTrue(view.timelineOverview.running);
      }
    });

    it('tracks heap stats for the profile being recorded until the recording completes', () => {
      const profileType = createProfileType();
      const profile = startRecording(profileType);
      const view = createView(profile);
      const setSelectionRange = sinon.stub(view, 'setSelectionRange');

      profileType.dispatchEventToListeners(SamplingHeapProfileType.Events.STATS_UPDATE, null);
      assert.lengthOf(view.timestamps, 1);
      assert.isTrue(view.timelineOverview.running);

      profileType.setProfileBeingRecorded(null);
      profileType.dispatchEventToListeners(ProfileEvents.PROFILE_COMPLETE, profile);

      assertNoTimelineListeners(profileType);
      assert.isFalse(view.timelineOverview.running);
      // The completed profile is shown for the range selected in the overview.
      sinon.assert.calledOnce(setSelectionRange);
    });

    it('stops tracking heap stats when the profile is removed during recording', () => {
      const profileType = createProfileType();
      const profile = startRecording(profileType);
      const view = createView(profile);
      assert.isTrue(view.timelineOverview.running);

      profileType.removeProfile(profile);

      assertNoTimelineListeners(profileType);
      assert.isFalse(view.timelineOverview.running);
    });
  });
});
