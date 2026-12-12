// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/** Standalone DevTools states that are not grouped. */
export const StandaloneStateKind = {
    CPU_THROTTLING: 'cpu-throttling',
    NETWORK_THROTTLING: 'network-throttling',
    USER_AGENT: 'user-agent',
    LOCAL_OVERRIDES: 'local-overrides',
    CACHE_DISABLED: 'cache-disabled',
    JAVASCRIPT_DISABLED: 'java-script-disabled',
};
Object.freeze(StandaloneStateKind);
/** DevTools states grouped under Rendering. */
export const RenderingStateKind = {
    AUTO_DARK_MODE: 'emulate-auto-dark-mode',
    PREFERS_COLOR_SCHEME: 'emulated-css-media-feature-prefers-color-scheme',
    FORCED_COLORS: 'emulated-css-media-feature-forced-colors',
    PREFERS_CONTRAST: 'emulated-css-media-feature-prefers-contrast',
    PREFERS_REDUCED_MOTION: 'emulated-css-media-feature-prefers-reduced-motion',
};
Object.freeze(RenderingStateKind);
/** All state kind groups. Add new groups here, and to `StateKindGroupEnum` and `StateKindEnum`. */
const STATE_KIND_GROUPS = [StandaloneStateKind, RenderingStateKind];
/** Names each DevTools state tracked by `StateManager`. */
export const StateKind = Object.freeze(Object.assign({}, ...STATE_KIND_GROUPS));
const GROUP_SETS = new Map(STATE_KIND_GROUPS.map(group => [group, new Set(Object.values(group))]));
/** Checks whether `kind` belongs to the given state kind group (such as `RenderingStateKind`). */
export function isInStateKindGroup(kind, group) {
    return GROUP_SETS.get(group)?.has(kind) ?? false;
}
/** Events emitted by StateProvider and `StateManager` when a tracked state changes. */
export var Events;
(function (Events) {
    Events["STATE_CHANGED"] = "StateChanged";
})(Events || (Events = {}));
//# sourceMappingURL=State.js.map