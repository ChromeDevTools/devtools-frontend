import type * as Common from '../../core/common/common.js';
/** Standalone DevTools states that are not grouped. */
export declare const StandaloneStateKind: {
    readonly CPU_THROTTLING: 'cpu-throttling';
    readonly NETWORK_THROTTLING: 'network-throttling';
    readonly USER_AGENT: 'user-agent';
    readonly LOCAL_OVERRIDES: 'local-overrides';
    readonly CACHE_DISABLED: 'cache-disabled';
    readonly JAVASCRIPT_DISABLED: 'java-script-disabled';
};
export type StandaloneStateKind = (typeof StandaloneStateKind)[keyof typeof StandaloneStateKind];
/** DevTools states grouped under Rendering. */
export declare const RenderingStateKind: {
    readonly AUTO_DARK_MODE: 'emulate-auto-dark-mode';
    readonly PREFERS_COLOR_SCHEME: 'emulated-css-media-feature-prefers-color-scheme';
    readonly FORCED_COLORS: 'emulated-css-media-feature-forced-colors';
    readonly PREFERS_CONTRAST: 'emulated-css-media-feature-prefers-contrast';
    readonly PREFERS_REDUCED_MOTION: 'emulated-css-media-feature-prefers-reduced-motion';
};
export type RenderingStateKind = (typeof RenderingStateKind)[keyof typeof RenderingStateKind];
/** Any one state kind group enum (for example, `RenderingStateKind`). */
export type StateKindGroupEnum = typeof StandaloneStateKind | typeof RenderingStateKind;
/** Merged enum containing every key from all state kind groups. */
export type StateKindEnum = typeof StandaloneStateKind & typeof RenderingStateKind;
/** Names each DevTools state tracked by `StateManager`. */
export declare const StateKind: StateKindEnum;
export type StateKind = (typeof StateKind)[keyof typeof StateKind];
/** Checks whether `kind` belongs to the given state kind group (such as `RenderingStateKind`). */
export declare function isInStateKindGroup<T extends StateKindGroupEnum>(kind: StateKind, group: T): kind is T[keyof T] & StateKind;
/** Current state of a single `StateKind` */
export interface State<T = unknown> {
    kind: StateKind;
    value: T;
    isDefault: boolean;
}
/** Events emitted by StateProvider and `StateManager` when a tracked state changes. */
export declare const enum Events {
    STATE_CHANGED = "StateChanged"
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
