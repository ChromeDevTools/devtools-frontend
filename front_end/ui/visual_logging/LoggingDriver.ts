// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';

import {processForDebugging, processStartLoggingForDebugging} from './Debugging.js';
import {type ElementWithParent, getDomState, visibleOverlap} from './DomState.js';
import type {Loggable} from './Loggable.js';
import {getLoggingConfig} from './LoggingConfig.js';
import {logChange, logClick, logDrag, logHover, logImpressions, logKeyDown, logResize} from './LoggingEvents.js';
import {getLoggingState, getOrCreateLoggingState, type LoggingState} from './LoggingState.js';
import {
  getNonDomLoggable,
  getNonDomLoggables,
  hasNonDomLoggables,
  type LoggableRegistration,
  unregisterAllLoggables,
  unregisterLoggable,
  unregisterLoggables,
} from './NonDomState.js';

// How often process() runs is adaptive:
//
//   interval = max(min(PRECISION * t, MAX_PRECISION_INTERVAL), d / CPU_BUDGET, one frame)
//
// - t is the time since the last user interaction (click, keydown or change) or since
//   startLogging(). Impressions are sent in batches, so their logged time can be off by up to one
//   interval. PRECISION bounds this error relative to the time since the interaction, e.g. a panel
//   that loads in 1 s after a click is timed to about 10%.
// - MAX_PRECISION_INTERVAL caps the precision term, so an idle UI is processed no more often than
//   with the fixed interval used before.
// - d is the smoothed duration of the visibility pass in process(). CPU_BUDGET bounds the share of
//   the main thread that visual logging may use. On a large DOM this term can make the interval
//   longer than MAX_PRECISION_INTERVAL. That is intended: there visual logging already takes more
//   than CPU_BUDGET of the main thread with a 500 ms interval.
// - process() runs in a requestAnimationFrame callback, so at most once per frame.
const PRECISION = 0.1;
const MAX_PRECISION_INTERVAL = 500;
const CPU_BUDGET = 0.1;
// Weight of the latest process() duration in the smoothed duration.
const PROCESSING_DURATION_SMOOTHING = 0.2;
const KEYBOARD_LOG_INTERVAL = 3000;
const HOVER_LOG_INTERVAL = 1000;
const DRAG_LOG_INTERVAL = 1250;
const DRAG_REPORT_THRESHOLD = 50;
const CLICK_LOG_INTERVAL = 500;
const RESIZE_LOG_INTERVAL = 200;
const RESIZE_REPORT_THRESHOLD = 50;

const noOpThrottler = {
  schedule: async () => {},
} as unknown as Common.Throttler.Throttler;

interface ProcessingScheduler {
  schedule(process: () => Promise<void>): Promise<void>;
}

let lastInteractionTime = 0;
let smoothedProcessingDuration = 0;

export function processingInterval(now: number = performance.now()): number {
  const sinceInteraction = Math.max(now - lastInteractionTime, 0);
  return Math.max(Math.min(PRECISION * sinceInteraction, MAX_PRECISION_INTERVAL),
                  smoothedProcessingDuration / CPU_BUDGET);
}

function recordProcessingDuration(duration: number): void {
  // Start from the first sample rather than ramping up from 0, so that the first runs, which happen
  // while DevTools is still loading, stay within CPU_BUDGET too.
  if (smoothedProcessingDuration === 0) {
    smoothedProcessingDuration = duration;
    return;
  }
  smoothedProcessingDuration += PROCESSING_DURATION_SMOOTHING * (duration - smoothedProcessingDuration);
}

/**
 * Runs the latest scheduled process at most once per processingInterval(), measured from the start
 * of the previous run. Unlike Common.Throttler, the interval is computed when a run is scheduled,
 * and recomputed by reschedule() when it changes, e.g. after a user interaction.
 */
class AdaptiveScheduler implements ProcessingScheduler {
  #process: (() => Promise<void>)|null = null;
  #onProcessed: Array<() => void> = [];
  #timeout?: ReturnType<typeof setTimeout>;
  #running = false;
  #lastRunStart = -Infinity;

  schedule(process: () => Promise<void>): Promise<void> {
    this.#process = process;
    const {promise, resolve} = Promise.withResolvers<void>();
    this.#onProcessed.push(resolve);
    if (this.#timeout === undefined) {
      this.#arm();
    }
    return promise;
  }

