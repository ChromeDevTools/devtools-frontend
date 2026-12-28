// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../core/common/common.js';
import * as Host from '../core/host/host.js';
import type * as Platform from '../core/platform/platform.js';
import * as SDK from '../core/sdk/sdk.js';
import * as UI from '../ui/legacy/legacy.js';

import {registerNoopActions, setupActionRegistry, setupGlobalTestUniverseHooks} from './GlobalUniverseHelpers.js';
import {setupLocaleHooks} from './LocaleHelpers.js';
import {setupRuntimeHooks} from './RuntimeHelpers.js';
import {setupSettingsHooks} from './SettingsHelpers.js';
import {runTestTeardowns} from './TestTeardown.js';

describe('GlobalUniverseHelpers', () => {
  describe('setupGlobalTestUniverseHooks', () => {
    setupLocaleHooks();
    setupRuntimeHooks();
    const env = setupGlobalTestUniverseHooks();

    it('resolves legacy instance() accessors to the universe', () => {
      assert.strictEqual(SDK.TargetManager.TargetManager.instance(), env.universe.targetManager);
      assert.strictEqual(Common.Settings.Settings.instance(), env.universe.settings);
    });

    it('disposes the universe on teardown', async () => {
      assert.exists(env.universe);
      await runTestTeardowns();
      assert.throws(() => env.universe, /only available while a test is running/);
    });

    it('forbids overriding TestUniverse-managed singletons via instance({forceNew: true})', () => {
      assert.throws(() => SDK.TargetManager.TargetManager.instance({forceNew: true}), /is managed by TestUniverse/);
      assert.throws(() => SDK.TargetManager.TargetManager.removeInstance(), /is managed by TestUniverse/);
    });

    it('initializes ZoomManager', () => {
      assert.exists(UI.ZoomManager.ZoomManager.instance());
    });

    it('removes the dock side class from the body on teardown', async () => {
      sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'setIsDocked');
      UI.DockController.DockController.instance({forceNew: true, canDock: true})
          .setDockSide(UI.DockController.DockState.BOTTOM);
      assert.isTrue(document.body.classList.contains('bottom'));

      await runTestTeardowns();

      assert.isFalse(document.body.classList.contains('bottom'));
    });

    it('resets view registrations on teardown', async () => {
      const registration: UI.ViewManager.ViewRegistration = {
        id: 'global-universe-helpers.test-view',
        commandPrompt: () => 'test' as Platform.UIString.LocalizedString,
        title: () => 'test' as Platform.UIString.LocalizedString,
        async loadView() {
          return new UI.Widget.Widget();
        },
      };
      UI.ViewManager.registerViewExtension(registration);
      assert.throws(() => UI.ViewManager.registerViewExtension(registration), /Duplicate view id/);

      await runTestTeardowns();

      try {
        assert.doesNotThrow(() => UI.ViewManager.registerViewExtension(registration));
      } finally {
        UI.ViewManager.resetViewRegistration();
      }
    });
  });

  describe('registerNoopActions', () => {
    setupLocaleHooks();
    setupSettingsHooks();
    setupRuntimeHooks();
    setupActionRegistry();

    it('registers actions and resets them on teardown', async () => {
      registerNoopActions(['global-universe-helpers.test-action']);
      assert.isTrue(UI.ActionRegistry.ActionRegistry.instance().hasAction('global-universe-helpers.test-action'));

      await runTestTeardowns();

      try {
        assert.isFalse(UI.ActionRegistry.ActionRegistry.instance().hasAction('global-universe-helpers.test-action'));
      } finally {
        UI.ActionRegistry.ActionRegistry.removeInstance();
      }
    });
  });

  describe('setupActionRegistry', () => {
    setupLocaleHooks();
    setupSettingsHooks();
    setupRuntimeHooks();
    setupActionRegistry();

    it('creates action and shortcut registries and removes them on teardown', async () => {
      assert.exists(UI.ActionRegistry.ActionRegistry.instance());
      assert.exists(UI.ShortcutRegistry.ShortcutRegistry.instance());

      await runTestTeardowns();

      assert.throws(() => UI.ShortcutRegistry.ShortcutRegistry.instance());
    });
  });
});
