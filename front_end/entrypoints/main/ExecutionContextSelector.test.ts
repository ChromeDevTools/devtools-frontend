// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {
  FRAME,
  getEffectivePayload,
  getInitializedResourceTreeModel,
  getMainFrame,
} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Main from './main.js';

describe('ExecutionContextSelector', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  setupGlobalTestUniverseHooks();
  it('switches to the default context once available', () => {
    new Main.ExecutionContextSelector.ExecutionContextSelector(
        SDK.TargetManager.TargetManager.instance(), UI.Context.Context.instance());

    const tabTarget = createTarget({type: SDK.Target.Type.TAB});
    const mainFrameTarget = createTarget({type: SDK.Target.Type.FRAME, parentTarget: tabTarget});
    const subframeTarget = createTarget({type: SDK.Target.Type.FRAME, parentTarget: mainFrameTarget});
    const prerenderTarget = createTarget({type: SDK.Target.Type.FRAME, parentTarget: tabTarget, subtype: 'prerender'});
    const serviceWorkerTarget = createTarget({type: SDK.Target.Type.ServiceWorker});
    const workerTarget = createTarget({type: SDK.Target.Type.Worker});

    const contextSetFlavor = sinon.spy(UI.Context.Context.instance(), 'setFlavor');

    const sentExecutionContextCreated = (target: SDK.Target.Target, includeFrameId = true) => {
      const frameId = includeFrameId ? getMainFrame(target).id : undefined;

      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      runtimeModel!.dispatchEventToListeners(
          SDK.RuntimeModel.Events.ExecutionContextCreated,
          {isDefault: true, frameId, target: () => target} as SDK.RuntimeModel.ExecutionContext);
    };

    sentExecutionContextCreated(subframeTarget);
    sinon.assert.called(contextSetFlavor);

    contextSetFlavor.resetHistory();
    sentExecutionContextCreated(subframeTarget);
    sinon.assert.notCalled(contextSetFlavor);

    sentExecutionContextCreated(mainFrameTarget);
    sinon.assert.called(contextSetFlavor);

    contextSetFlavor.resetHistory();
    sentExecutionContextCreated(prerenderTarget);
    sinon.assert.notCalled(contextSetFlavor);

    contextSetFlavor.resetHistory();
    sentExecutionContextCreated(serviceWorkerTarget, /* includeFrameId */ false);
    sinon.assert.notCalled(contextSetFlavor);

    contextSetFlavor.resetHistory();
    sentExecutionContextCreated(workerTarget, /* includeFrameId */ false);
    sinon.assert.notCalled(contextSetFlavor);
  });

  it('does not select a prerender target (e.g. warmup.html) when created before the primary frame target or during navigation',
     async () => {
       UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext, null);
       UI.Context.Context.instance().setFlavor(SDK.Target.Target, null);

       new Main.ExecutionContextSelector.ExecutionContextSelector(SDK.TargetManager.TargetManager.instance(),
                                                                  UI.Context.Context.instance());

       const tabTarget = createTarget({type: SDK.Target.Type.TAB});
       const prerenderTarget =
           createTarget({type: SDK.Target.Type.FRAME, parentTarget: tabTarget, subtype: 'prerender'});
       await new Promise<void>(resolve => queueMicrotask(resolve));

       // Prerender target should not become the default Target flavor even when flavor is initially null.
       assert.isNull(UI.Context.Context.instance().flavor(SDK.Target.Target));

       const prerenderFrameId = getMainFrame(prerenderTarget).id;
       const prerenderRuntimeModel = prerenderTarget.model(SDK.RuntimeModel.RuntimeModel)!;
       const prerenderContext = {
         isDefault: true,
         frameId: prerenderFrameId,
         runtimeModel: prerenderRuntimeModel,
         target: () => prerenderTarget,
       } as SDK.RuntimeModel.ExecutionContext;
       sinon.stub(prerenderRuntimeModel, 'executionContexts').returns([prerenderContext]);
       prerenderRuntimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.ExecutionContextCreated,
                                                      prerenderContext);

       // Prerender execution context should not be selected even when ExecutionContext flavor is null.
       assert.isNull(UI.Context.Context.instance().flavor(SDK.RuntimeModel.ExecutionContext));
       assert.isNull(UI.Context.Context.instance().flavor(SDK.Target.Target));

       // Now the primary main frame target attaches and creates its execution context.
       const mainFrameTarget = createTarget({type: SDK.Target.Type.FRAME, parentTarget: tabTarget});
       await new Promise<void>(resolve => queueMicrotask(resolve));
       assert.strictEqual(UI.Context.Context.instance().flavor(SDK.Target.Target), mainFrameTarget);

       const mainFrameId = getMainFrame(mainFrameTarget).id;
       const mainRuntimeModel = mainFrameTarget.model(SDK.RuntimeModel.RuntimeModel)!;
       const mainContext = {
         isDefault: true,
         frameId: mainFrameId,
         runtimeModel: mainRuntimeModel,
         target: () => mainFrameTarget,
       } as SDK.RuntimeModel.ExecutionContext;
       sinon.stub(mainRuntimeModel, 'executionContexts').returns([mainContext]);
       mainRuntimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.ExecutionContextCreated, mainContext);

       assert.strictEqual(UI.Context.Context.instance().flavor(SDK.RuntimeModel.ExecutionContext), mainContext);
       assert.strictEqual(UI.Context.Context.instance().flavor(SDK.Target.Target), mainFrameTarget);

       // Manually switching to the prerender target (e.g. via OutermostTargetSelector or Preloading view)
       // must select the prerender target and its default execution context.
       UI.Context.Context.instance().setFlavor(SDK.Target.Target, prerenderTarget);
       assert.strictEqual(UI.Context.Context.instance().flavor(SDK.Target.Target), prerenderTarget);
       assert.strictEqual(UI.Context.Context.instance().flavor(SDK.RuntimeModel.ExecutionContext), prerenderContext);

       // Manually switching back to the primary main frame target restores mainFrameTarget and mainContext.
       UI.Context.Context.instance().setFlavor(SDK.Target.Target, mainFrameTarget);
       assert.strictEqual(UI.Context.Context.instance().flavor(SDK.Target.Target), mainFrameTarget);
       assert.strictEqual(UI.Context.Context.instance().flavor(SDK.RuntimeModel.ExecutionContext), mainContext);

       // When the primary frame target is disposed during navigation while prerenderTarget is still alive,
       // ExecutionContextSelector must not fall back to prerenderTarget.
       mainRuntimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.ExecutionContextDestroyed, mainContext);
       mainFrameTarget.dispose('navigation');

       assert.isNull(UI.Context.Context.instance().flavor(SDK.RuntimeModel.ExecutionContext));
       assert.notStrictEqual(UI.Context.Context.instance().flavor(SDK.Target.Target), prerenderTarget);
     });
});

