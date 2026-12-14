// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';

import * as Trace from '../../models/trace/trace.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {allThreadEntriesInTrace} from '../../testing/TraceHelpers.js';
import {TraceLoader} from '../../testing/TraceLoader.js';

import * as Timeline from './timeline.js';

describe('ModificationsManager', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  afterEach(() => {
    Timeline.ModificationsManager.ModificationsManager.reset();
  });
  it('applies modifications when present in a trace file', async function() {
    await TraceLoader.traceEngine(this, 'web-dev-modifications.json.gz', {withModificationsManager: true});
    const modificationsManager = Timeline.ModificationsManager.ModificationsManager.activeManager();
    if (!modificationsManager) {
      throw new Error('Modifications manager does not exist.');
    }
    const entriesFilter = modificationsManager.getEntriesFilter();
    assert.lengthOf(entriesFilter.expandableEntries(), 1);
    assert.lengthOf(entriesFilter.invisibleEntries(), 108);
    assert.deepEqual(modificationsManager.getTimelineBreadcrumbs().initialBreadcrumb, {
      window: {min: 1020034823047, max: 1020036087961, range: 1264914},
      child: {window: {min: 1020034823047, max: 1020035228006.5569, range: 404959.5568847656}, child: null},
    } as Trace.Types.File.Breadcrumb);
    // Make sure the saved Label Annotation is applied
    const labelAnnotation = modificationsManager.getAnnotations()[0];
    const label = (labelAnnotation.type === 'ENTRY_LABEL') ? labelAnnotation.label : '';
    assert.deepEqual(labelAnnotation.type, 'ENTRY_LABEL');
    assert.deepEqual(label, 'Initialize App');
    // Make sure the saved Range Annotation is applied
    const timeRangeAnnotation = modificationsManager.getAnnotations()[1];
    const rangeLabel = (timeRangeAnnotation.type === 'TIME_RANGE') ? timeRangeAnnotation.label : '';
    assert.deepEqual(modificationsManager.getAnnotations()[1].type, 'TIME_RANGE');
    assert.deepEqual(rangeLabel, 'Visibility change 1');
  });

  it('generates a serializable modifications json', async function() {
    await TraceLoader.traceEngine(this, 'web-dev-modifications.json.gz', {withModificationsManager: true});
    const modificationsManager = Timeline.ModificationsManager.ModificationsManager.activeManager();
    if (!modificationsManager) {
      throw new Error('Modifications manager does not exist.');
    }
    const entriesFilter = modificationsManager.getEntriesFilter();
    const modifications = modificationsManager.toJSON();
    assert.lengthOf(entriesFilter.expandableEntries(), 1);
    assert.lengthOf(modifications.entriesModifications.expandableEntries, 1);
    assert.lengthOf(modifications.entriesModifications.hiddenEntries, 108);
    assert.deepEqual(modifications.initialBreadcrumb, {
      window: {min: 1020034823047, max: 1020036087961, range: 1264914},
      child: {window: {min: 1020034823047, max: 1020035228006.5569, range: 404959.5568847656}, child: null},
    } as Trace.Types.File.Breadcrumb);
    assert.deepEqual(modifications.annotations.entryLabels, [
      {entry: 'p-73704-775-2151-457', label: 'Initialize App'},
    ]);
    assert.deepEqual(modifications.annotations.labelledTimeRanges, [
      {
        bounds: {min: 1020034870460.4769, max: 1020034880507.9258, range: 10047.448852539062},
        label: 'Visibility change 1',
      },
    ]);
  });

  it('creates annotations and generates correct json for annotations', async function() {
    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    // Get any entries to create a label and a link with.
    const entry = allThreadEntriesInTrace(parsedTrace)[0];
    const entry2 = allThreadEntriesInTrace(parsedTrace)[1];

    const modificationsManager = Timeline.ModificationsManager.ModificationsManager.activeManager();
    assert.isOk(modificationsManager);

    modificationsManager.createAnnotation(
        {
          type: 'ENTRY_LABEL',
          entry,
          label: 'entry label',
        },
        {loadedFromFile: false, muteAriaNotifications: false});

    modificationsManager.createAnnotation(
        {
          type: 'ENTRIES_LINK',
          state: Trace.Types.File.EntriesLinkState.CONNECTED,
          entryFrom: entry,
          entryTo: entry2,
        },
        {loadedFromFile: false, muteAriaNotifications: false});

    modificationsManager.createAnnotation(
        {
          type: 'TIME_RANGE',
          bounds: {
            min: Trace.Types.Timing.Micro(0),
            max: Trace.Types.Timing.Micro(10),
            range: Trace.Types.Timing.Micro(10),
          },
          label: 'range label',
        },
        {loadedFromFile: false, muteAriaNotifications: false});

    const modifications = modificationsManager.toJSON().annotations;
    assert.deepEqual(modifications, {
      entryLabels: [{
        entry: 'r-39',
        label: 'entry label',
      }],
      labelledTimeRanges: [{
        bounds: {
          min: Trace.Types.Timing.Micro(0),
          max: Trace.Types.Timing.Micro(10),
          range: Trace.Types.Timing.Micro(10),
        },
        label: 'range label',
      }],
      linksBetweenEntries: [{
        entryFrom: 'r-39',
        entryTo: 'r-42',
      }],
    });
  });

  it('does not add the annotation link between entries into the json saved into metadata if `entryTo` does not exist',
     async function() {
       const parsedTrace =
           await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
       // Get any entry to create links with.
       const entry = allThreadEntriesInTrace(parsedTrace)[0];
       const entry2 = allThreadEntriesInTrace(parsedTrace)[1];

       const modificationsManager = Timeline.ModificationsManager.ModificationsManager.activeManager();
       assert.isOk(modificationsManager);

       modificationsManager.createAnnotation(
           {
             type: 'ENTRIES_LINK',
             state: Trace.Types.File.EntriesLinkState.CONNECTED,
             entryFrom: entry,
             entryTo: entry2,
           },
           {loadedFromFile: false, muteAriaNotifications: false});

       modificationsManager.createAnnotation(
           {
             type: 'ENTRIES_LINK',
             state: Trace.Types.File.EntriesLinkState.PENDING_TO_EVENT,
             entryFrom: entry2,
           },
           {loadedFromFile: false, muteAriaNotifications: false});

       // Make sure only the link with both 'to' and 'from' entries in in the generated JSON
       const modifications = modificationsManager.toJSON().annotations;
       assert.deepEqual(modifications, {
         entryLabels: [],
         labelledTimeRanges: [],
         linksBetweenEntries: [{
           entryFrom: 'r-39',
           entryTo: 'r-42',
         }],
       });
     });

  it('correctly identifies if a connection between entries already exists', async function() {
    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    // Get any entry to create links with.
    const entry1 = allThreadEntriesInTrace(parsedTrace)[0];
    const entry2 = allThreadEntriesInTrace(parsedTrace)[1];
    const entry3 = allThreadEntriesInTrace(parsedTrace)[2];

    const modificationsManager = Timeline.ModificationsManager.ModificationsManager.activeManager();
    assert.isOk(modificationsManager);

    // Create a connection between entry 1 and entry 2
    modificationsManager.createAnnotation(
        {
          type: 'ENTRIES_LINK',
          state: Trace.Types.File.EntriesLinkState.CONNECTED,
          entryFrom: entry1,
          entryTo: entry2,
        },
        {loadedFromFile: false, muteAriaNotifications: false});

    // Check if a connection between entries 1 and 3 exists
    const existsBetween1And3 = modificationsManager.linkAnnotationBetweenEntriesExists(entry1, entry3);
    // Make sure the link does not exist
    assert.isFalse(existsBetween1And3);

    // Check if a connection between entries 1 and 2 exists
    const existsBetween1And2 = modificationsManager.linkAnnotationBetweenEntriesExists(entry1, entry2);
    // Make sure the link exists
    assert.isTrue(existsBetween1And2);

    // Check if a connection between entries 2 and 1 exists. It should since the order of entries does not matter.
    const existsBetween2And1 = modificationsManager.linkAnnotationBetweenEntriesExists(entry2, entry1);
    // Make sure the link exists
    assert.isTrue(existsBetween2And1);
  });

  it('deletes time ranges with an empty label from the annotations list', async function() {
    await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    const modificationsManager = Timeline.ModificationsManager.ModificationsManager.activeManager();
    assert.isOk(modificationsManager);

    modificationsManager.createAnnotation(
        {
          type: 'TIME_RANGE',
          bounds: {
            min: Trace.Types.Timing.Micro(0),
            max: Trace.Types.Timing.Micro(10),
            range: Trace.Types.Timing.Micro(10),
          },
          label: 'label',
        },
        {loadedFromFile: false, muteAriaNotifications: false});

    // Create time range with empty label that should be removed
    modificationsManager.createAnnotation(
        {
          type: 'TIME_RANGE',
          bounds: {
            min: Trace.Types.Timing.Micro(3),
            max: Trace.Types.Timing.Micro(10),
            range: Trace.Types.Timing.Micro(7),
          },
          label: '',
        },
        {loadedFromFile: false, muteAriaNotifications: false});

    // Create time range with empty label that should be removed
    modificationsManager.createAnnotation(
        {
          type: 'TIME_RANGE',
          bounds: {
            min: Trace.Types.Timing.Micro(5),
            max: Trace.Types.Timing.Micro(10),
            range: Trace.Types.Timing.Micro(5),
          },
          label: '',
        },
        {loadedFromFile: false, muteAriaNotifications: false});

    modificationsManager.deleteEmptyRangeAnnotations();
    const modifications = modificationsManager.toJSON().annotations;

    // Make sure that the annotations with an empty label were deleted
    assert.deepEqual(modifications.labelledTimeRanges, [{
                       bounds: {
                         min: Trace.Types.Timing.Micro(0),
                         max: Trace.Types.Timing.Micro(10),
                         range: Trace.Types.Timing.Micro(10),
                       },
                       label: 'label',
                     }]);
  });

  it('reuses the existing manager and preserves state without duplicating entries when switching back to a trace',
     async function() {
       Timeline.ModificationsManager.ModificationsManager.reset();
       const traceModel = Trace.TraceModel.Model.createWithAllHandlers();
       const trace0 = await TraceLoader.traceFile(this, 'web-dev-modifications.json.gz');
       const trace1 = await TraceLoader.traceFile(this, 'web-dev-with-commit.json.gz');
       await traceModel.parse(trace0.traceEvents, {metadata: trace0.metadata});
       traceModel.resetProcessor();
       await traceModel.parse(trace1.traceEvents, {metadata: trace1.metadata});

       const parsedTrace0 = traceModel.parsedTrace(0);
       const parsedTrace1 = traceModel.parsedTrace(1);
       const syntheticEventsManager0 = traceModel.syntheticTraceEventsManager(0);
       const syntheticEventsManager1 = traceModel.syntheticTraceEventsManager(1);
       assert.exists(parsedTrace0);
       assert.exists(parsedTrace1);
       assert.exists(syntheticEventsManager0);
       assert.exists(syntheticEventsManager1);

       // Activate trace 0 and create an additional runtime annotation.
       Trace.Helpers.SyntheticEvents.SyntheticEventsManager.activate(syntheticEventsManager0);
       TraceLoader.initTraceBoundsManager(parsedTrace0);
       const manager0 =
           Timeline.ModificationsManager.ModificationsManager.initAndActivateModificationsManager(traceModel, 0);
       assert.exists(manager0);
       manager0.createAnnotation({
         type: 'TIME_RANGE',
         bounds: {
           min: Trace.Types.Timing.Micro(0),
           max: Trace.Types.Timing.Micro(10),
           range: Trace.Types.Timing.Micro(10),
         },
         label: 'Runtime range',
       },
                                 {loadedFromFile: false, muteAriaNotifications: false});
       const expectedBreadcrumb = manager0.getTimelineBreadcrumbs().activeBreadcrumb;
       manager0.toJSON();

       // Switch to trace 1.
       Trace.Helpers.SyntheticEvents.SyntheticEventsManager.activate(syntheticEventsManager1);
       TraceLoader.initTraceBoundsManager(parsedTrace1);
       const manager1 =
           Timeline.ModificationsManager.ModificationsManager.initAndActivateModificationsManager(traceModel, 1);
       assert.exists(manager1);
       assert.notStrictEqual(manager1, manager0);

       // Switch back to trace 0.
       Trace.Helpers.SyntheticEvents.SyntheticEventsManager.activate(syntheticEventsManager0);
       const reactivatedManager0 =
           Timeline.ModificationsManager.ModificationsManager.initAndActivateModificationsManager(traceModel, 0);

       assert.exists(reactivatedManager0);
       assert.strictEqual(reactivatedManager0, manager0);
       assert.strictEqual(Timeline.ModificationsManager.ModificationsManager.activeManager(), manager0);
       assert.lengthOf(reactivatedManager0.getAnnotations(), 3);
       assert.lengthOf(reactivatedManager0.getOverlays(), 3);
       assert.lengthOf(reactivatedManager0.getEntriesFilter().expandableEntries(), 1);
       assert.lengthOf(reactivatedManager0.getEntriesFilter().invisibleEntries(), 108);
       assert.strictEqual(reactivatedManager0.getTimelineBreadcrumbs().activeBreadcrumb, expectedBreadcrumb);
     });

  it('does not reuse a cached manager across different parsed traces at the same index', async function() {
    const traceModel = Trace.TraceModel.Model.createWithAllHandlers();
    const trace0 = await TraceLoader.traceFile(this, 'web-dev-modifications.json.gz');
    const trace1 = await TraceLoader.traceFile(this, 'web-dev-with-commit.json.gz');
    await traceModel.parse(trace0.traceEvents, {metadata: trace0.metadata});
    traceModel.resetProcessor();
    await traceModel.parse(trace1.traceEvents, {metadata: trace1.metadata});

    const parsedTrace0 = traceModel.parsedTrace(0);
    const parsedTrace1 = traceModel.parsedTrace(1);
    const syntheticEventsManager0 = traceModel.syntheticTraceEventsManager(0);
    const syntheticEventsManager1 = traceModel.syntheticTraceEventsManager(1);
    assert.exists(parsedTrace0);
    assert.exists(parsedTrace1);
    assert.exists(syntheticEventsManager0);
    assert.exists(syntheticEventsManager1);

    Trace.Helpers.SyntheticEvents.SyntheticEventsManager.activate(syntheticEventsManager0);
    TraceLoader.initTraceBoundsManager(parsedTrace0);
    const manager0 =
        Timeline.ModificationsManager.ModificationsManager.initAndActivateModificationsManager(traceModel, 0);
    assert.exists(manager0);

    // Deleting trace 0 shifts trace 1 to index 0 without resetting ModificationsManager.
    traceModel.deleteTraceByIndex(0);
    Trace.Helpers.SyntheticEvents.SyntheticEventsManager.activate(syntheticEventsManager1);
    TraceLoader.initTraceBoundsManager(parsedTrace1);
    const manager1 =
        Timeline.ModificationsManager.ModificationsManager.initAndActivateModificationsManager(traceModel, 0);
    assert.exists(manager1);
    assert.notStrictEqual(manager1, manager0);
  });
});
