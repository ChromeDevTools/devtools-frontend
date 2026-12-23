// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, type InspectedPage, it} from '../../../test/api/mocha-interface.js';
import type * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';

import * as Workspace from './workspace.js';

interface Frame {
  functionName: string;
  location: SDK.DebuggerModel.Location;
}

type ToUILocation = (location: SDK.DebuggerModel.Location) => Promise<Workspace.UISourceCode.UILocation|null>;

async function setIgnoreListPattern(
    settings: Common.Settings.Settings,
    ignoreListManager: Workspace.IgnoreListManager.IgnoreListManager,
    pattern: string,
    ): Promise<void> {
  const {promise: patternApplied, resolve} = Promise.withResolvers<void>();
  ignoreListManager.addChangeListener(resolve);
  try {
    settings.resolve(Workspace.IgnoreListManager.skipStackFramesPatternSettingDescriptor).set(pattern);
    await patternApplied;
  } finally {
    ignoreListManager.removeChangeListener(resolve);
  }
}

async function stepAndAwaitPause(
    debuggerModel: SDK.DebuggerModel.DebuggerModel,
    action: () => Promise<void>,
    ): Promise<void> {
  const paused = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
  await action();
  await paused;
}

async function formatFrame({functionName, location}: Frame, toUILocation: ToUILocation,
                           ignoreListManager: Workspace.IgnoreListManager.IgnoreListManager): Promise<string> {
  const uiLocation = await toUILocation(location);
  assert.exists(uiLocation);
  const {uiSourceCode, lineNumber} = uiLocation;
  const marker = uiLocation.isIgnoreListed(ignoreListManager) ? '* ' : '';
  return `${marker}${functionName} (${uiSourceCode.name()}:${lineNumber + 1})`;
}

/**
 * Formats the call stack, including async call frames, like the Sources panel does and marks the
 * ignore-listed call frames with `*`.
 */
async function formatCallStack(details: SDK.DebuggerModel.DebuggerPausedDetails, toUILocation: ToUILocation,
                               ignoreListManager: Workspace.IgnoreListManager.IgnoreListManager): Promise<string[]> {
  async function formatFrames(frames: Frame[]): Promise<string[]> {
    const lines = [];
    for (const [index, frame] of frames.entries()) {
      lines.push(await formatFrame(frame, toUILocation, ignoreListManager));
      // The call frames below the function that scheduled the test belong to the test harness.
      if (frame.functionName === 'scheduleTestFunction') {
        if (index < frames.length - 1) {
          lines.push('<... skipped remaining frames ...>');
        }
        break;
      }
    }
    return lines;
  }

  const lines = await formatFrames(
      details.callFrames.map(callFrame => ({functionName: callFrame.functionName, location: callFrame.location()})));
  for (let stackTrace = details.asyncStackTrace; stackTrace; stackTrace = stackTrace.parent) {
    const frames = stackTrace.callFrames.map(
        ({functionName, scriptId, lineNumber, columnNumber}) => ({
          functionName,
          location: new SDK.DebuggerModel.Location(details.debuggerModel, scriptId, lineNumber, columnNumber),
        }));
    const asyncLines = await formatFrames(frames);
    if (asyncLines.length) {
      lines.push(`[${stackTrace.description || 'Async Call'}]`, ...asyncLines);
    }
  }
  return lines;
}

async function getCallStack(
    debuggerModel: SDK.DebuggerModel.DebuggerModel,
    toUILocation: ToUILocation,
    ignoreListManager: Workspace.IgnoreListManager.IgnoreListManager,
    ): Promise<string[]> {
  const details = debuggerModel.debuggerPausedDetails();
  assert.exists(details);
  return await formatCallStack(details, toUILocation, ignoreListManager);
}

async function runScheduledTestFunction(
    inspectedPage: InspectedPage,
    debuggerModel: SDK.DebuggerModel.DebuggerModel,
    ): Promise<void> {
  await stepAndAwaitPause(debuggerModel, async () => {
    await inspectedPage.evaluate(() => {
      (globalThis as unknown as {scheduleTestFunction: () => void}).scheduleTestFunction();
    });
  });
}

