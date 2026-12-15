// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

export interface CoordinatorCallback<T> {
  (): T|PromiseLike<T>;
}

class WorkItem<T> {
  readonly promise: Promise<T>;
  readonly trigger: () => void;
  readonly cancel: (e: Error) => void;
  readonly label: string;
  handler: CoordinatorCallback<T>;

  constructor(label: string, handler: CoordinatorCallback<T>) {
    const {promise, resolve, reject} = Promise.withResolvers<T>();
    this.promise = promise;
    this.trigger = () => {
      void Promise.resolve().then(() => this.handler()).then(resolve, reject);
    };
    this.cancel = reject;
    this.label = label;
    this.handler = handler;
  }
}

const enum ACTION {
  READ = 'read',
  WRITE = 'write',
}

class RenderCoordinatorQueueEmptyEvent extends Event {
  static readonly eventName = 'renderqueueempty';
  constructor() {
    super(RenderCoordinatorQueueEmptyEvent.eventName);
  }
}

const UNNAMED_READ = 'Unnamed read';
const UNNAMED_WRITE = 'Unnamed write';
const DEADLOCK_TIMEOUT = 1500;

let pendingReaders: Array<WorkItem<unknown>> = [];
let pendingWriters: Array<WorkItem<unknown>> = [];
let scheduledWorkId = 0;

function hasPendingWork(): boolean {
  return pendingReaders.length + pendingWriters.length !== 0;
}

export function done(options?: {waitForWork: boolean}): Promise<void> {
  if (!hasPendingWork() && !options?.waitForWork) {
    return Promise.resolve();
  }
  return new Promise(
      resolve => window.addEventListener(RenderCoordinatorQueueEmptyEvent.eventName, () => resolve(), {once: true}));
}

/**
 * Schedules a 'read' job which is being executed within an animation frame
 * before all 'write' jobs. If multiple jobs are scheduled with the same
 * non-empty label, only the latest callback would be executed. Such
 * invocations would return the same promise that will resolve to the value of
 * the latest callback.
 */
export async function read<T>(callback: CoordinatorCallback<T>): Promise<T>;
export async function read<T>(label: string, callback: CoordinatorCallback<T>): Promise<T>;
export async function read<T>(
    labelOrCallback: CoordinatorCallback<T>|string, callback?: CoordinatorCallback<T>): Promise<T> {
  if (typeof labelOrCallback === 'string') {
    if (!callback) {
      throw new Error('Read called with label but no callback');
    }
    return await enqueueHandler(ACTION.READ, labelOrCallback, callback);
  }

  return await enqueueHandler(ACTION.READ, UNNAMED_READ, labelOrCallback);
}

/**
 * Schedules a 'write' job which is being executed within an animation frame
 * after all 'read' jobs. If multiple jobs are scheduled with
 * the same non-empty label, only the latest callback would be executed. Such
 * invocations would return the same promise that will resolve when the latest callback is run.
 */
export async function write<T>(callback: CoordinatorCallback<T>): Promise<T>;
export async function write<T>(label: string, callback: CoordinatorCallback<T>): Promise<T>;
export async function write<T>(
    labelOrCallback: CoordinatorCallback<T>|string, callback?: CoordinatorCallback<T>): Promise<T> {
  if (typeof labelOrCallback === 'string') {
    if (!callback) {
      throw new Error('Write called with label but no callback');
    }
    return await enqueueHandler(ACTION.WRITE, labelOrCallback, callback);
  }

  return await enqueueHandler(ACTION.WRITE, UNNAMED_WRITE, labelOrCallback);
}

function enqueueHandler<T>(action: ACTION, label: string, callback: CoordinatorCallback<T>): Promise<T> {
  const hasName = ![UNNAMED_READ, UNNAMED_WRITE].includes(label);
  label = `${action === ACTION.READ ? '[Read]' : '[Write]'}: ${label}`;

  let workItems = null;
  switch (action) {
    case ACTION.READ:
      workItems = pendingReaders;
      break;

    case ACTION.WRITE:
      workItems = pendingWriters;
      break;

    default:
      throw new Error(`Unknown action: ${action}`);
  }

  let workItem = hasName ? workItems.find(w => w.label === label) as WorkItem<T>| undefined : undefined;
  if (!workItem) {
    workItem = new WorkItem<T>(label, callback);
    workItems.push(workItem);
  } else {
    // We are always using the latest handler, so that we don't end up with a
    // stale results. We are reusing the promise to avoid blocking the first invocation, when
    // it is being "overridden" by another one.
    workItem.handler = callback;
  }

  scheduleWork();
  return workItem.promise;
}

/**
 * Races pending reader or writer work items against `DEADLOCK_TIMEOUT`, always
 * cancelling the timer and settling the timeout promise so tests using fake
 * timers do not leak pending promises during teardown.
 */
async function raceWithDeadlockTimeout(items: Array<WorkItem<unknown>>, errorMessage: string): Promise<void> {
  if (items.length === 0) {
    return;
  }
  const {promise: timeoutPromise, resolve: resolveTimeout, reject: rejectTimeout} = Promise.withResolvers<void>();
  // Capture the active clearTimeout alongside setTimeout so cleanup still targets the matching
  // timer realm if fake timers are restored before this frame settles.
  const clearDeadlockTimeout = window.clearTimeout;
  const timeoutId = window.setTimeout(() => rejectTimeout(new Error(errorMessage)), DEADLOCK_TIMEOUT);
  try {
    await Promise.race([
      Promise.all(items.map(item => item.promise)),
      timeoutPromise,
    ]);
  } finally {
    clearDeadlockTimeout.call(window, timeoutId);
    resolveTimeout();
  }
}

function scheduleWork(): void {
  if (scheduledWorkId !== 0) {
    return;
  }

  scheduledWorkId = requestAnimationFrame(async () => {
    if (!hasPendingWork()) {
      // All pending work has completed.
      window.dispatchEvent(new RenderCoordinatorQueueEmptyEvent());
      scheduledWorkId = 0;
      return;
    }

    const readers = pendingReaders;
    pendingReaders = [];
    const writers = pendingWriters;
    pendingWriters = [];

    // Start with all the readers and allow them
    // to proceed together.
    for (const reader of readers) {
      reader.trigger();
    }

    // Wait for them all to be done.
    try {
      await raceWithDeadlockTimeout(readers, `Readers took over ${DEADLOCK_TIMEOUT}ms. Possible deadlock?`);
    } catch (err) {
      rejectAll(readers, err);
    }

    // Next do all the writers as a block.
    for (const writer of writers) {
      writer.trigger();
    }

    // And wait for them to be done, too.
    try {
      await raceWithDeadlockTimeout(writers, `Writers took over ${DEADLOCK_TIMEOUT}ms. Possible deadlock?`);
    } catch (err) {
      rejectAll(writers, err);
    }

    // Since there may have been more work requested in
    // the callback of a reader / writer, we attempt to schedule
    // it at this point.
    scheduledWorkId = 0;
    scheduleWork();
  });
}

function rejectAll(handlers: Array<WorkItem<unknown>>, error: Error): void {
  for (const handler of handlers) {
    handler.cancel(error);
  }
}
