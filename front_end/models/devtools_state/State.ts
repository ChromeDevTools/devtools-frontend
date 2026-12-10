// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as Common from '../../core/common/common.js';

/** Standalone DevTools states that are not grouped. */
export const StandaloneStateKind = {
  CPU_THROTTLING: 'cpu-throttling',
  NETWORK_THROTTLING: 'network-throttling',
  USER_AGENT: 'user-agent',
  LOCAL_OVERRIDES: 'local-overrides',
  CACHE_DISABLED: 'cache-disabled',
  JAVASCRIPT_DISABLED: 'java-script-disabled',
} as const;
Object.freeze(StandaloneStateKind);
export type StandaloneStateKind = (typeof StandaloneStateKind)[keyof typeof StandaloneStateKind];

/** DevTools states grouped under Rendering. */
export const RenderingStateKind = {
  AUTO_DARK_MODE: 'emulate-auto-dark-mode',
  PREFERS_COLOR_SCHEME: 'emulated-css-media-feature-prefers-color-scheme',
  FORCED_COLORS: 'emulated-css-media-feature-forced-colors',
  PREFERS_CONTRAST: 'emulated-css-media-feature-prefers-contrast',
  PREFERS_REDUCED_MOTION: 'emulated-css-media-feature-prefers-reduced-motion',
} as const;
Object.freeze(RenderingStateKind);
export type RenderingStateKind = (typeof RenderingStateKind)[keyof typeof RenderingStateKind];

/** All state kind groups. Add new groups here, and to `StateKindGroupEnum` and `StateKindEnum`. */
const STATE_KIND_GROUPS = [StandaloneStateKind, RenderingStateKind] as const;

/** Any one state kind group enum (for example, `RenderingStateKind`). */
export type StateKindGroupEnum = typeof StandaloneStateKind|typeof RenderingStateKind;

/** Merged enum containing every key from all state kind groups. */
export type StateKindEnum = typeof StandaloneStateKind&typeof RenderingStateKind;

/** Names each DevTools state tracked by `StateManager`. */
export const StateKind: StateKindEnum = Object.freeze(Object.assign({}, ...STATE_KIND_GROUPS));
export type StateKind = (typeof StateKind)[keyof typeof StateKind];

const GROUP_SETS: ReadonlyMap<StateKindGroupEnum, ReadonlySet<StateKind>> = new Map(
    STATE_KIND_GROUPS.map(group => [group, new Set<StateKind>(Object.values(group))]),
);

/** Checks whether `kind` belongs to the given state kind group (such as `RenderingStateKind`). */
export function isInStateKindGroup<T extends StateKindGroupEnum>(
    kind: StateKind,
    group: T,
    ): kind is T[keyof T]&StateKind {
  return GROUP_SETS.get(group)?.has(kind) ?? false;
}

/** Current state of a single `StateKind` */
export interface State<T = unknown> {
  kind: StateKind;
  value: T;
  isDefault: boolean;
}

/** Events emitted by StateProvider and `StateManager` when a tracked state changes. */
export const enum Events {
  STATE_CHANGED = 'StateChanged',
}

/** Pairs each event in `Events` with the data type sent to listeners. */
export interface EventTypes {
  [Events.STATE_CHANGED]: State;
}

/**
 * Connects DevTools state (such as `Common.Settings`) to `StateManager`, so callers
 * can read, listen to, reveal, and reset states without depending on that state.
 */
export interface StateProvider extends Common.EventTarget.EventTarget<EventTypes> {
  /** Returns all states owned by this provider, including states with default values. */
  allStates(): State[];
  /**
   * Reveals where `kind` (or a specific `item` within it e.g. local network override file)
   * is configured. Does nothing if not owned.
   */
  reveal(kind: StateKind, item?: string): Promise<void>;
  /** Resets `kind` back to its default value. Does nothing if this provider does not own `kind`. */
  reset(kind: StateKind): void;
  /** Removes event listeners added by this provider. */
  dispose(): void;
}
