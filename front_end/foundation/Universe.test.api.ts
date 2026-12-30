// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import sinon from 'sinon';

import {describe, it, setup} from '../../test/api/mocha-interface.js';
import {createTargetUniverse} from '../../test/api/TargetUniverse.js';
import * as Common from '../core/common/common.js';
import * as Root from '../core/root/root.js';
import * as SDK from '../core/sdk/sdk.js';
import * as Formatter from '../models/formatter/formatter.js';

describe('Universe API Test', () => {
  describe('ConsoleModel', () => {
    setup({
      targetUrl: 'data:text/html,<!DOCTYPE%20html><h1>DevTools%20API%20Test%20Page</h1>',
    });

    it('receives console messages emitted from inspected page in universe ConsoleModel',
       async ({inspectedPage, universe}) => {
         assert.isNotNull(universe);

         const primaryTarget = universe.targetManager.primaryPageTarget();
         assert.isNotNull(primaryTarget, 'Primary page target should exist in target manager');

         const consoleModel = primaryTarget?.model(SDK.ConsoleModel.ConsoleModel);
         assert.isNotNull(consoleModel, 'ConsoleModel should exist on primary page target');

         const messageAddedPromise = consoleModel?.once(SDK.ConsoleModel.Events.MessageAdded);

         // eslint-disable-next-line no-console
         await inspectedPage.evaluate(() => console.log('Hello from Universe API Test!'));

         const existingMessage =
             consoleModel?.messages().find(msg => msg.messageText === 'Hello from Universe API Test!');
         const consoleMessage = existingMessage ?? await messageAddedPromise;
         assert.isDefined(consoleMessage);
         assert.strictEqual(
             consoleMessage?.messageText,
             'Hello from Universe API Test!',
             'Console message should be received by universe ConsoleModel',
         );
       });
  });

  describe('Suite with setup configuration', () => {
    setup({
      creationOptions: {
        hostConfig: {
          devToolsConsoleInsights: {
            enabled: true,
            modelId: 'test-model',
            temperature: 0.7,
          },
        },
      },
    });

    it('applies hostConfig from setup creationOptions globally and to Universe', async ({universe}) => {
      assert.isNotNull(universe);
      assert.isTrue(Root.Runtime.hostConfig.devToolsConsoleInsights?.enabled);
      assert.strictEqual(Root.Runtime.hostConfig.devToolsConsoleInsights?.modelId, 'test-model');
    });
  });

  describe('Suite with targetUrl configuration', () => {
    setup({
      targetUrl: 'data:text/html,<!DOCTYPE%20html><h1>Target%20URL%20Test</h1>',
    });

    it('navigates to targetUrl before attaching universe', async ({inspectedPage}) => {
      const heading = await inspectedPage.evaluate(() => document.querySelector('h1')?.textContent);
      assert.strictEqual(heading, 'Target URL Test');
    });
  });

  describe('Suite without custom setup', () => {
    it('restores default hostConfig after previous test suite cleaned up', async () => {
      assert.isUndefined(Root.Runtime.hostConfig.devToolsConsoleInsights?.modelId);
    });
  });

  describe('TargetUniverse lifecycle', () => {
    it('awaits initial SDK model startup before running the test body', async ({universe}) => {
      const primaryTarget = universe.targetManager.primaryPageTarget();
      assert.isNotNull(primaryTarget);

      const resourceTreeModel = primaryTarget.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.isNotNull(resourceTreeModel);
      assert.isTrue(resourceTreeModel.cachedResourcesLoaded());

      const cssModel = primaryTarget.model(SDK.CSSModel.CSSModel);
      assert.isNotNull(cssModel);
      assert.isTrue(cssModel.isEnabled());

      const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
      assert.isNotNull(debuggerModel);
      assert.isTrue(debuggerModel.isReadyToPause());

      const runtimeModel = primaryTarget.model(SDK.RuntimeModel.RuntimeModel);
      assert.isNotNull(runtimeModel);
      assert.isNotNull(runtimeModel.defaultExecutionContext());
    });

    it('disposes the target, universe, and formatter worker pool idempotently during cleanup',
       async ({inspectedPage, universe}) => {
         const outerSettings = universe.settings;
         const session = await inspectedPage.page.createCDPSession();
         const sandbox = sinon.createSandbox();
         try {
           const targetUniverse = await createTargetUniverse(session);
           try {
             const universeDisposeSpy = sandbox.spy(targetUniverse.universe, 'dispose');
             const workerPool = Formatter.FormatterWorkerPool.FormatterWorkerPool.instance();
             const workerPoolDisposeSpy = sandbox.spy(workerPool, Symbol.dispose);

             assert.isFalse(targetUniverse.target.isDisposed());
             assert.isNotEmpty(targetUniverse.universe.targetManager.targets());

             targetUniverse.cleanup();
             assert.isTrue(targetUniverse.target.isDisposed());
             assert.isEmpty(targetUniverse.universe.targetManager.targets());
             sinon.assert.calledOnce(universeDisposeSpy);
             sinon.assert.calledOnce(workerPoolDisposeSpy);
             assert.strictEqual(Root.DevToolsContext.globalInstance().get(Common.Settings.Settings), outerSettings);

             const recreatedWorkerPool = Formatter.FormatterWorkerPool.FormatterWorkerPool.instance();
             assert.notStrictEqual(recreatedWorkerPool, workerPool);

             // Calling cleanup again should be a safe no-op that does not re-dispose.
             targetUniverse.cleanup();
             sinon.assert.calledOnce(universeDisposeSpy);
           } finally {
             targetUniverse.cleanup();
             Formatter.FormatterWorkerPool.FormatterWorkerPool.removeInstance();
           }
         } finally {
           sandbox.restore();
           await session.detach().catch(() => {});
         }
       });
  });
});