describe('IgnoreListManager API Test', () => {
  it('skips the source-mapped frames of a script whose original source matches an ignore-list pattern',
     async ({inspectedPage, universe}) => {
       const debuggerModel = universe.targetManager.primaryPageTarget()?.model(SDK.DebuggerModel.DebuggerModel);
       assert.exists(debuggerModel);
       const ignoreListManager = universe.context.get(Workspace.IgnoreListManager.IgnoreListManager);
       const toUILocation: ToUILocation = location =>
           universe.debuggerWorkspaceBinding.rawLocationToUILocation(location);

       // Wait for the source map, which maps framework-with-sourcemap.js back to framework.js.
       const sourceMapAttached = debuggerModel.sourceMapManager().once(SDK.SourceMapManager.Events.SourceMapAttached);
       await inspectedPage.goToResource('sources/frameworks-sourcemap/frameworks-sourcemap.html');
       const {client: frameworkScript, sourceMap} = await sourceMapAttached;
       assert.match(frameworkScript.sourceURL, /\/framework-with-sourcemap\.js$/);
       assert.deepEqual(sourceMap.sourceURLs().map(url => url.split('/').at(-1)), ['framework.js']);

       // The pattern only matches the original source of the framework script, not the script itself.
       await setIgnoreListPattern(universe.settings, ignoreListManager, '/framework\\.js$');

       await runScheduledTestFunction(inspectedPage, debuggerModel);
       try {
         assert.deepEqual(await getCallStack(debuggerModel, toUILocation, ignoreListManager), [
           'testFunction (frameworks-sourcemap.js:10)',
           '[setTimeout]',
           'scheduleTestFunction (frameworks-sourcemap.js:6)',
           '<... skipped remaining frames ...>',
         ]);

         await stepAndAwaitPause(debuggerModel, () => debuggerModel.stepInto());
         await stepAndAwaitPause(debuggerModel, () => debuggerModel.stepInto());
         // The second step into enters callback() through the ignore-listed foo().
         assert.deepEqual(await getCallStack(debuggerModel, toUILocation, ignoreListManager), [
           'callback (frameworks-sourcemap.js:15)',
           '* foo (framework.js:4)',
           'testFunction (frameworks-sourcemap.js:11)',
           '[setTimeout]',
           'scheduleTestFunction (frameworks-sourcemap.js:6)',
           '<... skipped remaining frames ...>',
         ]);

         // Stepping out of callback() also steps out of the ignore-listed foo().
         await stepAndAwaitPause(debuggerModel, () => debuggerModel.stepOut());
         assert.deepEqual(await getCallStack(debuggerModel, toUILocation, ignoreListManager), [
           'testFunction (frameworks-sourcemap.js:11)',
           '[setTimeout]',
           'scheduleTestFunction (frameworks-sourcemap.js:6)',
           '<... skipped remaining frames ...>',
         ]);
       } finally {
         if (debuggerModel.isPaused()) {
           debuggerModel.resume();
         }
       }
     });

  it('skips ignore-listed scripts while stepping in a dedicated worker', async ({inspectedPage, universe}) => {
    const primaryTarget = universe.targetManager.primaryPageTarget();
    assert.exists(primaryTarget);
    const ignoreListManager = universe.context.get(Workspace.IgnoreListManager.IgnoreListManager);

    await setIgnoreListPattern(universe.settings, ignoreListManager, 'foo\\.js$');

    // ChildTargetManager.install() does not run in TargetUniverse, so instantiate it on primaryTarget
    // and ensure Target.setAutoAttach is processed before spawning the worker.
    const childTargetManager = new SDK.ChildTargetManager.ChildTargetManager(primaryTarget);
    const workerReady = Promise.withResolvers<{
      debuggerModel: SDK.DebuggerModel.DebuggerModel,
      initialPaused: Promise<SDK.DebuggerModel.DebuggerModel>,
    }>();
    const observer: SDK.TargetManager.SDKModelObserver<SDK.DebuggerModel.DebuggerModel> = {
      modelAdded(debuggerModel: SDK.DebuggerModel.DebuggerModel): void {
        if (debuggerModel.target().type() === SDK.Target.Type.Worker) {
          workerReady.resolve({
            debuggerModel,
            initialPaused: debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused),
          });
        }
      },
      modelRemoved(): void{},
    };

    let workerDebuggerModel: SDK.DebuggerModel.DebuggerModel|undefined;
    universe.targetManager.observeModels(SDK.DebuggerModel.DebuggerModel, observer);
    try {
      await childTargetManager.getTargetInfo();

      await inspectedPage.evaluate(() => {
        const workerSource = [
          'debugger;',
          'eval("(function(){\\n\\',
          '    var a = 239;\\n\\',
          '    ++a; })()\\n//# sourceURL=foo.js");',
          'var b = 42;',
          '++b;',
          '//# sourceURL=worker-source.js',
        ].join('\n');
        const blob = new Blob([workerSource], {type: 'application/javascript'});
        new Worker(URL.createObjectURL(blob));
      });

      const worker = await workerReady.promise;
      workerDebuggerModel = worker.debuggerModel;
      await worker.initialPaused;

      const callStack = async(): Promise<string[]> => {
        const details = worker.debuggerModel.debuggerPausedDetails();
        assert.exists(details);
        return await Promise.all(
            details.callFrames.map(frame => formatFrame(
                                       {functionName: frame.functionName, location: frame.location()},
                                       location => universe.debuggerWorkspaceBinding.rawLocationToUILocation(location),
                                       ignoreListManager,
                                       )));
      };

      assert.deepEqual(await callStack(), [' (worker-source.js:1)']);

      await stepAndAwaitPause(worker.debuggerModel, () => worker.debuggerModel.stepOver());
      assert.deepEqual(await callStack(), [' (worker-source.js:2)']);

      await stepAndAwaitPause(worker.debuggerModel, () => worker.debuggerModel.stepInto());
      assert.deepEqual(await callStack(), [' (worker-source.js:5)']);
      assert.isTrue(worker.debuggerModel.scripts().some(script => script.sourceURL === 'foo.js'));
    } finally {
      universe.targetManager.unobserveModels(SDK.DebuggerModel.DebuggerModel, observer);
      if (workerDebuggerModel?.isPaused()) {
        workerDebuggerModel.resume();
      }
      childTargetManager[Symbol.dispose]();
    }
  });

  it('skips ignore-listed eval scripts while stepping in the main target', async ({inspectedPage, universe}) => {
    const debuggerModel = universe.targetManager.primaryPageTarget()?.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(debuggerModel);
    const ignoreListManager = universe.context.get(Workspace.IgnoreListManager.IgnoreListManager);
    const toUILocation: ToUILocation = location => universe.debuggerWorkspaceBinding.rawLocationToUILocation(location);

    await setIgnoreListPattern(universe.settings, ignoreListManager, '^framework\\.js$');

    await inspectedPage.evaluate(() => {
      const script = document.createElement('script');
      script.textContent = [
        'function scheduleTestFunction() {',
        '  setTimeout(testFunction, 0);',
        '}',
        '',
        'function testFunction() {',
        '  debugger;',
        '  eval(\'239;//# sourceURL=framework.js\');',
        '}',
        '//# sourceURL=user-source.js',
      ].join('\n');
      document.head.appendChild(script);
    });

    await runScheduledTestFunction(inspectedPage, debuggerModel);
    try {
      assert.deepEqual(await getCallStack(debuggerModel, toUILocation, ignoreListManager), [
        'testFunction (user-source.js:6)',
        '[setTimeout]',
        'scheduleTestFunction (user-source.js:2)',
        '<... skipped remaining frames ...>',
      ]);

      await stepAndAwaitPause(debuggerModel, () => debuggerModel.stepInto());
      assert.deepEqual(await getCallStack(debuggerModel, toUILocation, ignoreListManager), [
        'testFunction (user-source.js:7)',
        '[setTimeout]',
        'scheduleTestFunction (user-source.js:2)',
        '<... skipped remaining frames ...>',
      ]);
      assert.isFalse(debuggerModel.scripts().some(script => script.sourceURL === 'framework.js'));

      await stepAndAwaitPause(debuggerModel, () => debuggerModel.stepInto());
      assert.deepEqual(await getCallStack(debuggerModel, toUILocation, ignoreListManager), [
        'testFunction (user-source.js:8)',
        '[setTimeout]',
        'scheduleTestFunction (user-source.js:2)',
        '<... skipped remaining frames ...>',
      ]);
      assert.isTrue(debuggerModel.scripts().some(script => script.sourceURL === 'framework.js'));
    } finally {
      if (debuggerModel.isPaused()) {
        debuggerModel.resume();
      }
    }
  });
});
