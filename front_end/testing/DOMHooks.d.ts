import type * as Foundation from '../foundation/foundation.js';
export declare function setTestUniverseForWidgets(universe: Foundation.Universe.Universe): void;
/**
 * Completely cleans out the test DOM to ensure it's empty for the next test run.
 * This is run automatically between tests - you should not be manually calling this yourself.
 **/
export declare const cleanTestDOM: (testName?: string) => void;
/**
 * Remembers the state of the shared document that emptying the test container
 * does not reset. Call this once the document is ready for the test.
 *
 * This first resets the state that the harness owns, so that the snapshot never
 * has it. `restoreGlobalDOMStateAfterTest()` resets that state before it
 * compares, and would otherwise report it as lost.
 **/
export declare const snapshotGlobalDOMState: () => void;
/**
 * Puts the shared document back into the state that `snapshotGlobalDOMState()`
 * remembered, leaving unchanged elements and style sheets alone so style sheets
 * are not loaded or parsed again.
 *
 * @returns a description of each change that the test left behind.
 **/
export declare const restoreGlobalDOMStateAfterTest: () => string[];
/**
 * Sets up the DOM for testing,
 * If not clean logs an error and cleans itself
 **/
export declare const setupTestDOM: () => Promise<void>;
