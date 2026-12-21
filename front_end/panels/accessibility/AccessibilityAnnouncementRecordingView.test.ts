// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {createContentProviderUISourceCode} from '../../testing/UISourceCodeHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Accessibility from './accessibility.js';

const {urlString} = Platform.DevToolsPath;

describe('AccessibilityAnnouncementRecordingView', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();
  const {
    BINDING_NAME,
    validateAndSanitizeAnnouncement,
    checkForBlockedPayload,
    injectedScript,
    teardownScript,
    INJECTED_SCRIPT_SOURCE,
    TEARDOWN_SCRIPT_SOURCE,
    AnnouncementApi,
    RecordTypeFilter,
    buildCsvContent,
    parseFirstCallSite,
  } = Accessibility.AccessibilityAnnouncementRecordingView;

  let target: SDK.Target.Target;
  let view: Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView|undefined;

  beforeEach(() => {
    void env.universe.debuggerWorkspaceBinding;
    const connection = new MockCDPConnection();
    connection.setSuccessHandler('Page.addScriptToEvaluateOnNewDocument',
                                 () => ({
                                   identifier: 'mock-script-id-123' as Protocol.Page.ScriptIdentifier,
                                 }));
    connection.setSuccessHandler('Page.removeScriptToEvaluateOnNewDocument', () => ({}));
    connection.setSuccessHandler('Runtime.addBinding', () => ({}));
    connection.setSuccessHandler('Runtime.removeBinding', () => ({}));
    connection.setSuccessHandler('Runtime.evaluate', () => ({
                                                       result: {type: 'undefined'} as Protocol.Runtime.RemoteObject,
                                                     }));
    connection.setSuccessHandler('Runtime.releaseObjectGroup', () => ({}));
    target = createTarget({connection});
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
  });

  afterEach(async () => {
    if (view) {
      if (view.isRecordingForTest()) {
        await view.stopRecording();
      }
      if (view.isShowing()) {
        view.detach();
      }
    }
    view = undefined;
    SDK.TargetManager.TargetManager.instance().setScopeTarget(null);
  });

  function setupMockBinding(recorded: Array<Record<string, unknown>>): {
    waitForAnnouncement: (predicate?: (item: Record<string, unknown>) => boolean) => Promise<Record<string, unknown>>,
    clear: () => void,
  } {
    const unconsumed: Array<Record<string, unknown>> = [];
    const waiters: Array<{
      predicate: (item: Record<string, unknown>) => boolean,
      resolve: (item: Record<string, unknown>) => void,
    }> = [];
    window.__announcementsRecorderBinding = (payload: string) => {
      try {
        const parsed = JSON.parse(payload);
        recorded.push(parsed);

        const waiterIndex = waiters.findIndex(w => w.predicate(parsed));
        if (waiterIndex !== -1) {
          const {resolve} = waiters.splice(waiterIndex, 1)[0];
          resolve(parsed);
        } else {
          unconsumed.push(parsed);
        }
      } catch {
      }
    };

    return {
      waitForAnnouncement: (predicate = () => true) => {
        const unconsumedIndex = unconsumed.findIndex(predicate);
        if (unconsumedIndex !== -1) {
          const [item] = unconsumed.splice(unconsumedIndex, 1);
          return Promise.resolve(item);
        }
        return new Promise<Record<string, unknown>>(resolve => {
          waiters.push({predicate, resolve});
        });
      },
      clear: () => {
        recorded.length = 0;
        unconsumed.length = 0;
      },
    };
  }

  describe('validateAndSanitizeAnnouncement', () => {
    it('validates and sanitizes a valid aria-live payload', () => {
      const payload = JSON.stringify({
        api: 'aria-live',
        message: 'Status updated',
        politeness: 'polite',
        element: '<div aria-live="polite">Status updated</div>',
        elementId: 'rec-1',
        time: 1234567890,
      });

      const result = validateAndSanitizeAnnouncement(payload);
      assert.isNotNull(result);
      assert.deepEqual(result, {
        api: AnnouncementApi.ARIA_LIVE,
        message: 'Status updated',
        politeness: 'polite',
        element: '<div aria-live="polite">Status updated</div>',
        elementId: 'rec-1',
        time: 1234567890,
      });
    });

    it('validates and preserves stack trace for JS triggered payload', () => {
      const payload = JSON.stringify({
        api: 'js-triggered',
        message: 'Form submitted',
        politeness: 'assertive',
        element: '<form></form>',
        elementId: 'rec-2',
        stack: 'Error\n    at submit (https://example.com/app.js:10:5)',
        time: 1234567890,
      });

      const result = validateAndSanitizeAnnouncement(payload);
      assert.isNotNull(result);
      assert.deepEqual(result, {
        api: AnnouncementApi.JS_TRIGGERED,
        message: 'Form submitted',
        politeness: 'assertive',
        element: '<form></form>',
        elementId: 'rec-2',
        stack: 'Error\n    at submit (https://example.com/app.js:10:5)',
        time: 1234567890,
      });
    });

    it('returns null for non-string payloads', () => {
      assert.isNull(validateAndSanitizeAnnouncement(null));
      assert.isNull(validateAndSanitizeAnnouncement(undefined));
      assert.isNull(validateAndSanitizeAnnouncement(12345));
      assert.isNull(validateAndSanitizeAnnouncement({}));
    });

    it('returns null for invalid JSON', () => {
      assert.isNull(validateAndSanitizeAnnouncement('{ invalid json '));
      assert.isNull(validateAndSanitizeAnnouncement('not json at all'));
    });

    it('returns null for non-object parsed JSON', () => {
      assert.isNull(validateAndSanitizeAnnouncement(JSON.stringify(['array', 'payload'])));
      assert.isNull(validateAndSanitizeAnnouncement(JSON.stringify(12345)));
      assert.isNull(validateAndSanitizeAnnouncement(JSON.stringify(true)));
    });

    it('returns null for unknown API types', () => {
      const payload = JSON.stringify({
        api: 'unknown-api',
        message: 'hello',
        politeness: 'polite',
        element: '<div></div>',
        time: 12345,
      });
      assert.isNull(validateAndSanitizeAnnouncement(payload));
    });

    it('returns null when required fields are missing or have wrong types', () => {
      // Missing message
      assert.isNull(validateAndSanitizeAnnouncement(JSON.stringify({
        api: 'aria-live',
        politeness: 'polite',
        element: '<div></div>',
        time: 12345,
      })));

      // Non-string politeness
      assert.isNull(validateAndSanitizeAnnouncement(JSON.stringify({
        api: 'aria-live',
        message: 'msg',
        politeness: 123,
        element: '<div></div>',
        time: 12345,
      })));

      // Non-string element
      assert.isNull(validateAndSanitizeAnnouncement(JSON.stringify({
        api: 'aria-live',
        message: 'msg',
        politeness: 'polite',
        element: 456,
        time: 12345,
      })));

      // Non-finite time
      assert.isNull(validateAndSanitizeAnnouncement(JSON.stringify({
        api: 'aria-live',
        message: 'msg',
        politeness: 'polite',
        element: '<div></div>',
        time: 'yesterday',
      })));

      // Non-string elementId
      assert.isNull(validateAndSanitizeAnnouncement(JSON.stringify({
        api: 'aria-live',
        message: 'msg',
        politeness: 'polite',
        element: '<div></div>',
        time: 12345,
        elementId: 999,
      })));

      // Non-string stack
      assert.isNull(validateAndSanitizeAnnouncement(JSON.stringify({
        api: 'js-triggered',
        message: 'msg',
        politeness: 'polite',
        element: '<div></div>',
        time: 12345,
        stack: {},
      })));
    });

    it('rejects finite times outside the valid Date range', () => {
      const withTime = (time: number) => JSON.stringify({
        api: 'aria-live',
        message: 'msg',
        politeness: 'polite',
        element: '<div></div>',
        time,
      });
      assert.isNull(validateAndSanitizeAnnouncement(withTime(1e20)));
      assert.isNull(validateAndSanitizeAnnouncement(withTime(8.64e15 + 1)));
      assert.isNull(validateAndSanitizeAnnouncement(withTime(-8.64e15 - 1)));
      assert.strictEqual(validateAndSanitizeAnnouncement(withTime(8.64e15))?.time, 8.64e15);
      assert.strictEqual(validateAndSanitizeAnnouncement(withTime(-8.64e15))?.time, -8.64e15);
    });
  });

  describe('checkForBlockedPayload', () => {
    it('detects blocked payload and extracts reason string', () => {
      const payload = JSON.stringify({
        api: 'blocked',
        reason: 'Prototype is frozen or sealed',
      });
      assert.strictEqual(checkForBlockedPayload(payload), 'Prototype is frozen or sealed');
    });

    it('returns empty string if reason is not provided or not a string', () => {
      const payload = JSON.stringify({
        api: 'blocked',
      });
      assert.strictEqual(checkForBlockedPayload(payload), '');
    });

    it('returns null for non-blocked payloads and non-string inputs', () => {
      assert.isNull(checkForBlockedPayload(JSON.stringify({api: 'aria-live', message: 'Hello'})));
      assert.isNull(checkForBlockedPayload(null));
      assert.isNull(checkForBlockedPayload(undefined));
      assert.isNull(checkForBlockedPayload('{invalid json'));
    });
  });

  describe('Target Lifecycle and CDP Binding Manager', () => {
    it('enables target with binding and script on new document with runImmediately: true', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);

      assert.isFalse(view.isRecordingForTest());

      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const addBindingSpy = sinon.spy(runtimeModel, 'addBinding');

      const pageAgent = target.pageAgent();
      const runtimeAgent = target.runtimeAgent();
      const addScriptSpy = sinon.spy(pageAgent, 'invoke_addScriptToEvaluateOnNewDocument');
      const evaluateSpy = sinon.spy(runtimeAgent, 'invoke_evaluate');

      await view.startRecording();

      assert.isTrue(view.isRecordingForTest());
      assert.isTrue(addBindingSpy.calledOnceWith({name: BINDING_NAME}));
      sinon.assert.calledOnce(addScriptSpy);
      const addScriptArgs = addScriptSpy.firstCall.args[0];
      assert.isTrue(addScriptArgs.runImmediately);
      assert.strictEqual(addScriptArgs.source, INJECTED_SCRIPT_SOURCE);
      sinon.assert.notCalled(evaluateSpy);
    });

    it('disables target with removeBinding, removeScriptToEvaluateOnNewDocument, and evaluates teardown script',
       async () => {
         view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
         renderElementIntoDOM(view);

         const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
         assert.exists(runtimeModel);
         const removeBindingSpy = sinon.spy(runtimeModel, 'removeBinding');

         const pageAgent = target.pageAgent();
         const runtimeAgent = target.runtimeAgent();
         const removeScriptSpy = sinon.spy(pageAgent, 'invoke_removeScriptToEvaluateOnNewDocument');
         const evaluateSpy = sinon.spy(runtimeAgent, 'invoke_evaluate');

         await view.startRecording();
         await view.stopRecording();

         assert.isFalse(view.isRecordingForTest());
         assert.isTrue(removeBindingSpy.calledOnceWith({name: BINDING_NAME}));
         assert.isTrue(
             removeScriptSpy.calledOnceWith({identifier: 'mock-script-id-123' as Protocol.Page.ScriptIdentifier}));
         sinon.assert.calledOnce(evaluateSpy);
         assert.strictEqual(evaluateSpy.firstCall.args[0].expression, TEARDOWN_SCRIPT_SOURCE);
       });

    it('cleans up script if target is disabled while addScriptToEvaluateOnNewDocument is in flight', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);

      const pageAgent = target.pageAgent();
      const removeScriptSpy = sinon.spy(pageAgent, 'invoke_removeScriptToEvaluateOnNewDocument');

      const startPromise = view.startRecording();
      await view.stopRecording();
      await startPromise;

      assert.isFalse(view.isRecordingForTest());
      sinon.assert.called(removeScriptSpy);
    });

    it('receives binding events, associates target, and clears announcements', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);

      await view.startRecording();

      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);

      const announcementPayload = {
        api: 'aria-live',
        message: 'Notification arrived',
        politeness: 'polite',
        element: '<div aria-live="polite">Notification arrived</div>',
        time: Date.now(),
      };

      runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.BindingCalled, {
        name: BINDING_NAME,
        payload: JSON.stringify(announcementPayload),
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
      });

      const announcements = view.announcementsForTest();
      assert.lengthOf(announcements, 1);
      assert.strictEqual(announcements[0].message, 'Notification arrived');
      assert.strictEqual(announcements[0].politeness, 'polite');
      assert.strictEqual(announcements[0].target, target);

      view.clearAnnouncements();
      assert.lengthOf(view.announcementsForTest(), 0);
    });

    it('deduplicates rapid duplicate announcements received within 50ms', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);

      await view.startRecording();

      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);

      const now = Date.now();
      const announcementPayload = {
        api: 'aria-live',
        message: 'Duplicate text',
        politeness: 'polite',
        element: '<div aria-live="polite">Duplicate text</div>',
        time: now,
      };

      runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.BindingCalled, {
        name: BINDING_NAME,
        payload: JSON.stringify(announcementPayload),
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
      });

      runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.BindingCalled, {
        name: BINDING_NAME,
        payload: JSON.stringify({...announcementPayload, time: now + 10}),
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
      });

      const announcements = view.announcementsForTest();
      assert.lengthOf(announcements, 1);
    });

    it('preserves rapid announcements with differing politeness received within 50ms', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);

      await view.startRecording();

      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);

      const now = Date.now();
      const announcementPayload = {
        api: 'aria-live',
        message: 'Politeness changed',
        politeness: 'polite',
        element: '<div>Politeness changed</div>',
        time: now,
      };

      // 1. First announcement with politeness: polite
      runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.BindingCalled, {
        name: BINDING_NAME,
        payload: JSON.stringify(announcementPayload),
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
      });

      // 2. Second announcement within 10ms with politeness: assertive (must NOT be deduplicated)
      runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.BindingCalled, {
        name: BINDING_NAME,
        payload: JSON.stringify({...announcementPayload, politeness: 'assertive', time: now + 10}),
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
      });

      // 3. Third announcement within 20ms with politeness: assertive (must be deduplicated)
      runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.BindingCalled, {
        name: BINDING_NAME,
        payload: JSON.stringify({...announcementPayload, politeness: 'assertive', time: now + 20}),
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
      });

      const announcements = view.announcementsForTest();
      assert.lengthOf(announcements, 2);
      assert.strictEqual(announcements[0].politeness, 'polite');
      assert.strictEqual(announcements[1].politeness, 'assertive');
    });

    it('handles blocked payload by recording per-target blocked reason while keeping recording active', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);

      await view.startRecording();

      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);

      const blockedPayload = {
        api: 'blocked',
        reason: 'Prototype mutation blocked by security policy',
      };

      runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.BindingCalled, {
        name: BINDING_NAME,
        payload: JSON.stringify(blockedPayload),
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
      });

      // Recording should remain active globally
      assert.isTrue(view.isRecordingForTest());
      assert.strictEqual(view.blockedReasonForTargetForTest(target), 'Prototype mutation blocked by security policy');
      assert.strictEqual(view.blockedTargetsForTest().get(target), 'Prototype mutation blocked by security policy');

      // Live regions still record
      const livePayload = {
        api: 'aria-live',
        message: 'Live region still works',
        politeness: 'polite',
        element: '<div>Live region still works</div>',
        time: Date.now(),
      };
      runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.BindingCalled, {
        name: BINDING_NAME,
        payload: JSON.stringify(livePayload),
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
      });

      assert.lengthOf(view.announcementsForTest(), 1);
      assert.strictEqual(view.announcementsForTest()[0].message, 'Live region still works');
    });

    it('continues recording across view detach and re-attach (background recording)', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);

      await view.startRecording();
      assert.isTrue(view.isRecordingForTest());

      // Detach view (simulating tab hide when user selects Sources or Styles)
      view.detach();
      assert.isFalse(view.isShowing());

      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);

      const backgroundPayload = {
        api: 'aria-live',
        message: 'Captured while hidden',
        politeness: 'polite',
        element: '<div>Captured while hidden</div>',
        time: Date.now(),
      };

      runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.BindingCalled, {
        name: BINDING_NAME,
        payload: JSON.stringify(backgroundPayload),
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
      });

      // Verify announcement is captured in background
      assert.lengthOf(view.announcementsForTest(), 1);
      assert.strictEqual(view.announcementsForTest()[0].message, 'Captured while hidden');

      // Re-attach view (simulating wasShown)
      renderElementIntoDOM(view);
      assert.isTrue(view.isShowing());
      assert.isTrue(view.isRecordingForTest());
    });

    it('ignores binding calls when recording is not active', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);

      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);

      runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.BindingCalled, {
        name: BINDING_NAME,
        payload: JSON.stringify({
          api: 'aria-live',
          message: 'Ignored',
          politeness: 'polite',
          element: '<div></div>',
          time: Date.now(),
        }),
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
      });

      assert.lengthOf(view.announcementsForTest(), 0);
    });
  });

  describe('Toolbar Controls and State Integration', () => {
    function emitBindingPayload(payload: Record<string, unknown>): void {
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.BindingCalled, {
        name: BINDING_NAME,
        payload: JSON.stringify(payload),
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
      });
    }

    it('initializes with default toolbar state and propagates to view input', async () => {
      const viewStub = createViewFunctionStub(
          Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView);
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView(undefined,
                                                                                                             viewStub);
      renderElementIntoDOM(view);

      const input = await viewStub.nextInput;
      assert.isFalse(input.isRecording);
      assert.strictEqual(input.recordTypeFilter, RecordTypeFilter.BOTH);
      assert.strictEqual(input.textFilter, '');
      assert.isEmpty(input.blockedTargets);
      assert.isEmpty(input.announcements);
    });

    it('toggles recording on and off via onToggleRecording', async () => {
      const viewStub = createViewFunctionStub(
          Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView);
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView(undefined,
                                                                                                             viewStub);
      renderElementIntoDOM(view);

      let input = await viewStub.nextInput;
      assert.isFalse(input.isRecording);

      input.onToggleRecording();
      input = await viewStub.nextInput;
      assert.isTrue(input.isRecording);
      assert.isTrue(view.isRecordingForTest());

      input.onToggleRecording();
      input = await viewStub.nextInput;
      assert.isFalse(input.isRecording);
      assert.isFalse(view.isRecordingForTest());
    });

    it('clears announcements list on onClear', async () => {
      const viewStub = createViewFunctionStub(
          Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView);
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView(undefined,
                                                                                                             viewStub);
      renderElementIntoDOM(view);

      let input = await viewStub.nextInput;
      await view.startRecording();
      input = await viewStub.nextInput;

      emitBindingPayload({
        api: 'aria-live',
        message: 'First update',
        politeness: 'polite',
        element: '<div>First update</div>',
        time: 1000,
      });
      input = await viewStub.nextInput;
      assert.lengthOf(input.announcements, 1);

      input.onClear();
      input = await viewStub.nextInput;
      assert.isEmpty(input.announcements);
      assert.isEmpty(view.announcementsForTest());
    });

    it('filters announcements by record type (Record both, Aria-Live Only, Announcements Only)', async () => {
      const viewStub = createViewFunctionStub(
          Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView);
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView(undefined,
                                                                                                             viewStub);
      renderElementIntoDOM(view);

      let input = await viewStub.nextInput;
      await view.startRecording();
      input = await viewStub.nextInput;

      emitBindingPayload({
        api: 'aria-live',
        message: 'Live status',
        politeness: 'polite',
        element: '<div>Live status</div>',
        time: 1000,
      });
      await viewStub.nextInput;

      emitBindingPayload({
        api: 'js-triggered',
        message: 'JS notice',
        politeness: 'assertive',
        element: '<form></form>',
        time: 2000,
      });
      input = await viewStub.nextInput;
      assert.lengthOf(input.announcements, 2);

      // Filter: Aria-Live Only
      input.onRecordTypeFilterChange(RecordTypeFilter.ARIA_LIVE);
      input = await viewStub.nextInput;
      assert.strictEqual(input.recordTypeFilter, RecordTypeFilter.ARIA_LIVE);
      assert.lengthOf(input.announcements, 1);
      assert.strictEqual(input.announcements[0].api, AnnouncementApi.ARIA_LIVE);
      assert.strictEqual(input.announcements[0].message, 'Live status');

      // Filter: JS-triggered Only
      input.onRecordTypeFilterChange(RecordTypeFilter.JS_TRIGGERED);
      input = await viewStub.nextInput;
      assert.strictEqual(input.recordTypeFilter, RecordTypeFilter.JS_TRIGGERED);
      assert.lengthOf(input.announcements, 1);
      assert.strictEqual(input.announcements[0].api, AnnouncementApi.JS_TRIGGERED);
      assert.strictEqual(input.announcements[0].message, 'JS notice');

      // Filter: Record both
      input.onRecordTypeFilterChange(RecordTypeFilter.BOTH);
      input = await viewStub.nextInput;
      assert.strictEqual(input.recordTypeFilter, RecordTypeFilter.BOTH);
      assert.lengthOf(input.announcements, 2);
    });

    it('strictly isolates regex text filter to message and ignores element HTML', async () => {
      const viewStub = createViewFunctionStub(
          Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView);
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView(undefined,
                                                                                                             viewStub);
      renderElementIntoDOM(view);

      let input = await viewStub.nextInput;
      await view.startRecording();
      input = await viewStub.nextInput;

      emitBindingPayload({
        api: 'aria-live',
        message: 'Order placed successfully',
        politeness: 'polite',
        element: '<section class="checkout-summary"><div id="order-msg">Order placed successfully</div></section>',
        time: 1000,
      });
      await viewStub.nextInput;

      emitBindingPayload({
        api: 'js-triggered',
        message: 'Payment received',
        politeness: 'assertive',
        element: '<div id="payment-widget" class="order-panel">Payment received</div>',
        time: 2000,
      });
      input = await viewStub.nextInput;
      assert.lengthOf(input.announcements, 2);

      // Filtering for "checkout-summary" (present only in element HTML, NOT in message) must yield 0 results
      input.onTextFilterChange('checkout-summary');
      input = await viewStub.nextInput;
      assert.strictEqual(input.textFilter, 'checkout-summary');
      assert.lengthOf(input.announcements, 0, 'Filter must not match against element HTML');

      // Filtering for "order-panel" (present only in element HTML of second announcement) must yield 0 results
      input.onTextFilterChange('order-panel');
      input = await viewStub.nextInput;
      assert.lengthOf(input.announcements, 0, 'Filter must not match against element HTML');

      // Filtering for "Order" (present in message of first announcement) must match only the first
      input.onTextFilterChange('Order');
      input = await viewStub.nextInput;
      assert.lengthOf(input.announcements, 1);
      assert.strictEqual(input.announcements[0].message, 'Order placed successfully');

      // Regex matching case-insensitively with pattern
      input.onTextFilterChange('payment.*received');
      input = await viewStub.nextInput;
      assert.lengthOf(input.announcements, 1);
      assert.strictEqual(input.announcements[0].message, 'Payment received');
    });

    it('safely handles invalid regex syntax without throwing and produces zero matches', async () => {
      const viewStub = createViewFunctionStub(
          Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView);
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView(undefined,
                                                                                                             viewStub);
      renderElementIntoDOM(view);

      let input = await viewStub.nextInput;
      await view.startRecording();
      input = await viewStub.nextInput;

      emitBindingPayload({
        api: 'aria-live',
        message: 'Hello world',
        politeness: 'polite',
        element: '<div>Hello world</div>',
        time: 1000,
      });
      input = await viewStub.nextInput;
      assert.lengthOf(input.announcements, 1);

      // Pass malformed regex syntax (unclosed group)
      assert.doesNotThrow(() => {
        input.onTextFilterChange('(?unclosed');
      });
      input = await viewStub.nextInput;
      assert.strictEqual(input.textFilter, '(?unclosed');
      assert.lengthOf(input.announcements, 0, 'Invalid regex must not throw and should match 0 items');

      // Resetting text filter restores matches
      input.onTextFilterChange('');
      input = await viewStub.nextInput;
      assert.lengthOf(input.announcements, 1);
    });

    it('shows blocked banner articulating target name and failure reason and updates on target removal', async () => {
      const viewStub = createViewFunctionStub(
          Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView);
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView(undefined,
                                                                                                             viewStub);
      renderElementIntoDOM(view);

      let input = await viewStub.nextInput;
      assert.isEmpty(input.blockedTargets);

      await view.startRecording();
      input = await viewStub.nextInput;

      emitBindingPayload({
        api: 'blocked',
        reason: 'Prototype property ariaNotify is non-configurable',
      });
      input = await viewStub.nextInput;
      assert.lengthOf(input.blockedTargets, 1);
      const expectedName = target.name() || target.inspectedURL() || target.id();
      assert.strictEqual(input.blockedTargets[0].targetName, expectedName);
      assert.strictEqual(input.blockedTargets[0].reason, 'Prototype property ariaNotify is non-configurable');

      // Target removed clears blocked targets
      await view.targetRemoved(target);
      input = await viewStub.nextInput;
      assert.isEmpty(input.blockedTargets);
    });

    it('resyncs accumulated announcements after view detachment when wasShown is called', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);
      await view.updateComplete;

      await view.startRecording();
      await view.updateComplete;

      // Detach view
      view.detach();
      assert.isFalse(view.isShowing());

      // Emit announcements in the background while view is detached
      emitBindingPayload({
        api: 'aria-live',
        message: 'Background message 1',
        politeness: 'polite',
        element: '<div>Msg 1</div>',
        time: 1000,
      });
      emitBindingPayload({
        api: 'js-triggered',
        message: 'Background message 2',
        politeness: 'assertive',
        element: '<button>Msg 2</button>',
        time: 2000,
      });

      assert.lengthOf(view.announcementsForTest(), 2);

      // Re-attach view (calls wasShown)
      renderElementIntoDOM(view);
      assert.isTrue(view.isShowing());
      await view.updateComplete;

      assert.lengthOf(view.filteredAnnouncements, 2);
    });

    it('announces match counts via UI.ARIAUtils.LiveAnnouncer.alert when filters change', async () => {
      const alertSpy = sinon.spy(UI.ARIAUtils.LiveAnnouncer, 'alert');
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);
      await view.updateComplete;

      await view.startRecording();
      await view.updateComplete;

      // Add two announcements
      emitBindingPayload({
        api: 'aria-live',
        message: 'Alpha alert',
        politeness: 'polite',
        element: '<div>Alpha alert</div>',
        time: 1000,
      });
      emitBindingPayload({
        api: 'js-triggered',
        message: 'Beta notice',
        politeness: 'assertive',
        element: '<span>Beta notice</span>',
        time: 2000,
      });

      alertSpy.resetHistory();

      // Filter by text with 1 match: "1 event matches"
      view.setTextFilter('Alpha');
      assert.isTrue(alertSpy.calledOnceWith('1 event matches'));

      alertSpy.resetHistory();

      // Filter with 0 matches: "No events match"
      view.setTextFilter('Gamma');
      assert.isTrue(alertSpy.calledOnceWith('No events match'));

      alertSpy.resetHistory();

      // Clear text filter -> 2 matches: "2 events match"
      view.setTextFilter('');
      assert.isTrue(alertSpy.calledOnceWith('2 events match'));

      alertSpy.resetHistory();

      // Filter by record type: ARIA_LIVE (1 match) -> "1 event matches"
      view.setRecordTypeFilter(RecordTypeFilter.ARIA_LIVE);
      assert.isTrue(alertSpy.calledOnceWith('1 event matches'));
    });

    it('memoizes filteredAnnouncements and reuses the cached reference', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);
      await view.updateComplete;

      await view.startRecording();
      await view.updateComplete;

      emitBindingPayload({
        api: 'aria-live',
        message: 'Item 1',
        politeness: 'polite',
        element: '<div>Item 1</div>',
        time: 1000,
      });

      const firstRef = view.filteredAnnouncements;
      const secondRef = view.filteredAnnouncements;
      assert.strictEqual(firstRef, secondRef);

      // Trigger render tick without changing filters
      view.requestUpdate();
      await view.updateComplete;

      const thirdRef = view.filteredAnnouncements;
      assert.strictEqual(firstRef, thirdRef);

      // Change filter -> reference should update
      view.setTextFilter('Non-matching');
      const fourthRef = view.filteredAnnouncements;
      assert.notStrictEqual(firstRef, fourthRef);
      assert.lengthOf(fourthRef, 0);
    });

    describe('CSV Export', () => {
      it('exports CSV with Time, API, Politeness, and Message columns without Element or stack', async () => {
        view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
        renderElementIntoDOM(view);
        await view.updateComplete;

        await view.startRecording();
        await view.updateComplete;

        const timestamp = 1700000000000;
        emitBindingPayload({
          api: 'aria-live',
          message: 'Hello, CSV world!',
          politeness: 'polite',
          element: '<div aria-live="polite">Hello, CSV world!</div>',
          time: timestamp,
        });

        emitBindingPayload({
          api: 'js-triggered',
          message: 'JS alert message',
          politeness: 'assertive',
          element: '<button>Click</button>',
          stack: 'Error\n    at submit (https://example.com/app.js:10:5)',
          time: timestamp + 5000,
        });

        const csvContent = view.exportCsvForTest();
        const lines = csvContent.split('\r\n');
        assert.lengthOf(lines, 3);
        assert.strictEqual(lines[0], 'Time,API,Politeness,Message');
        const expectedTimeString1 = new Date(timestamp).toISOString();
        assert.strictEqual(lines[1], `${expectedTimeString1},aria-live,polite,"Hello, CSV world!"`);
        const expectedTimeString2 = new Date(timestamp + 5000).toISOString();
        assert.strictEqual(lines[2], `${expectedTimeString2},js-triggered,assertive,JS alert message`);
        assert.notInclude(csvContent, '<div aria-live="polite">');
        assert.notInclude(csvContent, '<button>Click</button>');
        assert.notInclude(csvContent, 'submit (https://example.com/app.js:10:5)');
      });

      it('escapes special characters and formula prefixes in CSV cells', () => {
        const csvContent = buildCsvContent([
          {
            api: AnnouncementApi.ARIA_LIVE,
            message: 'Text with "quotes", commas, and\nnewlines',
            politeness: 'polite',
            element: '',
            time: 0,
          },
          {
            api: AnnouncementApi.ARIA_LIVE,
            message: '=SUM(1,2)',
            politeness: 'polite',
            element: '',
            time: 0,
          },
        ]);
        const expectedTime = new Date(0).toISOString();
        assert.strictEqual(csvContent, [
          'Time,API,Politeness,Message',
          `${expectedTime},aria-live,polite,"Text with ""quotes"", commas, and\nnewlines"`,
          `${expectedTime},aria-live,polite,"'=SUM(1,2)"`,
        ].join('\r\n'));
      });

      it('exports empty CSV with only header when no announcements are recorded', () => {
        view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
        const csvContent = view.exportCsvForTest();
        assert.strictEqual(csvContent, 'Time,API,Politeness,Message');
        assert.strictEqual(buildCsvContent([]), 'Time,API,Politeness,Message');
      });

      it('ignores payloads with an out-of-range time so the export does not throw', async () => {
        view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
        renderElementIntoDOM(view);
        await view.updateComplete;
        await view.startRecording();

        emitBindingPayload({
          api: 'aria-live',
          message: 'msg',
          politeness: 'polite',
          element: '<div></div>',
          time: 1e20,
        });

        assert.strictEqual(view.exportCsvForTest(), 'Time,API,Politeness,Message');
      });

      it('disables the Export to CSV button when there are no announcements and enables when announcements exist',
         async () => {
           const viewStub = createViewFunctionStub(
               Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView);
           view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView(
               undefined, viewStub);
           renderElementIntoDOM(view);

           let input = await viewStub.nextInput;
           assert.isFalse(input.canExport);

           await view.startRecording();
           input = await viewStub.nextInput;
           assert.isFalse(input.canExport);

           emitBindingPayload({
             api: 'aria-live',
             message: 'First update',
             politeness: 'polite',
             element: '<div>First update</div>',
             time: 1000,
           });
           input = await viewStub.nextInput;
           assert.isTrue(input.canExport);

           input.onClear();
           input = await viewStub.nextInput;
           assert.isFalse(input.canExport);
         });

      it('exports only announcements matching active UI filters and updates canExport accordingly', async () => {
        const viewStub = createViewFunctionStub(
            Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView);
        view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView(
            undefined, viewStub);
        renderElementIntoDOM(view);

        await view.startRecording();
        await viewStub.nextInput;

        const timestamp = 1700000000000;
        emitBindingPayload({
          api: 'aria-live',
          message: 'Alpha live message',
          politeness: 'polite',
          element: '<div>Alpha live message</div>',
          time: timestamp,
        });
        await viewStub.nextInput;

        emitBindingPayload({
          api: 'js-triggered',
          message: 'Beta JS notice',
          politeness: 'assertive',
          element: '<button>Beta</button>',
          time: timestamp + 1000,
        });
        let input = await viewStub.nextInput;
        assert.isTrue(input.canExport);
        assert.lengthOf(view.exportCsvForTest().split('\r\n'), 3);

        // Filter by text matching only the second item
        input.onTextFilterChange('Beta');
        input = await viewStub.nextInput;
        assert.isTrue(input.canExport);
        const filteredLines = view.exportCsvForTest().split('\r\n');
        assert.lengthOf(filteredLines, 2);
        assert.include(filteredLines[1], 'Beta JS notice');

        // Filter by record type (ARIA_LIVE) while text filter is 'Beta' -> 0 matches
        input.onRecordTypeFilterChange(RecordTypeFilter.ARIA_LIVE);
        input = await viewStub.nextInput;
        assert.isFalse(input.canExport);
        assert.strictEqual(view.exportCsvForTest(), 'Time,API,Politeness,Message');
      });

      it('triggers download with UTF-8 BOM, timestamped filename, and revokes object URL on export', async () => {
        const viewStub = createViewFunctionStub(
            Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView);
        view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView(
            undefined, viewStub);
        renderElementIntoDOM(view);

        await view.startRecording();
        await viewStub.nextInput;

        emitBindingPayload({
          api: 'aria-live',
          message: 'Download test',
          politeness: 'polite',
          element: '<div>Download test</div>',
          time: 1000,
        });
        const input = await viewStub.nextInput;

        let createdBlob: Blob|null = null;
        const createObjectURLStub = sinon.stub(URL, 'createObjectURL').callsFake((obj: Blob|MediaSource) => {
          if (obj instanceof Blob) {
            createdBlob = obj;
          }
          return 'blob:mock-url';
        });
        const revokeObjectURLSpy = sinon.spy(URL, 'revokeObjectURL');
        const clickSpy = sinon.spy(HTMLAnchorElement.prototype, 'click');
        const setAttributeSpy = sinon.spy(HTMLAnchorElement.prototype, 'setAttribute');

        input.onExportCsv();

        sinon.assert.calledOnce(createObjectURLStub);
        assert.isNotNull(createdBlob);
        const blob = createdBlob as unknown as Blob;
        assert.strictEqual(blob.type, 'text/csv;charset=utf-8');
        const blobText = new TextDecoder('utf-8', {ignoreBOM: true}).decode(await blob.arrayBuffer());
        assert.isTrue(blobText.startsWith('\ufeffTime,API,Politeness,Message\r\n'));
        sinon.assert.calledOnce(clickSpy);
        sinon.assert.calledOnceWithExactly(revokeObjectURLSpy, 'blob:mock-url');

        const downloadCall = setAttributeSpy.getCalls().find(call => call.args[0] === 'download');
        assert.exists(downloadCall);
        assert.match(downloadCall!.args[1] as string, /^aria-live-announcements-\d{8}T\d{6}\.csv$/);
      });
    });
  });

  describe('DEFAULT_VIEW screenshots', () => {
    let targetEl: HTMLElement;

    beforeEach(() => {
      targetEl = document.createElement('div');
      renderElementIntoDOM(targetEl, {includeCommonStyles: true});
      targetEl.style.display = 'flex';
      targetEl.style.width = '640px';
      targetEl.style.height = '300px';
    });

    it('renders empty state', async () => {
      Accessibility.AccessibilityAnnouncementRecordingView.DEFAULT_VIEW(
          {
            isRecording: false,
            onToggleRecording: () => {},
            onClear: () => {},
            onExportCsv: () => {},
            canExport: false,
            recordTypeFilter: RecordTypeFilter.BOTH,
            onRecordTypeFilterChange: () => {},
            textFilter: '',
            onTextFilterChange: () => {},
            blockedTargets: [],
            announcements: [],
            selectedAnnouncement: null,
            onSelectAnnouncement: () => {},
            onRevealInElements: () => {},
            onRevealInA11yTree: () => {},
          },
          undefined,
          targetEl,
      );
      const widgetEl =
          targetEl.querySelector('devtools-widget') as UI.Widget.WidgetElement<
              Accessibility.AccessibilityAnnouncementRecordingListView.AccessibilityAnnouncementRecordingListView>;
      await widgetEl?.getWidget()?.updateComplete;
      await assertScreenshot('accessibility/accessibility_announcement_recording_view_empty.png');
    });

    it('renders recording state with announcements', async () => {
      const mockAnnouncement1: Accessibility.AccessibilityAnnouncementRecordingView.A11yAnnouncement = {
        api: AnnouncementApi.ARIA_LIVE,
        message: 'Live status updated',
        politeness: 'polite',
        element: '<div aria-live="polite">Live status updated</div>',
        time: 1700000000000,
      };
      const mockAnnouncement2: Accessibility.AccessibilityAnnouncementRecordingView.A11yAnnouncement = {
        api: AnnouncementApi.JS_TRIGGERED,
        message: 'Notification sent',
        politeness: 'assertive',
        element: '<button>Save</button>',
        time: 1700000005000,
      };

      Accessibility.AccessibilityAnnouncementRecordingView.DEFAULT_VIEW(
          {
            isRecording: true,
            onToggleRecording: () => {},
            onClear: () => {},
            onExportCsv: () => {},
            canExport: true,
            recordTypeFilter: RecordTypeFilter.BOTH,
            onRecordTypeFilterChange: () => {},
            textFilter: '',
            onTextFilterChange: () => {},
            blockedTargets: [],
            announcements: [mockAnnouncement1, mockAnnouncement2],
            selectedAnnouncement: null,
            onSelectAnnouncement: () => {},
            onRevealInElements: () => {},
            onRevealInA11yTree: () => {},
          },
          undefined,
          targetEl,
      );
      const widgetEl =
          targetEl.querySelector('devtools-widget') as UI.Widget.WidgetElement<
              Accessibility.AccessibilityAnnouncementRecordingListView.AccessibilityAnnouncementRecordingListView>;
      await widgetEl?.getWidget()?.updateComplete;
      await assertScreenshot('accessibility/accessibility_announcement_recording_view_recording.png');
    });

    it('renders blocked targets warning banner', async () => {
      const mockAnnouncement: Accessibility.AccessibilityAnnouncementRecordingView.A11yAnnouncement = {
        api: AnnouncementApi.ARIA_LIVE,
        message: 'Live status updated',
        politeness: 'polite',
        element: '<div aria-live="polite">Live status updated</div>',
        time: 1700000000000,
      };

      Accessibility.AccessibilityAnnouncementRecordingView.DEFAULT_VIEW(
          {
            isRecording: true,
            onToggleRecording: () => {},
            onClear: () => {},
            onExportCsv: () => {},
            canExport: true,
            recordTypeFilter: RecordTypeFilter.BOTH,
            onRecordTypeFilterChange: () => {},
            textFilter: '',
            onTextFilterChange: () => {},
            blockedTargets: [{
              targetName: 'iframe#subframe',
              reason: 'Prototype property ariaNotify is non-configurable',
            }],
            announcements: [mockAnnouncement],
            selectedAnnouncement: null,
            onSelectAnnouncement: () => {},
            onRevealInElements: () => {},
            onRevealInA11yTree: () => {},
          },
          undefined,
          targetEl,
      );
      const widgetEl =
          targetEl.querySelector('devtools-widget') as UI.Widget.WidgetElement<
              Accessibility.AccessibilityAnnouncementRecordingListView.AccessibilityAnnouncementRecordingListView>;
      await widgetEl?.getWidget()?.updateComplete;
      await assertScreenshot('accessibility/accessibility_announcement_recording_view_blocked.png');
    });

    it('maintains non-zero height and renders visible rows in an auto-height container', async () => {
      targetEl.style.height = 'auto';
      targetEl.classList.add('vbox', 'flex-none');

      const mockAnnouncement1: Accessibility.AccessibilityAnnouncementRecordingView.A11yAnnouncement = {
        api: AnnouncementApi.ARIA_LIVE,
        message: 'Live status updated',
        politeness: 'polite',
        element: '<div aria-live="polite">Live status updated</div>',
        time: 1700000000000,
      };
      const mockAnnouncement2: Accessibility.AccessibilityAnnouncementRecordingView.A11yAnnouncement = {
        api: AnnouncementApi.JS_TRIGGERED,
        message: 'Notification sent',
        politeness: 'assertive',
        element: '<button>Save</button>',
        time: 1700000005000,
      };

      Accessibility.AccessibilityAnnouncementRecordingView.DEFAULT_VIEW(
          {
            isRecording: true,
            onToggleRecording: () => {},
            onClear: () => {},
            onExportCsv: () => {},
            canExport: true,
            recordTypeFilter: RecordTypeFilter.BOTH,
            onRecordTypeFilterChange: () => {},
            textFilter: '',
            onTextFilterChange: () => {},
            blockedTargets: [],
            announcements: [mockAnnouncement1, mockAnnouncement2],
            selectedAnnouncement: null,
            onSelectAnnouncement: () => {},
            onRevealInElements: () => {},
            onRevealInA11yTree: () => {},
          },
          undefined,
          targetEl,
      );

      const widgetEl =
          targetEl.querySelector('devtools-widget') as UI.Widget.WidgetElement<
              Accessibility.AccessibilityAnnouncementRecordingListView.AccessibilityAnnouncementRecordingListView>;
      await widgetEl?.getWidget()?.updateComplete;
      await raf();

      const mainPane = targetEl.querySelector<HTMLElement>('.announcements-main-pane');
      assert.exists(mainPane);
      const initialHeight = mainPane.clientHeight;
      assert.isAtLeast(initialHeight, 144);

      const dataGrid = widgetEl.shadowRoot?.querySelector<HTMLElement>('devtools-data-grid');
      assert.exists(dataGrid);
      assert.isAtLeast(dataGrid.clientHeight, 144);

      const visibleRows =
          dataGrid.shadowRoot?.querySelectorAll('table.data tbody tr.data-grid-data-grid-node.revealed');
      assert.exists(visibleRows);
      assert.lengthOf(visibleRows, 2);

      const resizer = targetEl.querySelector<HTMLElement>('.announcements-resizer');
      assert.exists(resizer);

      // Drag grabber down by 80px to expand the main pane
      resizer.dispatchEvent(
          new PointerEvent('pointerdown', {button: 0, buttons: 1, clientY: 100, pointerId: 1, bubbles: true}));
      resizer.dispatchEvent(new PointerEvent('pointermove', {buttons: 1, clientY: 180, pointerId: 1, bubbles: true}));
      resizer.dispatchEvent(new PointerEvent('pointerup', {clientY: 180, pointerId: 1, bubbles: true}));
      assert.strictEqual(mainPane.clientHeight, initialHeight + 80);

      // Drag grabber far upward and verify it clamps at 144px minimum (--sys-size-22)
      resizer.dispatchEvent(
          new PointerEvent('pointerdown', {button: 0, buttons: 1, clientY: 180, pointerId: 1, bubbles: true}));
      resizer.dispatchEvent(new PointerEvent('pointermove', {buttons: 1, clientY: 20, pointerId: 1, bubbles: true}));
      resizer.dispatchEvent(new PointerEvent('pointerup', {clientY: 20, pointerId: 1, bubbles: true}));
      assert.strictEqual(mainPane.clientHeight, 144);

      // Resize via keyboard ArrowDown / ArrowUp
      resizer.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));
      assert.strictEqual(mainPane.clientHeight, 154);
      resizer.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowUp', bubbles: true}));
      assert.strictEqual(mainPane.clientHeight, 144);
    });
  });

  describe('Injected Interception Script Execution', () => {
    afterEach(() => {
      teardownScript();
      delete window.__announcementsRecorderBinding;
      delete window.__announcementsRecorderBinding_loaded;
      delete window.__announcementsRecorderBinding_cleanup;
    });

    it('intercepts Element.prototype.ariaNotify and Document.prototype.ariaNotify', () => {
      const recorded: Array<Record<string, unknown>> = [];
      setupMockBinding(recorded);

      new Function(INJECTED_SCRIPT_SOURCE)();

      const btn = document.createElement('button');
      renderElementIntoDOM(btn);

      // Call Element ariaNotify
      (btn as unknown as {ariaNotify: (msg: string, opt?: {politeness?: string}) => void}).ariaNotify('Button alert', {
        politeness: 'assertive',
      });

      // Call Document ariaNotify
      (document as unknown as {
        ariaNotify: (msg: string, opt?: {politeness?: string}) => void,
      }).ariaNotify('Document notice', {politeness: 'polite'});

      assert.lengthOf(recorded, 2);
      assert.strictEqual(recorded[0].api, 'js-triggered');
      assert.strictEqual(recorded[0].message, 'Button alert');
      assert.strictEqual(recorded[0].politeness, 'assertive');
      assert.exists(recorded[0].stack);

      assert.strictEqual(recorded[1].api, 'js-triggered');
      assert.strictEqual(recorded[1].message, 'Document notice');
      assert.strictEqual(recorded[1].politeness, 'polite');

      btn.remove();
    });

    it('captures aria-live text mutations without polluting DOM attributes', async () => {
      const recorded: Array<Record<string, unknown>> = [];
      const {waitForAnnouncement, clear} = setupMockBinding(recorded);

      new Function(INJECTED_SCRIPT_SOURCE)();

      const container = document.createElement('div');

      const liveRegion = document.createElement('div');
      liveRegion.setAttribute('aria-live', 'polite');
      container.appendChild(liveRegion);

      const nonLiveElement = document.createElement('div');
      nonLiveElement.textContent = 'Static non-live text';
      container.appendChild(nonLiveElement);

      renderElementIntoDOM(container);
      clear();

      // 1. Attribute change on non-live element (CRITICAL FIX check: must NOT record)
      nonLiveElement.className = 'some-new-class';

      // 2. Text mutation on live region (must record)
      liveRegion.textContent = 'Live update!';
      const announcement = await waitForAnnouncement(r => r.message === 'Live update!');

      assert.lengthOf(recorded, 1);
      assert.strictEqual(announcement.message, 'Live update!');
      assert.strictEqual(announcement.politeness, 'polite');

      // 3. Verify NO DOM attribute pollution occurred on liveRegion
      assert.isFalse(liveRegion.hasAttribute('data-devtools-aria-live-record-id'));
      assert.isNull(liveRegion.getAttribute('data-devtools-aria-live-record-id'));

      container.remove();
    });

    it('assigns unique element IDs across cloned elements', async () => {
      const recorded: Array<Record<string, unknown>> = [];
      const {waitForAnnouncement, clear} = setupMockBinding(recorded);

      new Function(INJECTED_SCRIPT_SOURCE)();

      const container = document.createElement('div');
      const liveRegion = document.createElement('div');
      liveRegion.setAttribute('aria-live', 'polite');
      liveRegion.textContent = 'Original text';
      container.appendChild(liveRegion);
      renderElementIntoDOM(container);

      await waitForAnnouncement(r => r.message === 'Original text');
      clear();

      // Mutate original live region
      liveRegion.textContent = 'Original updated';
      const originalRecord = await waitForAnnouncement(r => r.message === 'Original updated');
      const originalId = originalRecord.elementId;

      // Clone original element and add to container
      const cloned = liveRegion.cloneNode(true) as HTMLElement;
      cloned.textContent = 'Clone initial';
      container.appendChild(cloned);
      await waitForAnnouncement(r => r.message === 'Clone initial');

      cloned.textContent = 'Clone updated';
      const cloneRecord = await waitForAnnouncement(r => r.message === 'Clone updated');

      assert.notStrictEqual(cloneRecord.elementId, originalId);
      assert.strictEqual(window.__announcementsRecorderGetElement?.(originalId as string), liveRegion);
      assert.strictEqual(window.__announcementsRecorderGetElement?.(cloneRecord.elementId as string), cloned);

      container.remove();
    });

    it('captures live region mutations inside open Shadow DOM trees', async () => {
      const recorded: Array<Record<string, unknown>> = [];
      const {waitForAnnouncement} = setupMockBinding(recorded);

      new Function(INJECTED_SCRIPT_SOURCE)();

      const host = document.createElement('div');
      const shadowRoot = host.attachShadow({mode: 'open'});
      const shadowLiveRegion = document.createElement('span');
      shadowLiveRegion.setAttribute('role', 'status');
      shadowRoot.appendChild(shadowLiveRegion);

      renderElementIntoDOM(host);

      shadowLiveRegion.textContent = 'Notification in shadow DOM';
      const announcement = await waitForAnnouncement(r => r.message === 'Notification in shadow DOM');

      assert.lengthOf(recorded, 1);
      assert.strictEqual(announcement.message, 'Notification in shadow DOM');
      assert.strictEqual(announcement.politeness, 'polite');
      assert.strictEqual(window.__announcementsRecorderGetElement?.(announcement.elementId as string),
                         shadowLiveRegion);

      host.remove();
    });

    it('isolates ariaNotify failure so MutationObserver still captures live regions', async () => {
      const recorded: Array<Record<string, unknown>> = [];
      const {waitForAnnouncement, clear} = setupMockBinding(recorded);

      const frozenElementProto = Object.freeze({
        ariaNotify: function() {},
      });

      const container = document.createElement('div');
      const liveRegion = document.createElement('div');
      liveRegion.setAttribute('aria-live', 'assertive');
      container.appendChild(liveRegion);
      renderElementIntoDOM(container);

      // Run script where Element prototype throws on mutation
      const runScript =
          new Function('Element', 'Document', 'window', 'Node', 'MutationObserver', INJECTED_SCRIPT_SOURCE);
      runScript(
          {prototype: frozenElementProto},
          {prototype: {}},
          window,
          Node,
          MutationObserver,
      );

      // Verify blocked event was emitted for ariaNotify
      assert.isTrue(recorded.some(r => r.api === 'blocked'));
      clear();

      // Verify that MutationObserver still functions for ARIA-live
      liveRegion.textContent = 'Assertive message despite frozen proto';
      const announcement = await waitForAnnouncement(r => r.api === 'aria-live');

      assert.strictEqual(announcement.message, 'Assertive message despite frozen proto');
      assert.strictEqual(announcement.politeness, 'assertive');

      container.remove();
    });

    it('restores original methods and observer on teardown', () => {
      const originalElementAriaNotify = function() {};
      const originalDocumentAriaNotify = function() {};

      const mockElement = {prototype: {ariaNotify: originalElementAriaNotify}};
      const mockDocument = {prototype: {ariaNotify: originalDocumentAriaNotify}};
      const disconnectSpy = sinon.spy();

      const mockWindow: Window = {
        __announcementsRecorderBinding: () => {},
      } as unknown as Window;

      class MockObserver {
        observe() {
        }
        disconnect = disconnectSpy;
      }

      const runScript =
          new Function('Element', 'Document', 'window', 'Node', 'MutationObserver', INJECTED_SCRIPT_SOURCE);
      runScript(mockElement, mockDocument, mockWindow, {ELEMENT_NODE: 1}, MockObserver);

      assert.notStrictEqual(mockElement.prototype.ariaNotify, originalElementAriaNotify);
      assert.isTrue(Boolean(mockWindow.__announcementsRecorderBinding_loaded));
      assert.isFunction(mockWindow.__announcementsRecorderGetElement);

      // Run teardown
      const runTeardown = new Function('window', TEARDOWN_SCRIPT_SOURCE);
      runTeardown(mockWindow);

      sinon.assert.calledOnce(disconnectSpy);
      assert.strictEqual(mockElement.prototype.ariaNotify, originalElementAriaNotify);
      assert.strictEqual(mockDocument.prototype.ariaNotify, originalDocumentAriaNotify);
      assert.isUndefined(mockWindow.__announcementsRecorderBinding_loaded);
      assert.isUndefined(mockWindow.__announcementsRecorderBinding_cleanup);
      assert.isUndefined(mockWindow.__announcementsRecorderGetElement);
    });

    it('exports INJECTED_SCRIPT_SOURCE and TEARDOWN_SCRIPT_SOURCE as valid IIFE strings', () => {
      assert.isString(INJECTED_SCRIPT_SOURCE);
      assert.isString(TEARDOWN_SCRIPT_SOURCE);
      assert.match(INJECTED_SCRIPT_SOURCE, /^\(function\b[\s\S]*\)\([\s\S]*\);?$/);
      assert.match(TEARDOWN_SCRIPT_SOURCE, /^\(function\b[\s\S]*\)\([\s\S]*\);?$/);
    });

    it('works when calling injectedScript and teardownScript functions directly', () => {
      const recorded: Array<Record<string, unknown>> = [];
      setupMockBinding(recorded);

      injectedScript(AnnouncementApi.ARIA_LIVE, AnnouncementApi.JS_TRIGGERED);

      const btn = document.createElement('button');
      renderElementIntoDOM(btn);
      (btn as unknown as {ariaNotify: (msg: string) => void}).ariaNotify('Direct function call');

      assert.lengthOf(recorded, 1);
      assert.strictEqual(recorded[0].message, 'Direct function call');
      assert.strictEqual(recorded[0].api, AnnouncementApi.JS_TRIGGERED);

      teardownScript();
      btn.remove();
    });

    it('handles deeply nested DOM trees without stack overflow during scanAndObserveShadowRoots', async () => {
      const recorded: Array<Record<string, unknown>> = [];
      const {waitForAnnouncement} = setupMockBinding(recorded);

      new Function(INJECTED_SCRIPT_SOURCE)();

      const depth = 600;
      const root = document.createElement('div');
      let current = root;
      for (let i = 0; i < depth; i++) {
        const next = document.createElement('div');
        current.appendChild(next);
        current = next;
      }

      const liveRegion = document.createElement('div');
      liveRegion.setAttribute('aria-live', 'polite');
      current.appendChild(liveRegion);

      renderElementIntoDOM(root);

      liveRegion.textContent = 'Deep announcement';
      const announcement = await waitForAnnouncement(r => r.message === 'Deep announcement');

      assert.strictEqual(announcement.message, 'Deep announcement');
      assert.strictEqual(announcement.politeness, 'polite');

      root.remove();
    });

    it('captures ephemeral regions, intermediate mutations, and announcements when requestAnimationFrame is paused',
       async () => {
         const recorded: Array<Record<string, unknown>> = [];
         setupMockBinding(recorded);

         // Simulate a background tab where requestAnimationFrame never fires.
         const rafStub = sinon.stub(window, 'requestAnimationFrame').returns(1);

         try {
           new Function(INJECTED_SCRIPT_SOURCE)();

           const container = document.createElement('div');
           renderElementIntoDOM(container);

           const liveRegion = document.createElement('div');
           liveRegion.setAttribute('aria-live', 'polite');
           container.appendChild(liveRegion);
           liveRegion.textContent = 'First message';

           // Yield microtask so MutationObserver processes the first update before the next update or removal.
           await Promise.resolve();

           liveRegion.textContent = 'Ephemeral second message';
           await Promise.resolve();

           // Remove the live region before any animation frame fires.
           liveRegion.remove();

           assert.lengthOf(recorded, 2);
           assert.strictEqual(recorded[0].message, 'First message');
           assert.strictEqual(recorded[1].message, 'Ephemeral second message');
           sinon.assert.notCalled(rafStub);

           container.remove();
         } finally {
           rafStub.restore();
         }
       });
  });

  describe('DOM Element Revealing and Selection', () => {
    const mockAnnouncementWithElement: Accessibility.AccessibilityAnnouncementRecordingView.A11yAnnouncement = {
      api: AnnouncementApi.ARIA_LIVE,
      message: 'Status notification',
      politeness: 'polite',
      element: '<div aria-live="polite">Status notification</div>',
      elementId: 'rec-42',
      time: 123456789,
    };

    it('retrieves element via window.__announcementsRecorderGetElement and reveals DOMNode', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);

      const runtimeAgent = target.runtimeAgent();
      const evaluateStub = sinon.stub(runtimeAgent, 'invoke_evaluate').resolves({
        result: {
          type: 'object',
          subtype: 'node',
          objectId: 'mock-object-id' as Protocol.Runtime.RemoteObjectId,
        },
      } as unknown as Protocol.Runtime.EvaluateResponse);

      const domModel = target.model(SDK.DOMModel.DOMModel);
      assert.exists(domModel);
      const fakeDomNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      const pushStub = sinon.stub(domModel, 'pushObjectAsNodeToFrontend').resolves(fakeDomNode);
      const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();

      await view.revealElementForTest(mockAnnouncementWithElement, 'elements');

      sinon.assert.calledOnce(evaluateStub);
      const evaluateArgs = evaluateStub.firstCall.args[0];
      assert.include(evaluateArgs.expression, 'window.__announcementsRecorderGetElement?.("rec-42")');
      assert.strictEqual(evaluateArgs.objectGroup, 'reveal-node');

      sinon.assert.calledOnce(pushStub);
      sinon.assert.calledOnceWithExactly(revealStub, fakeDomNode, false);
    });

    it('releases objectGroup reveal-node in finally block on successful reveal', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);

      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const releaseSpy = sinon.spy(runtimeModel, 'releaseObjectGroup');

      const runtimeAgent = target.runtimeAgent();
      sinon.stub(runtimeAgent, 'invoke_evaluate').resolves({
        result: {
          type: 'object',
          subtype: 'node',
          objectId: 'mock-object-id' as Protocol.Runtime.RemoteObjectId,
        },
      } as unknown as Protocol.Runtime.EvaluateResponse);

      const domModel = target.model(SDK.DOMModel.DOMModel);
      assert.exists(domModel);
      sinon.stub(domModel, 'pushObjectAsNodeToFrontend').resolves(sinon.createStubInstance(SDK.DOMModel.DOMNode));
      sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();

      await view.revealElementForTest(mockAnnouncementWithElement, 'elements');

      sinon.assert.calledOnceWithExactly(releaseSpy, 'reveal-node');
    });

    it('releases objectGroup reveal-node in finally block even when evaluation or reveal fails', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);

      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const releaseSpy = sinon.spy(runtimeModel, 'releaseObjectGroup');

      const runtimeAgent = target.runtimeAgent();
      sinon.stub(runtimeAgent, 'invoke_evaluate').resolves({
        result: {
          type: 'object',
          subtype: 'node',
          objectId: 'mock-object-id' as Protocol.Runtime.RemoteObjectId,
        },
      } as unknown as Protocol.Runtime.EvaluateResponse);

      const domModel = target.model(SDK.DOMModel.DOMModel);
      assert.exists(domModel);
      sinon.stub(domModel, 'pushObjectAsNodeToFrontend').rejects(new Error('CDP failure'));

      try {
        await view.revealElementForTest(mockAnnouncementWithElement, 'elements');
      } catch {
      }

      sinon.assert.calledOnceWithExactly(releaseSpy, 'reveal-node');
    });

    it('toggles accessibility tree action when targetPanel is accessibility vs elements', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);

      UI.ActionRegistration.maybeRemoveActionExtension('elements.toggle-a11y-tree');
      let toggled = false;
      UI.ActionRegistration.registerActionExtension({
        actionId: 'elements.toggle-a11y-tree',
        category: UI.ActionRegistration.ActionCategory.ELEMENTS,
        title: () => 'Toggle a11y tree' as Platform.UIString.LocalizedString,
        toggleable: true,
        loadActionDelegate: async () => ({
          handleAction: () => {
            toggled = !toggled;
            toggleAction.setToggled(toggled);
            return true;
          },
        }),
      });
      const toggleAction = UI.ActionRegistry.ActionRegistry.instance().getAction('elements.toggle-a11y-tree');

      const runtimeAgent = target.runtimeAgent();
      sinon.stub(runtimeAgent, 'invoke_evaluate').resolves({
        result: {
          type: 'object',
          subtype: 'node',
          objectId: 'mock-object-id' as Protocol.Runtime.RemoteObjectId,
        },
      } as unknown as Protocol.Runtime.EvaluateResponse);

      const domModel = target.model(SDK.DOMModel.DOMModel);
      assert.exists(domModel);
      sinon.stub(domModel, 'pushObjectAsNodeToFrontend').resolves(sinon.createStubInstance(SDK.DOMModel.DOMNode));
      sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();

      // 1. Reveal in accessibility tree when tree is not toggled -> should execute toggle action
      assert.isFalse(toggleAction.toggled());
      await view.revealElementForTest(mockAnnouncementWithElement, 'accessibility');
      assert.isTrue(toggleAction.toggled());

      // 2. Reveal in elements panel when tree is toggled -> should execute toggle action to switch back
      await view.revealElementForTest(mockAnnouncementWithElement, 'elements');
      assert.isFalse(toggleAction.toggled());

      UI.ActionRegistration.maybeRemoveActionExtension('elements.toggle-a11y-tree');
    });

    it('gracefully exits without evaluating when elementId is missing or falsy', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);

      const runtimeAgent = target.runtimeAgent();
      const evaluateSpy = sinon.spy(runtimeAgent, 'invoke_evaluate');

      const announcementWithoutId: Accessibility.AccessibilityAnnouncementRecordingView.A11yAnnouncement = {
        api: AnnouncementApi.ARIA_LIVE,
        message: 'No element id',
        politeness: 'polite',
        element: '<div>No element id</div>',
        time: 123456789,
      };

      await view.revealElementForTest(announcementWithoutId, 'elements');

      sinon.assert.notCalled(evaluateSpy);
    });

    it('gracefully handles query returning null when element was removed from page', async () => {
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
      renderElementIntoDOM(view);

      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const releaseSpy = sinon.spy(runtimeModel, 'releaseObjectGroup');

      const runtimeAgent = target.runtimeAgent();
      sinon.stub(runtimeAgent, 'invoke_evaluate').resolves({
        result: {
          type: 'object',
          subtype: 'null',
          value: null,
        },
      } as unknown as Protocol.Runtime.EvaluateResponse);

      const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();

      await view.revealElementForTest(mockAnnouncementWithElement, 'elements');

      sinon.assert.notCalled(revealStub);
      sinon.assert.calledOnceWithExactly(releaseSpy, 'reveal-node');
    });

    it('exposes row selection to parent view and wires callbacks through ViewInput', async () => {
      const viewStub = createViewFunctionStub(
          Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView);
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView(undefined,
                                                                                                             viewStub);
      renderElementIntoDOM(view);

      const input = await viewStub.nextInput;
      assert.isNull(input.selectedAnnouncement);
      assert.isFunction(input.onSelectAnnouncement);
      assert.isFunction(input.onRevealInElements);
      assert.isFunction(input.onRevealInA11yTree);

      input.onSelectAnnouncement(mockAnnouncementWithElement);
      const updatedInput = await viewStub.nextInput;
      assert.strictEqual(updatedInput.selectedAnnouncement, mockAnnouncementWithElement);
      assert.strictEqual(view.selectedAnnouncementForTest(), mockAnnouncementWithElement);

      input.onSelectAnnouncement(null);
      const deselectedInput = await viewStub.nextInput;
      assert.isNull(deselectedInput.selectedAnnouncement);
      assert.isNull(view.selectedAnnouncementForTest());
    });
  });

  describe('parseFirstCallSite', () => {
    it('returns null for empty or header-only stack strings', async () => {
      assert.isNull(await parseFirstCallSite(target, ''));
      assert.isNull(await parseFirstCallSite(target, 'Error'));
      assert.isNull(await parseFirstCallSite(target, 'Error: Something went wrong'));
    });

    it('returns null when all frames are internal recorder or ariaNotify frames', async () => {
      const {project: internalProject} = createContentProviderUISourceCode({
        url: urlString`http://localhost/internal.js`,
        mimeType: 'text/javascript',
        projectId: 'internal-project',
      });
      const {project: polyfillProject} = createContentProviderUISourceCode({
        url: urlString`http://localhost/polyfill.js`,
        mimeType: 'text/javascript',
        projectId: 'polyfill-project',
      });

      try {
        const internalStack = [
          'Error',
          `    at ${BINDING_NAME} (http://localhost/internal.js:10:5)`,
          '    at Element.ariaNotify (http://localhost/polyfill.js:20:10)',
          '    at HTMLButtonElement.wrapped (<anonymous>:351:19)',
        ].join('\n');
        assert.isNull(await parseFirstCallSite(target, internalStack));
      } finally {
        Workspace.Workspace.WorkspaceImpl.instance().removeProject(internalProject);
        Workspace.Workspace.WorkspaceImpl.instance().removeProject(polyfillProject);
      }
    });

    it('extracts URL and 0-based line and column numbers from a named V8 call frame', async () => {
      const {uiSourceCode, project} = createContentProviderUISourceCode({
        url: urlString`http://localhost/script.js`,
        mimeType: 'text/javascript',
      });

      try {
        const stack = [
          'Error',
          '    at Element.ariaNotify (<anonymous>:351:19)',
          '    at triggerAlert (http://localhost/script.js:42:15)',
          '    at HTMLButtonElement.onclick (http://localhost/index.html:10:3)',
        ].join('\n');
        const callSite = await parseFirstCallSite(target, stack);
        assert.isNotNull(callSite);
        assert.strictEqual(callSite.uiSourceCode, uiSourceCode);
        assert.strictEqual(callSite.lineNumber, 41);
        assert.strictEqual(callSite.columnNumber, 14);
      } finally {
        Workspace.Workspace.WorkspaceImpl.instance().removeProject(project);
      }
    });

    it('extracts coordinates from an anonymous caller frame without parentheses', async () => {
      const {uiSourceCode, project} = createContentProviderUISourceCode({
        url: urlString`http://localhost/script.js`,
        mimeType: 'text/javascript',
      });

      try {
        const stack = 'Error\n    at http://localhost/script.js:10:5';
        const callSite = await parseFirstCallSite(target, stack);
        assert.isNotNull(callSite);
        assert.strictEqual(callSite.uiSourceCode, uiSourceCode);
        assert.strictEqual(callSite.lineNumber, 9);
        assert.strictEqual(callSite.columnNumber, 4);
      } finally {
        Workspace.Workspace.WorkspaceImpl.instance().removeProject(project);
      }
    });

    it('handles URLs with port numbers, query parameters, and file:// protocol', async () => {
      const {uiSourceCode: appSourceCode, project: appProject} = createContentProviderUISourceCode({
        url: urlString`https://localhost:8080/app.js?v=123`,
        mimeType: 'text/javascript',
        projectId: 'app-project',
      });
      const {uiSourceCode: fileSourceCode, project: fileProject} = createContentProviderUISourceCode({
        url: urlString`file:///Users/dev/project/test.js`,
        mimeType: 'text/javascript',
        projectId: 'file-project',
      });

      try {
        const portAndQueryStack = 'Error\n    at notify (https://localhost:8080/app.js?v=123:100:25)';
        const appCallSite = await parseFirstCallSite(target, portAndQueryStack);
        assert.isNotNull(appCallSite);
        assert.strictEqual(appCallSite.uiSourceCode, appSourceCode);
        assert.strictEqual(appCallSite.lineNumber, 99);
        assert.strictEqual(appCallSite.columnNumber, 24);

        const fileUrlStack = 'Error\n    at runTest (file:///Users/dev/project/test.js:7:2)';
        const fileCallSite = await parseFirstCallSite(target, fileUrlStack);
        assert.isNotNull(fileCallSite);
        assert.strictEqual(fileCallSite.uiSourceCode, fileSourceCode);
        assert.strictEqual(fileCallSite.lineNumber, 6);
        assert.strictEqual(fileCallSite.columnNumber, 1);
      } finally {
        Workspace.Workspace.WorkspaceImpl.instance().removeProject(appProject);
        Workspace.Workspace.WorkspaceImpl.instance().removeProject(fileProject);
      }
    });
  });

  describe('Source Code Navigation', () => {
    it('reveals 0-indexed UILocation in Sources when a JS-triggered announcement with a mapped UISourceCode is selected',
       async () => {
         const {uiSourceCode, project} = createContentProviderUISourceCode({
           url: urlString`http://localhost:8080/script.js`,
           mimeType: 'text/javascript',
         });

         try {
           const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();
           const viewStub = createViewFunctionStub(
               Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView);
           view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView(
               undefined, viewStub);
           renderElementIntoDOM(view);

           const input = await viewStub.nextInput;
           const jsAnnouncement: Accessibility.AccessibilityAnnouncementRecordingView.A11yAnnouncement = {
             api: AnnouncementApi.JS_TRIGGERED,
             message: 'Order confirmed',
             politeness: 'assertive',
             element: '<button id="submit">Submit</button>',
             stack: [
               'Error',
               '    at Element.ariaNotify (<anonymous>:351:19)',
               '    at confirmOrder (http://localhost:8080/script.js:42:15)',
             ].join('\n'),
             time: 1000,
           };

           input.onSelectAnnouncement(jsAnnouncement);
           await viewStub.nextInput;
           await Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance()
               .pendingLiveLocationChangesPromise();

           sinon.assert.calledOnce(revealStub);
           const revealedLocation = revealStub.firstCall.firstArg as Workspace.UISourceCode.UILocation;
           assert.instanceOf(revealedLocation, Workspace.UISourceCode.UILocation);
           assert.strictEqual(revealedLocation.uiSourceCode, uiSourceCode);
           assert.strictEqual(revealedLocation.lineNumber, 41);
           assert.strictEqual(revealedLocation.columnNumber, 14);
         } finally {
           Workspace.Workspace.WorkspaceImpl.instance().removeProject(project);
         }
       });

    it('triggers source navigation when announcement-selected is dispatched via ObjectWrapper on the list view',
       async () => {
         const {uiSourceCode, project} = createContentProviderUISourceCode({
           url: urlString`http://localhost/app.js`,
           mimeType: 'text/javascript',
         });

         try {
           const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();
           view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();
           renderElementIntoDOM(view);
           await view.updateComplete;

           const listWidgetEl = view.contentElement.querySelector('devtools-widget');
           assert.exists(listWidgetEl);
           const listView = UI.Widget.Widget.get(listWidgetEl) as
               Accessibility.AccessibilityAnnouncementRecordingListView.AccessibilityAnnouncementRecordingListView;
           assert.exists(listView);

           const jsAnnouncement: Accessibility.AccessibilityAnnouncementRecordingView.A11yAnnouncement = {
             api: AnnouncementApi.JS_TRIGGERED,
             message: 'Saved changes',
             politeness: 'polite',
             element: 'document',
             stack: 'Error\n    at save (http://localhost/app.js:10:5)',
             time: 2000,
           };

           listView.dispatchEventToListeners(
               Accessibility.AccessibilityAnnouncementRecordingListView.AccessibilityAnnouncementRecordingListView
                   .Events.ANNOUNCEMENT_SELECTED,
               jsAnnouncement);
           await view.updateComplete;
           await Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance()
               .pendingLiveLocationChangesPromise();

           sinon.assert.calledOnce(revealStub);
           const revealedLocation = revealStub.firstCall.firstArg as Workspace.UISourceCode.UILocation;
           assert.strictEqual(revealedLocation.uiSourceCode, uiSourceCode);
           assert.strictEqual(revealedLocation.lineNumber, 9);
           assert.strictEqual(revealedLocation.columnNumber, 4);
         } finally {
           Workspace.Workspace.WorkspaceImpl.instance().removeProject(project);
         }
       });

    it('does not call reveal when the script URL is not loaded in WorkspaceImpl', async () => {
      const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();

      await view.revealSourceForAnnouncementForTest({
        api: AnnouncementApi.JS_TRIGGERED,
        message: 'Unmapped script announcement',
        politeness: 'polite',
        element: 'document',
        stack: 'Error\n    at unknownScript (http://localhost/unmapped.js:12:4)',
        time: 1000,
      });

      sinon.assert.notCalled(revealStub);
    });

    it('does not navigate to Sources when an ARIA_LIVE announcement row is selected', async () => {
      const {project} = createContentProviderUISourceCode({
        url: urlString`http://localhost/script.js`,
        mimeType: 'text/javascript',
      });

      try {
        const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();
        const viewStub = createViewFunctionStub(
            Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView);
        view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView(
            undefined, viewStub);
        renderElementIntoDOM(view);

        const input = await viewStub.nextInput;
        const ariaLiveAnnouncement: Accessibility.AccessibilityAnnouncementRecordingView.A11yAnnouncement = {
          api: AnnouncementApi.ARIA_LIVE,
          message: 'Live region updated',
          politeness: 'polite',
          element: '<div aria-live="polite">Live region updated</div>',
          stack: 'Error\n    at mutateDom (http://localhost/script.js:42:15)',
          time: 1000,
        };

        input.onSelectAnnouncement(ariaLiveAnnouncement);
        const updatedInput = await viewStub.nextInput;

        assert.strictEqual(updatedInput.selectedAnnouncement, ariaLiveAnnouncement);
        sinon.assert.notCalled(revealStub);
      } finally {
        Workspace.Workspace.WorkspaceImpl.instance().removeProject(project);
      }
    });

    it('does not call reveal when a JS_TRIGGERED announcement lacks a stack trace', async () => {
      const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();
      view = new Accessibility.AccessibilityAnnouncementRecordingView.AccessibilityAnnouncementRecordingView();

      await view.revealSourceForAnnouncementForTest({
        api: AnnouncementApi.JS_TRIGGERED,
        message: 'No stack announcement',
        politeness: 'polite',
        element: 'document',
        time: 1000,
      });

      sinon.assert.notCalled(revealStub);
    });
  });
});
