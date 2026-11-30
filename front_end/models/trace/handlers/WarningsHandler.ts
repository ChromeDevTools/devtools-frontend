// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Platform from '../../../core/platform/platform.js';
import * as Helpers from '../helpers/helpers.js';
import * as Types from '../types/types.js';

import {data as rendererData} from './RendererHandler.js';
import type {HandlerName} from './types.js';
import {data as userInteractionsHandlerData} from './UserInteractionsHandler.js';
import {data as workersData} from './WorkersHandler.js';

export interface WarningsData {
  // Tracks warnings keyed by the event.
  perEvent: WeakMap<Types.Events.Event, Warning[]>;
  // The same data in reverse: for each type of warning, track the events.
  // Useful if we need to enumerate events by type of issue
  perWarning: Map<Warning, Types.Events.Event[]>;
}

export type Warning = 'LONG_TASK'|'IDLE_CALLBACK_OVER_TIME'|'FORCED_REFLOW'|'LONG_INTERACTION';

let warningsPerEvent: WarningsData['perEvent'] = new WeakMap();
let eventsPerWarning: WarningsData['perWarning'] = new Map();

/**
 * Tracks events containing long running tasks. These are compared later against the worker thread pool to filter out long tasks from worker threads.
 */
let longTaskEvents: Types.Events.Event[] = [];

export const FORCED_REFLOW_THRESHOLD: Types.Timing.Micro = Helpers.Timing.milliToMicro(Types.Timing.Milli(30));

export const LONG_MAIN_THREAD_TASK_THRESHOLD: Types.Timing.Micro = Helpers.Timing.milliToMicro(Types.Timing.Milli(50));

export function reset(): void {
  warningsPerEvent = new WeakMap();
  eventsPerWarning = new Map();
  longTaskEvents = [];
}

function storeWarning(event: Types.Events.Event, warning: Warning): void {
  const existingWarnings = Platform.MapUtilities.getWithDefault(warningsPerEvent, event, () => []);
  existingWarnings.push(warning);
  warningsPerEvent.set(event, existingWarnings);

  const existingEvents = Platform.MapUtilities.getWithDefault(eventsPerWarning, warning, () => []);
  existingEvents.push(event);
  eventsPerWarning.set(warning, existingEvents);
}

export function handleEvent(event: Types.Events.Event): void {
  if (event.name === Types.Events.Name.RUN_TASK) {
    const {duration} = Helpers.Timing.eventTimingsMicroSeconds(event);
    if (duration > LONG_MAIN_THREAD_TASK_THRESHOLD) {
      longTaskEvents.push(event);
    }
    return;
  }

  if (Types.Events.isFireIdleCallback(event)) {
    const {duration} = Helpers.Timing.eventTimingsMilliSeconds(event);
    if (duration > event.args.data.allottedMilliseconds) {
      storeWarning(event, 'IDLE_CALLBACK_OVER_TIME');
    }
    return;
  }
}

/**
 * Reflows* are added a warning to if:
 * 1. They are forced/sync, meaning they have a same-thread JS execution
 *    ancestor in the Renderer event tree.
 * 2. Their combined duration within an enclosing top-level task meets or
 *    exceeds `FORCED_REFLOW_THRESHOLD`.
 * - *Reflow: The style recalculation and layout steps in a render task.
 */
function storeForcedReflowWarnings(): void {
  const {processes, entryToNode} = rendererData();
  for (const process of processes.values()) {
    for (const thread of process.threads.values()) {
      const reflowsByTaskRoot = new Map<Helpers.TreeHelpers.TraceEntryNode, Types.Events.Event[]>();
      for (const entry of thread.entries) {
        if (entry.name !== Types.Events.Name.LAYOUT && entry.name !== Types.Events.Name.RECALC_STYLE) {
          continue;
        }
        const node = entryToNode.get(entry);
        if (!node) {
          continue;
        }
        let hasJSAncestor = false;
        let root = node;
        let cursor = node.parent;
        while (cursor) {
          if (Types.Events.isProfileCall(cursor.entry) || Types.Events.isJSInvocationEvent(cursor.entry)) {
            hasJSAncestor = true;
          }
          root = cursor;
          cursor = cursor.parent;
        }
        if (!hasJSAncestor) {
          continue;
        }
        Platform.MapUtilities.getWithDefault(reflowsByTaskRoot, root, () => []).push(entry);
      }

      for (const reflowEvents of reflowsByTaskRoot.values()) {
        const totalTime = reflowEvents.reduce((time, event) => time + (event.dur || 0), 0);
        if (totalTime >= FORCED_REFLOW_THRESHOLD) {
          reflowEvents.forEach(reflowEvent => storeWarning(reflowEvent, 'FORCED_REFLOW'));
        }
      }
    }
  }
}

export function deps(): HandlerName[] {
  return ['Renderer', 'UserInteractions', 'Workers'];
}

export async function finalize(): Promise<void> {
  storeForcedReflowWarnings();

  // These events do exist on the UserInteractionsHandler, but we also put
  // them into the WarningsHandler so that the warnings handler can be the
  // source of truth and the way to look up all warnings for a given event.
  // Otherwise, we would have to look up warnings across multiple handlers for
  // a given event, which will start to get messy very quickly.
  const longInteractions = userInteractionsHandlerData().interactionsOverThreshold;
  for (const interaction of longInteractions) {
    storeWarning(interaction, 'LONG_INTERACTION');
  }

  for (const event of longTaskEvents) {
    if (!(event.tid, workersData().workerIdByThread.has(event.tid))) {
      storeWarning(event, 'LONG_TASK');
    }
  }
  longTaskEvents.length = 0;
}

export function data(): WarningsData {
  return {
    perEvent: warningsPerEvent,
    perWarning: eventsPerWarning,
  };
}