  reschedule(): void {
    if (this.#timeout !== undefined) {
      this.#arm();
    }
  }

  cancel(): void {
    clearTimeout(this.#timeout);
    this.#timeout = undefined;
    this.#process = null;
    this.#resolve(this.#onProcessed);
    this.#onProcessed = [];
  }

  #arm(): void {
    clearTimeout(this.#timeout);
    this.#timeout = undefined;
    if (this.#running || !this.#process) {
      return;
    }
    const delay = Math.max(this.#lastRunStart + processingInterval() - performance.now(), 0);
    this.#timeout = setTimeout(() => void this.#run(), delay);
  }

  async #run(): Promise<void> {
    this.#timeout = undefined;
    const process = this.#process;
    const onProcessed = this.#onProcessed;
    this.#process = null;
    this.#onProcessed = [];
    this.#running = true;
    this.#lastRunStart = performance.now();
    try {
      await process?.();
    } catch (error) {
      console.error(error);
    } finally {
      this.#running = false;
      this.#resolve(onProcessed);
      this.#arm();
    }
  }

  #resolve(callbacks: Array<() => void>): void {
    for (const callback of callbacks) {
      callback();
    }
  }
}

let processingThrottler: ProcessingScheduler = noOpThrottler;
export let keyboardLogThrottler: Common.Throttler.Throttler = noOpThrottler;
let hoverLogThrottler = noOpThrottler;
let dragLogThrottler = noOpThrottler;
export let clickLogThrottler: Common.Throttler.Throttler = noOpThrottler;
export let resizeLogThrottler: Common.Throttler.Throttler = noOpThrottler;

let cachedLoggables: ElementWithParent[]|null = null;

function onMutation(): void {
  cachedLoggables = null;
  scheduleProcessing();
}

const mutationObserver = new MutationObserver(onMutation);
const resizeObserver = new ResizeObserver(onResizeOrIntersection);
const intersectionObserver = new IntersectionObserver(onResizeOrIntersection);
const documents: Document[] = [];
const pendingResize = new Map<Element, DOMRect>();
const pendingChange = new Set<Element>();

let observedRoots = new WeakSet<HTMLElement|ShadowRoot>();
let observeAbortController = new AbortController();
let cancelPendingProcess: (() => void)|undefined;

function observeMutations(roots: Array<HTMLElement|ShadowRoot>): void {
  for (const root of roots) {
    if (observedRoots.has(root)) {
      continue;
    }
    observedRoots.add(root);
    mutationObserver.observe(root, {attributes: true, childList: true, subtree: true});
    root.addEventListener('toggle', scheduleProcessing, {capture: true, signal: observeAbortController.signal});
  }
}

let logging = false;

export function isLogging(): boolean {
  return logging;
}

export function enableLogging(): void {
  logging = true;
}

/**
 * Records a user interaction (click, keydown or change). Shortly after one, impressions are processed
 * more often, see processingInterval().
 */
export function recordInteraction(): void {
  lastInteractionTime = performance.now();
  if (processingThrottler instanceof AdaptiveScheduler) {
    processingThrottler.reschedule();
  }
}

export async function startLogging(options?: {
  processingThrottler?: ProcessingScheduler,
  keyboardLogThrottler?: Common.Throttler.Throttler,
  hoverLogThrottler?: Common.Throttler.Throttler,
  dragLogThrottler?: Common.Throttler.Throttler,
  clickLogThrottler?: Common.Throttler.Throttler,
  resizeLogThrottler?: Common.Throttler.Throttler,
}): Promise<void> {
  logging = true;
  processingThrottler = options?.processingThrottler || new AdaptiveScheduler();
  lastInteractionTime = performance.now();
  smoothedProcessingDuration = 0;
  keyboardLogThrottler = options?.keyboardLogThrottler || new Common.Throttler.Throttler(KEYBOARD_LOG_INTERVAL);
  hoverLogThrottler = options?.hoverLogThrottler || new Common.Throttler.Throttler(HOVER_LOG_INTERVAL);
  dragLogThrottler = options?.dragLogThrottler || new Common.Throttler.Throttler(DRAG_LOG_INTERVAL);
  clickLogThrottler = options?.clickLogThrottler || new Common.Throttler.Throttler(CLICK_LOG_INTERVAL);
  resizeLogThrottler = options?.resizeLogThrottler || new Common.Throttler.Throttler(RESIZE_LOG_INTERVAL);
  processStartLoggingForDebugging();
  await addDocument(document);
}

