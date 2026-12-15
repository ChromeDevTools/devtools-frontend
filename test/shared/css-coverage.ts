// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as fs from 'node:fs';
import * as path from 'node:path';
import postcss, {type ChildNode} from 'postcss';
import type * as puppeteer from 'puppeteer-core';

import {CHECKOUT_ROOT, GEN_DIR} from '../conductor/paths.js';

export const UNIT_COVERAGE_FILENAME = 'css-coverage-unit.json';
export const E2E_COVERAGE_FILENAME = 'css-coverage-e2e.json';

export type CssCoverageSuite = 'unit'|'e2e';

export interface CssCoverageRange {
  start: number;
  end: number;
  usedInUnitTest: boolean;
  usedInScreenshotTest: boolean;
  usedInE2eTest: boolean;
  ruleHeader: string;
}

export interface CssCoverageEntry {
  url?: string;
  ranges: CssCoverageRange[];
  text: string;
}

export interface CssCoverageSessionEvents {
  'CSS.styleSheetAdded': puppeteer.Protocol.CSS.StyleSheetAddedEvent;
}

export interface CssCoverageSession {
  readonly detached: boolean;
  on<K extends keyof CssCoverageSessionEvents>(event: K,
                                               listener: (event: CssCoverageSessionEvents[K]) => void): unknown;
  send(method: 'DOM.enable'|'CSS.enable'|'CSS.startRuleUsageTracking'): Promise<unknown>;
  send(method: 'CSS.getStyleSheetText', params: puppeteer.Protocol.CSS.GetStyleSheetTextRequest):
      Promise<puppeteer.Protocol.CSS.GetStyleSheetTextResponse>;
  send(method: 'CSS.takeCoverageDelta'): Promise<puppeteer.Protocol.CSS.TakeCoverageDeltaResponse>;
  send(method: 'CSS.stopRuleUsageTracking'): Promise<puppeteer.Protocol.CSS.StopRuleUsageTrackingResponse>;
  detach(): Promise<void>;
}

type RecordedRangeUsage = Omit<CssCoverageRange, 'ruleHeader'>;

interface InternalEntry {
  url?: string;
  text: string|null;
  cdpRanges: Map<string, RecordedRangeUsage>;
  textFetchStarted: boolean;
}

interface SessionState {
  styleSheetsById: Map<string, InternalEntry>;
  pendingTextFetches: Set<Promise<void>>;
  /**
   * True when a non-screenshot `collectDelta()` drained matched rules from
   * Blink's `StyleRuleUsageTracker`, so the next `collectScreenshotCoverage()`
   * must restart tracking to re-credit persistent stylesheets.
   */
  needsRestartForScreenshot: boolean;
}

// Conditional/grouping at-rules whose child style rules Blink tracks;
// @keyframes is intentionally omitted because Blink does not report keyframe usage.
const TRACKED_CONTAINER_AT_RULES = new Set([
  'container',
  'layer',
  'media',
  'navigation',
  'scope',
  'starting-style',
  'supports',
]);

function isTrackedNestedRule(node: ChildNode): boolean {
  return node.type === 'rule' ||
      (node.type === 'atrule' && TRACKED_CONTAINER_AT_RULES.has(node.name.toLowerCase()) && node.nodes !== undefined);
}

export function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Extracts the rule header from `text.slice(start, end)` by discarding
 * everything from the first `{` onwards and trimming whitespace.
 * Returns `''` for headerless `CSSNestedDeclarations` blocks (which contain no `{`).
 */
export function extractRuleHeader(text: string, start: number, end: number): string {
  const braceIndex = text.indexOf('{', start);
  return braceIndex === -1 || braceIndex >= end ? '' : text.slice(start, braceIndex).trim();
}

/**
 * Parses `text` with PostCSS and returns `[start, end)` ranges for every
 * CSS style rule, nested rule, `CSSNestedDeclarations` block, and tracked
 * conditional at-rule, matching Blink's `InspectorStyleSheet::BuildObjectForRuleUsage`.
 */
