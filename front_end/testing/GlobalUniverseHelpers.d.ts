import * as UI from '../ui/legacy/legacy.js';
import { type CreationOptions, TestUniverse } from './TestUniverse.js';
/**
 * Helpers for migrating unit tests off `describeWithEnvironment` when the code under test still
 * reads global singletons via `Foo.instance()`.
 */
/**
 * Removes UI singletons that live outside of the DevToolsContext.
 */
export declare function resetGlobalUISingletons(): void;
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
export declare function setupGlobalTestUniverseHooks(options?: CreationOptions): {
    readonly universe: TestUniverse;
};
/**
 * Registers the given actions and recreates the action and shortcut registries for the current
 * test. All action registrations and both registries are reset when the test ends.
 *
 * Unlike the version in EnvironmentHelpers, this works without `describeWithEnvironment`. Call it
 * from a `beforeEach` hook or the test body.
 */
export declare function registerActions(actions: UI.ActionRegistration.ActionRegistration[]): void;
/**
 * Like `registerActions()`, for actions that only need to exist (for example because a toolbar
 * creates buttons for them) and do nothing.
 */
export declare function registerNoopActions(actionIds: string[]): void;
/**
 * Creates the action and shortcut registries before each test of the suite and removes them after.
 *
 * Unlike the version in EnvironmentHelpers, this works without `describeWithEnvironment`.
 */
export declare function setupActionRegistry(): void;