export async function addDocument(document: Document): Promise<void> {
  documents.push(document);
  cachedLoggables = null;
  observeMutations([document.body]);
  if (['interactive', 'complete'].includes(document.readyState)) {
    await process();
  }
  document.addEventListener('visibilitychange', scheduleProcessing);
  document.addEventListener('scroll', scheduleProcessing);
  const resizeListener = (): void => {
    viewportRects.delete(document);
    scheduleProcessing();
  };
  document.defaultView?.addEventListener('resize', resizeListener);
  resizeListeners.set(document, resizeListener);
}

export async function stopLogging(): Promise<void> {
  await keyboardLogThrottler.schedule(async () => {}, Common.Throttler.Scheduling.AS_SOON_AS_POSSIBLE);
  logging = false;
  unregisterAllLoggables();
  for (const document of documents) {
    document.removeEventListener('visibilitychange', scheduleProcessing);
    document.removeEventListener('scroll', scheduleProcessing);
    const resizeListener = resizeListeners.get(document);
    if (resizeListener) {
      document.defaultView?.removeEventListener('resize', resizeListener);
      resizeListeners.delete(document);
    }
  }
  mutationObserver.disconnect();
  observeAbortController.abort();
  observeAbortController = new AbortController();
  observedRoots = new WeakSet();
  cachedLoggables = null;
  resizeObserver.disconnect();
  intersectionObserver.disconnect();
  documents.length = 0;
  viewportRects = new WeakMap();
  resizeListeners = new WeakMap();
  cancelPendingProcess?.();
  if (processingThrottler instanceof AdaptiveScheduler) {
    processingThrottler.cancel();
  }
  processingThrottler = noOpThrottler;
  pendingResize.clear();
  pendingChange.clear();
  pendingNonDomImpressions = new WeakMap();
}

let pendingNonDomImpressions = new WeakMap<Loggable, Promise<void>>();

export function flushPendingNonDomLoggable(loggable: Loggable): Promise<void>|null {
  if (!logging) {
    return null;
  }
  const existing = pendingNonDomImpressions.get(loggable);
  if (existing) {
    return existing;
  }
  if (getLoggingState(loggable)) {
    return null;
  }
  const chain: LoggableRegistration[] = [];
  let current: Loggable|undefined = loggable;
  while (current && !getLoggingState(current)) {
    const registration = getNonDomLoggable(current);
    if (!registration) {
      return null;
    }
    chain.unshift(registration);
    current = registration.parent;
  }
  if (!chain.length) {
    return null;
  }
  if (current && !getLoggingState(current)?.impressionLogged) {
    return null;
  }
  const parentFlush = current ? pendingNonDomImpressions.get(current) : undefined;
  const loggables: Loggable[] = [];
  for (const registration of chain) {
    unregisterLoggable(registration.loggable);
    const loggingState = getOrCreateLoggingState(registration.loggable, registration.config, registration.parent);
    if (loggingState.impressionLogged) {
      continue;
    }
    if (registration.size) {
      loggingState.size = registration.size;
    }
    processForDebugging(registration.loggable);
    loggingState.impressionLogged = true;
    loggables.push(registration.loggable);
  }
  if (!loggables.length) {
    return null;
  }
  const promise = (async () => {
                    await parentFlush;
                    await flushPendingInteractions();
                    flushPendingChangeEvents();
                    if (!logging) {
                      return;
                    }
                    await logImpressions(loggables);
                  })().finally(() => {
    for (const item of loggables) {
      pendingNonDomImpressions.delete(item);
    }
  });
  for (const item of loggables) {
    pendingNonDomImpressions.set(item, promise);
  }
  return promise;
}

async function yieldToInteractions(): Promise<void> {
  while (clickLogThrottler.process) {
    await clickLogThrottler.processCompleted;
  }
  await yieldToKeyDowns();
}

async function yieldToKeyDowns(): Promise<void> {
  while (keyboardLogThrottler.process) {
    await keyboardLogThrottler.processCompleted;
  }
}