export function extractRuleRangesFromCss(text: string): Array<{start: number, end: number}> {
  if (!text) {
    return [];
  }
  let root;
  try {
    root = postcss.parse(text);
  } catch {
    return [];
  }

  const ranges: Array<{start: number, end: number}> = [];

  function visitContainerChildren(children: ChildNode[], collectLooseDeclarations: boolean): void {
    let declRunStart: number|null = null;
    let declRunEnd: number|null = null;
    const flushDeclRun = () => {
      if (declRunStart !== null && declRunEnd !== null && declRunEnd > declRunStart) {
        ranges.push({start: declRunStart, end: declRunEnd});
      }
      declRunStart = null;
      declRunEnd = null;
    };

    for (const child of children) {
      if (child.type === 'comment') {
        continue;
      }
      if (child.type === 'decl') {
        if (collectLooseDeclarations && child.source?.start?.offset !== undefined &&
            child.source?.end?.offset !== undefined) {
          declRunStart ??= child.source.start.offset;
          declRunEnd = child.source.end.offset;
        }
        continue;
      }
      flushDeclRun();
      visitNode(child);
    }
    flushDeclRun();
  }

  function visitNode(node: ChildNode): void {
    if (node.type === 'atrule') {
      if (!TRACKED_CONTAINER_AT_RULES.has(node.name.toLowerCase()) || node.nodes === undefined) {
        return;
      }
      const start = node.source?.start?.offset;
      const braceIndex = start !== undefined ? text.indexOf('{', start) : -1;
      if (start !== undefined && braceIndex !== -1) {
        ranges.push({start, end: braceIndex + 1});
      }
      visitContainerChildren(node.nodes, /* collectLooseDeclarations= */ true);
      return;
    }

    if (node.type !== 'rule') {
      return;
    }
    const start = node.source?.start?.offset;
    const end = node.source?.end?.offset;
    if (start === undefined || end === undefined || end <= start) {
      return;
    }

    const children = node.nodes ?? [];
    const firstNestedIdx = children.findIndex(isTrackedNestedRule);
    if (firstNestedIdx === -1) {
      ranges.push({start, end});
      return;
    }

    let lastLeadingDeclEnd: number|undefined;
    for (let i = 0; i < firstNestedIdx; i++) {
      if (children[i].type === 'decl') {
        lastLeadingDeclEnd = children[i].source?.end?.offset;
      }
    }
    const braceIndex = lastLeadingDeclEnd === undefined ? text.indexOf('{', start) : -1;
    ranges.push({start, end: lastLeadingDeclEnd ?? (braceIndex !== -1 ? braceIndex + 1 : end)});
    visitContainerChildren(children.slice(firstNestedIdx), /* collectLooseDeclarations= */ true);
  }

  visitContainerChildren(root.nodes, /* collectLooseDeclarations= */ false);
  return ranges;
}

/**
 * Normalizes a stylesheet URL from Karma (`http://127.0.0.1/base/...`),
 * DevTools (`devtools://devtools/bundled/...`), or `file://` into a
 * repo-relative path like `front_end/ui/components/dialogs/dialog.css`.
 */