describe('ExecutionContextSelector last selection', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  const env = setupGlobalTestUniverseHooks();

  const MAIN_FRAME_ID = 'main-frame' as Protocol.Page.FrameId;
  const CHILD_FRAME_ID = 'child-frame' as Protocol.Page.FrameId;
  const PAGE_TARGET_ID = 'page-target' as Protocol.Target.TargetID;
  const FRAME_TARGET_ID = 'frame-target' as Protocol.Target.TargetID;
  const WORKER_TARGET_ID = 'worker-target' as Protocol.Target.TargetID;

  function createSelectorHarness() {
    const context = UI.Context.Context.instance();
    const cdpConnection = new MockCDPConnection();
    cdpConnection.setSuccessHandler('Page.getResourceTree', (_params, sessionId) => {
      const isChildFrame = sessionId === FRAME_TARGET_ID;
      const frame = getEffectivePayload(isChildFrame ? CHILD_FRAME_ID : MAIN_FRAME_ID, FRAME, {
        ...(isChildFrame ? {parentId: MAIN_FRAME_ID} : {}),
        url: isChildFrame ? 'http://mock-url.com/iframe.html' : 'http://mock-url.com/page.html',
      });
      return {
        frameTree: {
          frame,
          resources: [],
        },
      };
    });

    const events: string[] = [];
    context.addFlavorChangeListener(SDK.RuntimeModel.ExecutionContext, event => {
      const executionContext = event.data;
      events.push('Execution context selected: ' +
                  (executionContext ?
                       (executionContext.isDefault ? executionContext.target().name() : executionContext.name) :
                       'null'));
    });
    context.addFlavorChangeListener(SDK.Target.Target, event => {
      events.push('Target selected: ' + (event.data ? event.data.name() : 'null'));
    });
    new Main.ExecutionContextSelector.ExecutionContextSelector(env.universe.targetManager, context);

    const dispatchExecutionContextCreated = (
        id: number,
        uniqueId: string,
        name: string,
        origin: string,
        isDefault: boolean,
        frameId?: Protocol.Page.FrameId,
        sessionId?: string,
        ): void => {
      cdpConnection.dispatchEvent('Runtime.executionContextCreated', {
        context: {
          id: id as Protocol.Runtime.ExecutionContextId,
          origin,
          name,
          uniqueId,
          auxData: {isDefault, frameId},
        },
      },
                                  sessionId);
    };

    const dispatchExecutionContextDestroyed = (id: number, uniqueId: string, sessionId?: string): void => {
      cdpConnection.dispatchEvent('Runtime.executionContextDestroyed', {
        executionContextId: id as Protocol.Runtime.ExecutionContextId,
        executionContextUniqueId: uniqueId,
      },
                                  sessionId);
    };

    return {context, cdpConnection, events, dispatchExecutionContextCreated, dispatchExecutionContextDestroyed};
  }

  async function setupTargetHierarchy() {
    const harness = createSelectorHarness();
    const {cdpConnection, events, dispatchExecutionContextCreated} = harness;

    const pageTarget = env.universe.createTarget({
      id: PAGE_TARGET_ID,
      name: 'Main',
      type: SDK.Target.Type.FRAME,
      url: 'http://mock-url.com/page.html',
      connection: cdpConnection,
    });
    await getInitializedResourceTreeModel(pageTarget);
    const pageRuntimeModel = pageTarget.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(pageRuntimeModel);

    dispatchExecutionContextCreated(1, 'page-default', '', 'http://mock-url.com', true, MAIN_FRAME_ID);
    dispatchExecutionContextCreated(2, 'content-script-1', 'content-script-context',
                                    'chrome-extension://ahfhijdlegdabablpippeagghigmibma', false, MAIN_FRAME_ID);

    const pageDefaultContext = pageRuntimeModel.executionContext(1);
    const contentScript1 = pageRuntimeModel.executionContext(2);
    assert.exists(pageDefaultContext);
    assert.exists(contentScript1);
    const creationPageEvents = events.splice(0);

    const frameTarget = env.universe.createTarget({
      id: FRAME_TARGET_ID,
      name: 'frame-target',
      type: SDK.Target.Type.FRAME,
      parentTarget: pageTarget,
      url: 'http://mock-url.com/iframe.html',
    });
    await getInitializedResourceTreeModel(frameTarget);
    dispatchExecutionContextCreated(3, 'frame-default', '', 'http://mock-url.com', true, CHILD_FRAME_ID,
                                    FRAME_TARGET_ID);
    const frameRuntimeModel = frameTarget.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(frameRuntimeModel);
    const frameContext = frameRuntimeModel.executionContext(3);
    assert.exists(frameContext);
    const creationFrameEvents = events.splice(0);

    const workerTarget = env.universe.createTarget({
      id: WORKER_TARGET_ID,
      name: 'worker-target',
      type: SDK.Target.Type.Worker,
      parentTarget: pageTarget,
      url: 'http://mock-url.com/worker.js',
    });
    await new Promise<void>(resolve => queueMicrotask(resolve));
    dispatchExecutionContextCreated(4, 'worker-default', '', 'http://mock-url.com', true, undefined, WORKER_TARGET_ID);
    const creationWorkerEvents = events.splice(0);

    return {
      ...harness,
      pageTarget,
      pageRuntimeModel,
      pageDefaultContext,
      contentScript1,
      frameTarget,
      frameRuntimeModel,
      frameContext,
      workerTarget,
      creationPageEvents,
      creationFrameEvents,
      creationWorkerEvents,
    };
  }

  it('selects the default main frame context and ignores content script, frame, and worker additions', async () => {
    const {
      context,
      creationPageEvents,
      creationFrameEvents,
      creationWorkerEvents,
      pageTarget,
      pageDefaultContext,
    } = await setupTargetHierarchy();

    assert.deepEqual(creationPageEvents, ['Target selected: Main', 'Execution context selected: Main']);
    assert.deepEqual(creationFrameEvents, []);
    assert.deepEqual(creationWorkerEvents, []);
    assert.strictEqual(context.flavor(SDK.RuntimeModel.ExecutionContext), pageDefaultContext);
    assert.strictEqual(context.flavor(SDK.Target.Target), pageTarget);
  });

  it('falls back to main page context on content script destruction without stealing focus on re-addition',
     async () => {
       const {
         context,
         events,
         pageRuntimeModel,
         pageDefaultContext,
         contentScript1,
         dispatchExecutionContextCreated,
         dispatchExecutionContextDestroyed,
       } = await setupTargetHierarchy();

       context.setFlavor(SDK.RuntimeModel.ExecutionContext, contentScript1);
       assert.deepEqual(events.splice(0), ['Execution context selected: content-script-context']);

       dispatchExecutionContextDestroyed(2, 'content-script-1');
       assert.deepEqual(events.splice(0), ['Execution context selected: Main']);
       assert.strictEqual(context.flavor(SDK.RuntimeModel.ExecutionContext), pageDefaultContext);

       dispatchExecutionContextCreated(5, 'content-script-2', 'content-script-context',
                                       'chrome-extension://ahfhijdlegdabablpippeagghigmibma', false, MAIN_FRAME_ID);
       assert.exists(pageRuntimeModel.executionContext(5));
       assert.deepEqual(events.splice(0), []);
       assert.strictEqual(context.flavor(SDK.RuntimeModel.ExecutionContext), pageDefaultContext);
     });

  it('restores the main page context instead of a selected content script after switching via a worker target',
     async () => {
       const {
         context,
         events,
         pageTarget,
         pageDefaultContext,
         contentScript1,
         workerTarget,
       } = await setupTargetHierarchy();

       context.setFlavor(SDK.RuntimeModel.ExecutionContext, contentScript1);
       assert.deepEqual(events.splice(0), ['Execution context selected: content-script-context']);

       context.setFlavor(SDK.Target.Target, workerTarget);
       assert.deepEqual(events.splice(0),
                        ['Target selected: worker-target', 'Execution context selected: worker-target']);

       context.setFlavor(SDK.Target.Target, pageTarget);
       assert.deepEqual(events.splice(0), ['Target selected: Main', 'Execution context selected: Main']);
       assert.strictEqual(context.flavor(SDK.RuntimeModel.ExecutionContext), pageDefaultContext);
     });

  it('falls back to the main page context when a selected worker target is disposed', async () => {
    const {
      context,
      events,
      pageTarget,
      pageDefaultContext,
      frameContext,
      workerTarget,
    } = await setupTargetHierarchy();

    context.setFlavor(SDK.RuntimeModel.ExecutionContext, frameContext);
    assert.deepEqual(events.splice(0), ['Execution context selected: frame-target', 'Target selected: frame-target']);

    context.setFlavor(SDK.Target.Target, workerTarget);
    assert.deepEqual(events.splice(0), ['Target selected: worker-target', 'Execution context selected: worker-target']);

    workerTarget.dispose('test');
    assert.deepEqual(events.splice(0), ['Execution context selected: Main', 'Target selected: Main']);
    assert.strictEqual(context.flavor(SDK.RuntimeModel.ExecutionContext), pageDefaultContext);
    assert.strictEqual(context.flavor(SDK.Target.Target), pageTarget);
  });

  it('preserves iframe selection when a page content script is destroyed and restores main on return to page',
     async () => {
       const {
         context,
         events,
         pageTarget,
         pageDefaultContext,
         contentScript1,
         frameTarget,
         frameContext,
         dispatchExecutionContextDestroyed,
       } = await setupTargetHierarchy();

       context.setFlavor(SDK.RuntimeModel.ExecutionContext, contentScript1);
       assert.deepEqual(events.splice(0), ['Execution context selected: content-script-context']);

       context.setFlavor(SDK.Target.Target, frameTarget);
       assert.deepEqual(events.splice(0),
                        ['Target selected: frame-target', 'Execution context selected: frame-target']);

       dispatchExecutionContextDestroyed(2, 'content-script-1');
       assert.deepEqual(events.splice(0), []);
       assert.strictEqual(context.flavor(SDK.RuntimeModel.ExecutionContext), frameContext);

       context.setFlavor(SDK.Target.Target, pageTarget);
       assert.deepEqual(events.splice(0), ['Target selected: Main', 'Execution context selected: Main']);
       assert.strictEqual(context.flavor(SDK.RuntimeModel.ExecutionContext), pageDefaultContext);
       assert.strictEqual(context.flavor(SDK.Target.Target), pageTarget);
     });
});