// Runs the pending log of `throttler` now rather than after its delay, and waits for it.
async function flush(throttler: Common.Throttler.Throttler): Promise<void> {
  const pending = throttler.process;
  if (pending) {
    await throttler.schedule(pending, Common.Throttler.Scheduling.AS_SOON_AS_POSSIBLE);
  }
  while (throttler.process) {
    await throttler.processCompleted;
  }
}

// Clicks and resizes are logged CLICK_LOG_INTERVAL and RESIZE_LOG_INTERVAL ms after they happen.
// When there are impressions to log, send pending clicks and resizes right away instead, so that they
// are still logged before the impressions they caused, and the impressions are not held back by the
// delays. A panel switch usually resizes tracked split widgets and toolbars.
// Trade-off: the click delay also merges the click of a double click into one double click event. If
// the first click of a double click changes the DOM, the two are now logged as a click and a double
// click.
async function flushPendingInteractions(): Promise<void> {
  await flush(clickLogThrottler);
  await yieldToKeyDowns();
  await flush(resizeLogThrottler);
}

function flushPendingChangeEvents(): void {
  for (const element of pendingChange) {
    logPendingChange(element);
  }
}

export function scheduleProcessing(): void {
  if (!processingThrottler) {
    return;
  }
  void processingThrottler.schedule(() => new Promise<void>((resolve, reject) => {
                                      let rafId: number|undefined;
                                      let timeoutId: ReturnType<typeof setTimeout>|undefined;
                                      const cancel = (): void => {
                                        if (rafId !== undefined) {
                                          window.cancelAnimationFrame(rafId);
                                          rafId = undefined;
                                        }
                                        if (timeoutId !== undefined) {
                                          clearTimeout(timeoutId);
                                          timeoutId = undefined;
                                        }
                                        if (cancelPendingProcess === cancel) {
                                          cancelPendingProcess = undefined;
                                        }
                                        resolve();
                                      };
                                      cancelPendingProcess = cancel;
                                      rafId = window.requestAnimationFrame(() => {
                                        rafId = undefined;
                                        timeoutId = setTimeout(() => {
                                          timeoutId = undefined;
                                          if (cancelPendingProcess === cancel) {
                                            cancelPendingProcess = undefined;
                                          }
                                          if (!logging) {
                                            resolve();
                                            return;
                                          }
                                          process(/* forceDomScan= */ false).then(resolve, reject);
                                        }, 0);
                                      });
                                    }));
}

let viewportRects = new WeakMap<Document, DOMRect>();
let resizeListeners = new WeakMap<Document, () => void>();
const viewportRectFor = (element: Element): DOMRect => {
  const ownerDocument = element.ownerDocument;
  const viewportRect = viewportRects.get(ownerDocument) ||
      new DOMRect(0, 0, ownerDocument.defaultView?.innerWidth || 0, ownerDocument.defaultView?.innerHeight || 0);
  viewportRects.set(ownerDocument, viewportRect);
  return viewportRect;
};