export function normalizeStyleSheetUrl(rawUrl: string, targetDir: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return '';
  }
  const normalizedTargetDir = targetDir.replaceAll('\\', '/').replace(/^\/+|\/+$/g, '');
  try {
    const parsed = new URL(trimmed);
    const pathname = parsed.pathname;
    if (parsed.protocol === 'devtools:' && pathname.startsWith('/bundled/')) {
      const rel = pathname.slice('/bundled/'.length);
      return rel.startsWith('front_end/') || rel.startsWith('inspector_overlay/') ? rel : `front_end/${rel}`;
    }
    if (parsed.protocol === 'file:') {
      const targetMarker = normalizedTargetDir ? `/${normalizedTargetDir}/` : '/gen/';
      const markerIdx = pathname.indexOf(targetMarker);
      if (markerIdx !== -1) {
        return pathname.slice(markerIdx + targetMarker.length);
      }
      const frontEndIdx = pathname.indexOf('/front_end/');
      if (frontEndIdx !== -1) {
        return pathname.slice(frontEndIdx + 1);
      }
    }
    const basePrefix = normalizedTargetDir ? `/base/${normalizedTargetDir}/` : '/base/';
    if (pathname.startsWith(basePrefix)) {
      return pathname.slice(basePrefix.length);
    }
    if (pathname.startsWith('/front_end/') || pathname.startsWith('/inspector_overlay/')) {
      return pathname.slice(1);
    }
    if (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost') {
      return pathname.startsWith('/') ? pathname.slice(1) : pathname;
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

function mergeRecordedRangeUsage(
    target: Map<string, RecordedRangeUsage>,
    start: number,
    end: number,
    usedInUnitTest: boolean,
    usedInScreenshotTest: boolean,
    usedInE2eTest: boolean,
    ): void {
  const key = `${start}:${end}`;
  const existing = target.get(key);
  if (existing) {
    existing.usedInUnitTest ||= usedInUnitTest;
    existing.usedInScreenshotTest ||= usedInScreenshotTest;
    existing.usedInE2eTest ||= usedInE2eTest;
  } else {
    target.set(key, {start, end, usedInUnitTest, usedInScreenshotTest, usedInE2eTest});
  }
}

/**
 * Collects CSS rule usage across unit (Karma) or E2E test runs using CDP
 * `CSS.startRuleUsageTracking`, `CSS.takeCoverageDelta`, and
 * `CSS.stopRuleUsageTracking`.
 *
 * Because tests mount and remove `<style>` elements (e.g. via `cleanTestDOM()`),
 * Blink unbinds removed stylesheets before the end of the run. Calling
 * `collectDelta()` before teardown and `collectScreenshotCoverage()` on
 * screenshot assertions ensures rule usage from both short-lived component
 * stylesheets and persistent document stylesheets is captured accurately.
 */
export class CssCoverageCollector {
  readonly #suite: CssCoverageSuite;
  readonly #targetDir: string;
  readonly #normalizedUrls = new Map<string, string>();
  readonly #sessions = new Map<CssCoverageSession, SessionState>();
  readonly #pageSessions = new WeakMap<puppeteer.Page, CssCoverageSession>();
  readonly #entriesByUrl = new Map<string, InternalEntry>();
  readonly #anonymousEntriesByText = new Map<string, InternalEntry>();
  readonly #pendingAnonymousEntries = new Set<InternalEntry>();
  #pendingOperation: Promise<void> = Promise.resolve();
  #finalizedEntries: CssCoverageEntry[]|null = null;

  constructor(suite: CssCoverageSuite = 'unit', targetDir: string = path.relative(CHECKOUT_ROOT, GEN_DIR)) {
    this.#suite = suite;
    this.#targetDir = targetDir;
  }

  async attachToPage(page: puppeteer.Page): Promise<void> {
    const session = await page.createCDPSession();
    await this.attachToSession(session);
    this.#pageSessions.set(page, session);
    page.once('close', () => this.#removeSession(session));
  }

  async detachPage(page: puppeteer.Page): Promise<void> {
    const session = this.#pageSessions.get(page);
    if (!session) {
      return;
    }
    this.#pageSessions.delete(page);
    await this.#enqueue(async () => {
      await this.#stopAndDetachSession(session);
    });
  }

  async attachToSession(session: CssCoverageSession): Promise<void> {
    const state: SessionState = {
      styleSheetsById: new Map(),
      pendingTextFetches: new Set(),
      needsRestartForScreenshot: false,
    };
    this.#sessions.set(session, state);

    // Intentionally do not evict entries on `CSS.styleSheetRemoved`: keeping
    // IDs until session detach avoids any race with in-flight coverage drains,
    // and the map only holds references to already-retained `InternalEntry`s.
    session.on('CSS.styleSheetAdded', ({header}) => {
      this.#handleStyleSheetAdded(session, state, header);
    });

    await session.send('DOM.enable');
    await session.send('CSS.enable');
    await session.send('CSS.startRuleUsageTracking');
  }

  /**
   * Flushes incremental rule usage from all active CDP sessions and waits for
   * any in-flight `CSS.getStyleSheetText` requests to finish before callers
   * tear down the DOM.
   */
  async collectDelta(): Promise<void> {
    await this.#forEachActiveSession(async (session, state) => {
      const {coverage} = await session.send('CSS.takeCoverageDelta');
      this.#recordRuleUsage(session, state, coverage, /* isScreenshot= */ false);
      if (this.#suite === 'unit' && coverage.some(u => u.used)) {
        state.needsRestartForScreenshot = true;
      }
    });
  }

  /**
   * Flushes rule usage during a screenshot assertion. When earlier
   * non-screenshot tests have drained Blink's usage tracker, restarts tracking
   * so persistent document stylesheets (such as `design_system_tokens.css`) are
   * re-credited to `usedInScreenshotTest`.
   */
  async collectScreenshotCoverage(): Promise<void> {
    await this.#forEachActiveSession(async (session, state) => {
      if (state.needsRestartForScreenshot) {
        const {ruleUsage} = await session.send('CSS.stopRuleUsageTracking');
        this.#recordRuleUsage(session, state, ruleUsage, /* isScreenshot= */ true);
        await session.send('CSS.startRuleUsageTracking');
        const refreshed = await session.send('CSS.takeCoverageDelta');
        this.#recordRuleUsage(session, state, refreshed.coverage, /* isScreenshot= */ true);
        state.needsRestartForScreenshot = false;
      } else {
        const {coverage} = await session.send('CSS.takeCoverageDelta');
        this.#recordRuleUsage(session, state, coverage, /* isScreenshot= */ true);
      }
    });
  }

  /**
   * Stops rule usage tracking on all active sessions and extracts all rule
   * ranges (used and unused).
   *
   * Safe to call more than once; subsequent calls return the cached entries.
   */
  async finalizeEntries(): Promise<CssCoverageEntry[]> {
    await this.#enqueue(async () => {
      if (this.#finalizedEntries !== null) {
        return;
      }
      await Promise.all(Array.from(this.#sessions.keys(), session => this.#stopAndDetachSession(session)));
      this.#finalizedEntries = this.#buildEntries();
    });
    return this.#finalizedEntries ?? [];
  }

  /**
   * Finalizes rule usage tracking and writes compact JSON to `outputPath`.
   */
  async stopAndWriteReport(outputPath: string): Promise<void> {
    const entries = await this.finalizeEntries();
    const resolvedOutputPath = path.resolve(outputPath);
    fs.mkdirSync(path.dirname(resolvedOutputPath), {recursive: true});
    fs.writeFileSync(resolvedOutputPath, JSON.stringify(entries), 'utf8');
  }

  #enqueue(operation: () => Promise<void>): Promise<void> {
    this.#pendingOperation = this.#pendingOperation.then(operation, operation);
    return this.#pendingOperation;
  }

  async #forEachActiveSession(action: (session: CssCoverageSession, state: SessionState) => Promise<void>):
      Promise<void> {
    await this.#enqueue(async () => {
      if (this.#finalizedEntries !== null) {
        return;
      }
      await Promise.all(Array.from(this.#sessions, async ([session, state]) => {
        if (session.detached) {
          this.#removeSession(session);
          return;
        }
        try {
          await action(session, state);
        } catch {
          if (session.detached) {
            this.#removeSession(session);
            return;
          }
        }
        await this.#awaitPendingTextFetches(state);
      }));
    });
  }

  async #stopAndDetachSession(session: CssCoverageSession): Promise<void> {
    const state = this.#sessions.get(session);
    if (!state) {
      return;
    }
    this.#sessions.delete(session);
    if (!session.detached) {
      try {
        const {ruleUsage} = await session.send('CSS.stopRuleUsageTracking');
        this.#recordRuleUsage(session, state, ruleUsage, /* isScreenshot= */ false);
      } catch {
        // Browser or session may already have closed.
      }
      await this.#awaitPendingTextFetches(state);
      try {
        await session.detach();
      } catch {
        // Ignore detach errors on closed sessions.
      }
    }
    state.styleSheetsById.clear();
  }

  #removeSession(session: CssCoverageSession): void {
    this.#sessions.get(session)?.styleSheetsById.clear();
    this.#sessions.delete(session);
  }

  #handleStyleSheetAdded(session: CssCoverageSession, state: SessionState,
                         header: puppeteer.Protocol.CSS.CSSStyleSheetHeader): void {
    if (header.origin !== 'regular') {
      return;
    }
    let url = this.#normalizedUrls.get(header.sourceURL);
    if (url === undefined) {
      url = normalizeStyleSheetUrl(header.sourceURL, this.#targetDir);
      this.#normalizedUrls.set(header.sourceURL, url);
    }

    if (!url) {
      const anonymousEntry: InternalEntry = {text: null, cdpRanges: new Map(), textFetchStarted: false};
      this.#pendingAnonymousEntries.add(anonymousEntry);
      state.styleSheetsById.set(header.styleSheetId, anonymousEntry);
      this.#fetchStyleSheetText(session, state, header.styleSheetId, anonymousEntry);
      return;
    }

    let entry = this.#entriesByUrl.get(url);
    if (!entry) {
      entry = {url, text: null, cdpRanges: new Map(), textFetchStarted: false};
      this.#entriesByUrl.set(url, entry);
    }
    state.styleSheetsById.set(header.styleSheetId, entry);
    if (entry.text === null && !entry.textFetchStarted) {
      this.#fetchStyleSheetText(session, state, header.styleSheetId, entry);
    }
  }

  #fetchStyleSheetText(session: CssCoverageSession, state: SessionState, styleSheetId: string,
                       entry: InternalEntry): void {
    entry.textFetchStarted = true;
    const fetchPromise = (async () => {
      try {
        const {text} = await session.send('CSS.getStyleSheetText', {styleSheetId});
        if (entry.url !== undefined) {
          entry.text = text;
          return;
        }
        this.#pendingAnonymousEntries.delete(entry);
        const existing = this.#anonymousEntriesByText.get(text);
        if (existing) {
          for (const usage of entry.cdpRanges.values()) {
            mergeRecordedRangeUsage(existing.cdpRanges, usage.start, usage.end, usage.usedInUnitTest,
                                    usage.usedInScreenshotTest, usage.usedInE2eTest);
          }
          entry.cdpRanges.clear();
          if (state.styleSheetsById.get(styleSheetId) === entry) {
            state.styleSheetsById.set(styleSheetId, existing);
          }
        } else {
          entry.text = text;
          this.#anonymousEntriesByText.set(text, entry);
        }
      } catch {
        // The stylesheet may have been removed before getStyleSheetText ran;
        // allow a later instance of a URL stylesheet to retry.
        if (entry.text === null) {
          entry.textFetchStarted = false;
        }
        if (entry.url === undefined && entry.cdpRanges.size === 0) {
          this.#pendingAnonymousEntries.delete(entry);
        }
      }
    })();

    state.pendingTextFetches.add(fetchPromise);
    void fetchPromise.finally(() => state.pendingTextFetches.delete(fetchPromise));
  }

  async #awaitPendingTextFetches(state: SessionState): Promise<void> {
    while (state.pendingTextFetches.size > 0) {
      await Promise.allSettled(Array.from(state.pendingTextFetches));
    }
  }

  #recordRuleUsage(
      session: CssCoverageSession,
      state: SessionState,
      ruleUsage: readonly puppeteer.Protocol.CSS.RuleUsage[],
      isScreenshot: boolean,
      ): void {
    const isUnit = this.#suite === 'unit';
    const isE2e = this.#suite === 'e2e';

    for (const usage of ruleUsage) {
      if (usage.endOffset <= usage.startOffset) {
        continue;
      }
      const entry = state.styleSheetsById.get(usage.styleSheetId);
      if (!entry) {
        continue;
      }
      mergeRecordedRangeUsage(
          entry.cdpRanges,
          usage.startOffset,
          usage.endOffset,
          usage.used && isUnit,
          usage.used && isScreenshot,
          usage.used && isE2e,
      );
      if (entry.text === null && !entry.textFetchStarted) {
        this.#fetchStyleSheetText(session, state, usage.styleSheetId, entry);
      }
    }
  }

  #buildEntry(entry: InternalEntry): CssCoverageEntry {
    const text = entry.text ?? '';
    const rangesByKey = new Map<string, CssCoverageRange>();
    const rangesByStart = new Map<number, CssCoverageRange>();

    for (const {start, end} of extractRuleRangesFromCss(text)) {
      const key = `${start}:${end}`;
      if (rangesByKey.has(key)) {
        continue;
      }
      const range: CssCoverageRange = {
        start,
        end,
        usedInUnitTest: false,
        usedInScreenshotTest: false,
        usedInE2eTest: false,
        ruleHeader: extractRuleHeader(text, start, end),
      };
      rangesByKey.set(key, range);
      if (!rangesByStart.has(start)) {
        rangesByStart.set(start, range);
      }
    }

    for (const cdpRange of entry.cdpRanges.values()) {
      const start = text.length > 0 ? Math.max(0, Math.min(cdpRange.start, text.length)) : cdpRange.start;
      const end = text.length > 0 ? Math.max(0, Math.min(cdpRange.end, text.length)) : cdpRange.end;
      if (end <= start) {
        continue;
      }
      const key = `${start}:${end}`;
      const existing = rangesByKey.get(key) ?? rangesByStart.get(start);
      if (existing) {
        existing.usedInUnitTest ||= cdpRange.usedInUnitTest;
        existing.usedInScreenshotTest ||= cdpRange.usedInScreenshotTest;
        existing.usedInE2eTest ||= cdpRange.usedInE2eTest;
      } else {
        rangesByKey.set(key, {...cdpRange, start, end, ruleHeader: extractRuleHeader(text, start, end)});
      }
    }

    const ranges = Array.from(rangesByKey.values()).sort((a, b) => a.start - b.start || a.end - b.end);
    return {...(entry.url !== undefined ? {url: entry.url} : {}), ranges, text};
  }

  #buildEntries(): CssCoverageEntry[] {
    const urlResults = Array.from(this.#entriesByUrl.values(), entry => this.#buildEntry(entry))
                           .sort((a, b) => compareStrings(a.url ?? '', b.url ?? ''));
    const anonymousResults = Array.from(this.#anonymousEntriesByText.values(), entry => this.#buildEntry(entry));
    for (const entry of this.#pendingAnonymousEntries) {
      if (entry.cdpRanges.size > 0) {
        anonymousResults.push(this.#buildEntry(entry));
      }
    }
    anonymousResults.sort((a, b) => compareStrings(a.text, b.text));
    return [...urlResults, ...anonymousResults];
  }
}
