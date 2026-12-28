// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import * as Common from '../core/common/common.js';
import * as Host from '../core/host/host.js';
import type * as Platform from '../core/platform/platform.js';
import * as Root from '../core/root/root.js';
import * as Highlighting from '../ui/components/highlighting/highlighting.js';
import * as UI from '../ui/legacy/legacy.js';
import * as SettingsUI from '../ui/settings/settings.js';

import {beforeEachWithTeardown, registerTestTeardown} from './TestTeardown.js';
import {type CreationOptions, TestUniverse} from './TestUniverse.js';

/**
 * Helpers for migrating unit tests off `describeWithEnvironment` when the code under test still
 * reads global singletons via `Foo.instance()`.
 */

/**
 * Removes UI singletons that live outside of the DevToolsContext.
 */
export function resetGlobalUISingletons(): void {
  UI.Context.Context.removeInstance();
  UI.ViewManager.ViewManager.removeInstance();
  UI.ViewManager.resetViewRegistration();
  UI.InspectorView.InspectorView.removeInstance();
  UI.DockController.DockController.removeInstance();
  UI.ZoomManager.ZoomManager.removeInstance();
  UI.ShortcutRegistry.ShortcutRegistry.removeInstance();
  UI.ActionRegistry.ActionRegistry.reset();
  Common.Revealer.RevealerRegistry.removeInstance();
  Highlighting.HighlightManager.HighlightManager.removeInstance();
  SettingsUI.SettingUIRegistration.resetSettings();
}

/**
 * Before each test, creates a fresh `TestUniverse` and installs it as the global DevToolsContext,
 * so that legacy `Foo.instance()` accessors (TargetManager, Settings, Workspace, bindings, ...)
 * resolve to the universe's instances. After each test, the universe is disposed, the global
 * context is reset, and UI singletons that live outside of the DevToolsContext are removed.
 *
 * Use this instead of stubbing `instance()` one singleton at a time. Combine it with
 * `setupLocaleHooks()` and `setupRuntimeHooks()` as needed, and configure settings via `options`.
 *
 * ```ts
 * describe('MyPanel', () => {
 *   setupLocaleHooks();
 *   const env = setupGlobalTestUniverseHooks();
 *
 *   it('works', () => {
 *     const target = env.universe.createTarget();
 *     ...
 *   });
 * });
 * ```
 */
export function setupGlobalTestUniverseHooks(options?: CreationOptions): {readonly universe: TestUniverse} {
  let universe: TestUniverse|undefined;
  beforeEachWithTeardown(
      () => {
        universe = new TestUniverse(options);
        Root.DevToolsContext.setGlobalInstance(universe.globalContextForTest);
        UI.ZoomManager.ZoomManager.instance(
            {forceNew: true, win: window, frontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance});
        UI.UIUtils.initializeUIUtils(document);
      },
      () => {
        try {
          universe?.dispose();
        } finally {
          universe = undefined;
          Root.DevToolsContext.setGlobalInstance(null);
          resetGlobalUISingletons();
        }
      });
  return {
    get universe(): TestUniverse {
      assert.exists(universe, 'The global TestUniverse is only available while a test is running');
      return universe;
    },
  };
}

function resetActionAndShortcutRegistries(): void {
  UI.ShortcutRegistry.ShortcutRegistry.removeInstance();
  UI.ActionRegistry.ActionRegistry.reset();
}

function recreateActionAndShortcutRegistries(): void {
  const actionRegistry = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
  UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry});
}

/**
 * Registers the given actions and recreates the action and shortcut registries for the current
 * test. All action registrations and both registries are reset when the test ends.
 *
 * Unlike the version in EnvironmentHelpers, this works without `describeWithEnvironment`. Call it
 * from a `beforeEach` hook or the test body.
 */
export function registerActions(actions: UI.ActionRegistration.ActionRegistration[]): void {
  registerTestTeardown(resetActionAndShortcutRegistries);
  for (const action of actions) {
    UI.ActionRegistration.maybeRemoveActionExtension(action.actionId);
    UI.ActionRegistration.registerActionExtension(action);
  }
  recreateActionAndShortcutRegistries();
}

/**
 * Like `registerActions()`, for actions that only need to exist (for example because a toolbar
 * creates buttons for them) and do nothing.
 */
export function registerNoopActions(actionIds: string[]): void {
  registerActions(actionIds.map(actionId => ({
                                  actionId,
                                  category: UI.ActionRegistration.ActionCategory.NONE,
                                  title: () => 'mock' as Platform.UIString.LocalizedString,
                                })));
}

/**
 * Creates the action and shortcut registries before each test of the suite and removes them after.
 *
 * Unlike the version in EnvironmentHelpers, this works without `describeWithEnvironment`.
 */
export function setupActionRegistry(): void {
  beforeEachWithTeardown(recreateActionAndShortcutRegistries, () => {
    UI.ShortcutRegistry.ShortcutRegistry.removeInstance();
    UI.ActionRegistry.ActionRegistry.removeInstance();
  });
}