export async function process(forceDomScan = true): Promise<void> {
  if (document.hidden) {
    return;
  }
  const startTime = performance.now();
  if (forceDomScan || !cachedLoggables || mutationObserver.takeRecords().length > 0) {
    const {loggables, shadowRoots} = getDomState(documents);
    cachedLoggables = loggables;
    observeMutations(shadowRoots);
  }
  const loggables = cachedLoggables;
  const visibleLoggables: Loggable[] = [];
  const nonDomRoots: Array<Loggable|undefined> = [undefined];

  for (const {element, parent} of loggables) {
    const loggingState = getOrCreateLoggingState(element, getLoggingConfig(element), parent);
    if (!loggingState.impressionLogged) {
      const visibleSelectOption = element.tagName === 'OPTION' && loggingState.parent?.selectOpen;
      if (visibleSelectOption || !parent || loggingState.parent?.impressionLogged) {
        const overlap = visibleOverlap(element, viewportRectFor(element));
        const visible = overlap && element.checkVisibility({checkVisibilityCSS: true});
        if (visible || visibleSelectOption) {
          if (overlap) {
            loggingState.size = overlap;
          }
          visibleLoggables.push(element);
          loggingState.impressionLogged = true;
        }
      }
    }
    if (loggingState.impressionLogged && hasNonDomLoggables(element)) {
      nonDomRoots.push(element);
    }
    if (!loggingState.processed) {
      const clickLikeHandler = (doubleClick: boolean) => (e: Event) => {
        const loggable = e.currentTarget as Element;
        recordInteraction();
        maybeCancelDrag(e);
        logClick(clickLogThrottler)(loggable, e, {doubleClick});
      };
      if (loggingState.config.track?.click) {
        element.addEventListener('click', clickLikeHandler(false), {capture: true});
        element.addEventListener('auxclick', clickLikeHandler(false), {capture: true});
        element.addEventListener('contextmenu', clickLikeHandler(false), {capture: true});
      }
      if (loggingState.config.track?.dblclick) {
        element.addEventListener('dblclick', clickLikeHandler(true), {capture: true});
      }
      const trackHover = loggingState.config.track?.hover;
      if (trackHover) {
        element.addEventListener('mouseover', logHover(hoverLogThrottler), {capture: true});
        element.addEventListener(
            'mouseout',
            () => hoverLogThrottler.schedule(cancelLogging, Common.Throttler.Scheduling.AS_SOON_AS_POSSIBLE),
            {capture: true});
      }
      const trackDrag = loggingState.config.track?.drag;
      if (trackDrag) {
        element.addEventListener('pointerdown', onDragStart, {capture: true});
        document.addEventListener('pointerup', maybeCancelDrag, {capture: true});
        document.addEventListener('dragend', maybeCancelDrag, {capture: true});
      }
      if (loggingState.config.track?.change) {
        element.addEventListener('input', (event: Event) => {
          if (!(event instanceof InputEvent)) {
            return;
          }
          recordInteraction();
          if (loggingState.pendingChangeContext && loggingState.pendingChangeContext !== event.inputType) {
            void logPendingChange(element);
          }
          loggingState.pendingChangeContext = event.inputType;
          pendingChange.add(element);
        }, {capture: true});
        element.addEventListener('change', (event: Event) => {
          recordInteraction();
          const target = event?.target ?? element;
          if (['checkbox', 'radio'].includes((target as HTMLInputElement).type)) {
            loggingState.pendingChangeContext = (target as HTMLInputElement).checked ? 'on' : 'off';
          }
          logPendingChange(element);
        }, {capture: true});
        element.addEventListener('focusout', () => {
          if (loggingState.pendingChangeContext) {
            void logPendingChange(element);
          }
        }, {capture: true});
      }
      const trackKeyDown = loggingState.config.track?.keydown;
      if (trackKeyDown) {
        element.addEventListener('keydown', e => {
          recordInteraction();
          void logKeyDown(keyboardLogThrottler)(e.currentTarget, e);
        }, {capture: true});
      }
      if (loggingState.config.track?.resize) {
        resizeObserver.observe(element);
        intersectionObserver.observe(element);
      }
      if (element.tagName === 'SELECT') {
        const onSelectOpen = (e: Event): void => {
          recordInteraction();
          void logClick(clickLogThrottler)(element, e);
          if (loggingState.selectOpen) {
            return;
          }
          loggingState.selectOpen = true;
          void scheduleProcessing();
        };
        element.addEventListener('click', onSelectOpen, {capture: true});
        // Based on MenuListSelectType::ShouldOpenPopupForKey{Down,Press}Event
        element.addEventListener('keydown', event => {
          const e = event as KeyboardEvent;
          if ((Host.Platform.isMac() || e.altKey) && (e.code === 'ArrowDown' || e.code === 'ArrowUp') ||
              (!e.altKey && !e.ctrlKey && e.code === 'F4')) {
            onSelectOpen(event);
          }
        }, {capture: true});
        element.addEventListener('keypress', event => {
          const e = event as KeyboardEvent;
          if (e.key === ' ' || !Host.Platform.isMac() && e.key === '\r') {
            onSelectOpen(event);
          }
        }, {capture: true});
        element.addEventListener('change', e => {
          recordInteraction();
          for (const option of (element as HTMLSelectElement).selectedOptions) {
            if (getLoggingState(option)?.config.track?.click) {
              void logClick(clickLogThrottler)(option, e);
            }
          }
        }, {capture: true});
      }
      loggingState.processed = true;
    }
    processForDebugging(element);
  }
  for (let i = 0; i < nonDomRoots.length; ++i) {
    const root = nonDomRoots[i];
    for (const {loggable, config, parent, size} of getNonDomLoggables(root)) {
      const loggingState = getOrCreateLoggingState(loggable, config, parent);
      if (loggingState.impressionLogged) {
        continue;
      }
      if (size) {
        loggingState.size = size;
      }
      processForDebugging(loggable);
      visibleLoggables.push(loggable);
      loggingState.impressionLogged = true;
      if (hasNonDomLoggables(loggable)) {
        nonDomRoots.push(loggable);
      }
    }
    // No need to track loggable as soon as we've logged the impression
    // We can still log interaction events with a handle to a loggable
    unregisterLoggables(root);
  }
  // The rest of process() mostly waits for pending interaction logs, which can take seconds and
  // uses no main thread time, so only the work above counts towards CPU_BUDGET.
  recordProcessingDuration(performance.now() - startTime);
  if (visibleLoggables.length) {
    await flushPendingInteractions();
    flushPendingChangeEvents();
    await logImpressions(visibleLoggables);
  }
  Host.userMetrics.visualLoggingProcessingDone(performance.now() - startTime);
}

function logPendingChange(element: Element): void {
  const loggingState = getLoggingState(element);
  if (!loggingState) {
    return;
  }
  void logChange(element);
  delete loggingState.pendingChangeContext;
  pendingChange.delete(element);
}

async function cancelLogging(): Promise<void> {
}

let dragStartX = 0, dragStartY = 0;

function onDragStart(event: Event): void {
  if (!(event instanceof MouseEvent)) {
    return;
  }
  dragStartX = event.screenX;
  dragStartY = event.screenY;
  void logDrag(dragLogThrottler)(event);
}

function maybeCancelDrag(event: Event): void {
  if (!(event instanceof MouseEvent)) {
    return;
  }
  if (Math.abs(event.screenX - dragStartX) >= DRAG_REPORT_THRESHOLD ||
      Math.abs(event.screenY - dragStartY) >= DRAG_REPORT_THRESHOLD) {
    return;
  }
  void dragLogThrottler.schedule(cancelLogging, Common.Throttler.Scheduling.AS_SOON_AS_POSSIBLE);
}

function isAncestorOf(state1: LoggingState|null, state2: LoggingState|null): boolean {
  while (state2) {
    if (state2 === state1) {
      return true;
    }
    state2 = state2.parent;
  }
  return false;
}

async function onResizeOrIntersection(entries: ResizeObserverEntry[]|IntersectionObserverEntry[]): Promise<void> {
  for (const entry of entries) {
    const element = entry.target;
    const loggingState = getLoggingState(element);
    const overlap = visibleOverlap(element, viewportRectFor(element)) || new DOMRect(0, 0, 0, 0);
    if (!loggingState?.size) {
      continue;
    }
    const resizeToOrFromZero =
        overlap.width * overlap.height * loggingState.size.width * loggingState.size.height === 0;

    let suppressedByParentResize = false;
    for (const [pendingElement, overlap] of pendingResize.entries()) {
      if (pendingElement === element) {
        continue;
      }
      const pendingState = getLoggingState(pendingElement);
      const pendingResizeToOrFromZero =
          overlap.width * overlap.height * (pendingState?.size?.width || 0) * (pendingState?.size?.height || 0) === 0;
      if (isAncestorOf(pendingState, loggingState) && resizeToOrFromZero && pendingResizeToOrFromZero) {
        suppressedByParentResize = true;
        break;
      }
      if (isAncestorOf(loggingState, pendingState) && resizeToOrFromZero && pendingResizeToOrFromZero) {
        pendingResize.delete(pendingElement);
      }
    }
    if (suppressedByParentResize) {
      continue;
    }
    pendingResize.set(element, overlap);
    void resizeLogThrottler.schedule(async () => {
      if (pendingResize.size) {
        await yieldToInteractions();
        flushPendingChangeEvents();
      }
      for (const [element, overlap] of pendingResize.entries()) {
        const loggingState = getLoggingState(element);
        if (!loggingState) {
          continue;
        }
        if (Math.abs(overlap.width - loggingState.size.width) >= RESIZE_REPORT_THRESHOLD ||
            Math.abs(overlap.height - loggingState.size.height) >= RESIZE_REPORT_THRESHOLD) {
          logResize(element, overlap);
        }
      }
      pendingResize.clear();
    }, Common.Throttler.Scheduling.DELAYED);
  }
}
