// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import type * as puppeteer from 'puppeteer-core';

import {
  CssCoverageCollector,
  type CssCoverageRange,
  type CssCoverageSession,
  type CssCoverageSessionEvents,
  type CssCoverageSuite,
  extractRuleHeader,
  extractRuleRangesFromCss,
  normalizeStyleSheetUrl,
} from './css-coverage.js';

type RuleUsage = puppeteer.Protocol.CSS.RuleUsage;
type StyleSheetHeader = puppeteer.Protocol.CSS.CSSStyleSheetHeader;

function makeRange(
    start: number,
    end: number,
    flags: Partial<Pick<CssCoverageRange, 'usedInScreenshotTest'|'usedInUnitTest'|'usedInE2eTest'>> = {},
    ruleHeader = '',
    ): CssCoverageRange {
  return {
    start,
    end,
    usedInScreenshotTest: Boolean(flags.usedInScreenshotTest),
    usedInUnitTest: Boolean(flags.usedInUnitTest),
    usedInE2eTest: Boolean(flags.usedInE2eTest),
    ruleHeader,
  };
}

class FakeCDPSession implements CssCoverageSession {
  readonly sentCommands: string[] = [];
  readonly #addedListeners: Array<(event: puppeteer.Protocol.CSS.StyleSheetAddedEvent) => void> = [];
  readonly #texts = new Map<string, string>();
  #deltaQueue: RuleUsage[] = [];
  #onStartTrackingUsage: RuleUsage[] = [];
  detached = false;

  on<K extends keyof CssCoverageSessionEvents>(_event: K,
                                               listener: (event: CssCoverageSessionEvents[K]) => void): this {
    this.#addedListeners.push(listener);
    return this;
  }

  addStyleSheet(id: string, sourceURL: string, text: string|null, length = text?.length ?? 0,
                origin: StyleSheetHeader['origin'] = 'regular'): void {
    if (text !== null) {
      this.#texts.set(id, text);
    }
    const header = {styleSheetId: id, sourceURL, origin, length} as StyleSheetHeader;
    for (const listener of this.#addedListeners) {
      listener({header});
    }
  }

  removeStyleSheet(id: string): void {
    this.#texts.delete(id);
  }

  queueRuleUsage(...usages: RuleUsage[]): void {
    this.#deltaQueue.push(...usages);
  }

  setPersistentUsageOnRestart(...usages: RuleUsage[]): void {
    this.#onStartTrackingUsage = usages;
  }

  send(method: 'DOM.enable'|'CSS.enable'|'CSS.startRuleUsageTracking'): Promise<unknown>;
  send(method: 'CSS.getStyleSheetText', params: puppeteer.Protocol.CSS.GetStyleSheetTextRequest):
      Promise<puppeteer.Protocol.CSS.GetStyleSheetTextResponse>;
  send(method: 'CSS.takeCoverageDelta'): Promise<puppeteer.Protocol.CSS.TakeCoverageDeltaResponse>;
  send(method: 'CSS.stopRuleUsageTracking'): Promise<puppeteer.Protocol.CSS.StopRuleUsageTrackingResponse>;
  async send(method: string, params?: {styleSheetId?: string}): Promise<unknown> {
    if (this.detached) {
      throw new Error('Session closed');
    }
    this.sentCommands.push(method);
    switch (method) {
      case 'DOM.enable':
      case 'CSS.enable':
        return {};
      case 'CSS.startRuleUsageTracking':
        this.#deltaQueue.push(...this.#onStartTrackingUsage);
        return {};
      case 'CSS.getStyleSheetText': {
        const text = params?.styleSheetId ? this.#texts.get(params.styleSheetId) : undefined;
        if (text === undefined) {
          throw new Error('No style sheet with given id found');
        }
        return {text};
      }
      case 'CSS.takeCoverageDelta':
        return {coverage: this.#deltaQueue.splice(0), timestamp: Date.now() / 1000};
      case 'CSS.stopRuleUsageTracking':
        return {ruleUsage: this.#deltaQueue.splice(0)};
      default:
        throw new Error(`Unexpected CDP command: ${method}`);
    }
  }

  async detach(): Promise<void> {
    this.detached = true;
  }
}

describe('CssCoverageCollector', () => {
  async function createCollector(
      suite: CssCoverageSuite = 'unit',
      ): Promise<{collector: CssCoverageCollector, session: FakeCDPSession}> {
    const collector = new CssCoverageCollector(suite, 'out/Default/gen');
    const session = new FakeCDPSession();
    await collector.attachToSession(session);
    return {collector, session};
  }

  describe('extractRuleHeader', () => {
    it('strips everything from the first { onwards and trims whitespace', () => {
      const css = '  .foo,\n  .bar  { color: red; }';
      assert.strictEqual(extractRuleHeader(css, 0, css.length), '.foo,\n  .bar');
    });

    it('returns empty string when there is no opening brace', () => {
      const css = '--token: 1px;';
      assert.strictEqual(extractRuleHeader(css, 0, css.length), '');
    });
  });

  describe('extractRuleRangesFromCss', () => {
    it('keeps nested rules and conditional at-rules distinct and skips keyframes', () => {
      const css =
          '.parent{display:flex;&:empty{padding:0}.child{margin:3px}}@media (forced-colors: active){.hc{color:ButtonText}}@keyframes spin{from{opacity:0}to{opacity:1}}';
      assert.deepEqual(
          extractRuleRangesFromCss(css).map(
              r => ({...r, slice: css.slice(r.start, r.end), header: extractRuleHeader(css, r.start, r.end)})),
          [
            {start: 0, end: 21, slice: '.parent{display:flex;', header: '.parent'},
            {start: 21, end: 39, slice: '&:empty{padding:0}', header: '&:empty'},
            {start: 39, end: 57, slice: '.child{margin:3px}', header: '.child'},
            {start: 58, end: 89, slice: '@media (forced-colors: active){', header: '@media (forced-colors: active)'},
            {start: 89, end: 110, slice: '.hc{color:ButtonText}', header: '.hc'},
          ],
      );
    });
  });

  describe('normalizeStyleSheetUrl', () => {
    it('normalizes Karma, bundled devtools, file, and empty URLs', () => {
      assert.strictEqual(
          normalizeStyleSheetUrl(
              'http://127.0.0.1:9876/base/out/Default/gen/third_party/devtools-frontend/src/front_end/ui/dialog.css?hash123',
              'out/Default/gen/third_party/devtools-frontend/src',
              ),
          'front_end/ui/dialog.css',
      );
      assert.strictEqual(
          normalizeStyleSheetUrl('http://127.0.0.1:9876/front_end/panels/elements/styles.css', 'out/Default/gen'),
          'front_end/panels/elements/styles.css',
      );
      assert.strictEqual(
          normalizeStyleSheetUrl('devtools://devtools/bundled/panels/elements/elementsPanel.css', 'out/Default/gen'),
          'front_end/panels/elements/elementsPanel.css',
      );
      assert.strictEqual(
          normalizeStyleSheetUrl('file:///checkout/out/Default/gen/front_end/ui/dialog.css', 'out/Default/gen'),
          'front_end/ui/dialog.css',
      );
      assert.strictEqual(normalizeStyleSheetUrl('', 'out/Default/gen'), '');
    });
  });

  it('tracks used and unused rules without merging adjacent ranges and distinguishes screenshot tests', async () => {
    const {collector, session} = await createCollector('unit');
    assert.deepEqual(session.sentCommands.slice(0, 3), ['DOM.enable', 'CSS.enable', 'CSS.startRuleUsageTracking']);

    const dialogCss = '.a{color:red}.b{color:blue}.c{color:green}';
    const url = 'http://127.0.0.1:9876/base/out/Default/gen/front_end/ui/dialog.css';

    session.addStyleSheet('1', url, dialogCss);
    session.queueRuleUsage(
        {styleSheetId: '1', startOffset: 0, endOffset: 13, used: true},
        {styleSheetId: '1', startOffset: 27, endOffset: 42, used: false},
    );
    await collector.collectDelta();
    session.removeStyleSheet('1');

    session.addStyleSheet('2', url, dialogCss);
    session.queueRuleUsage({styleSheetId: '2', startOffset: 13, endOffset: 27, used: true});
    await collector.collectScreenshotCoverage();
    session.removeStyleSheet('2');

    const entries = await collector.finalizeEntries();

    assert.isTrue(session.detached);
    assert.deepEqual(entries, [
      {
        url: 'front_end/ui/dialog.css',
        ranges: [
          makeRange(0, 13, {usedInUnitTest: true}, '.a'),
          makeRange(13, 27, {usedInUnitTest: true, usedInScreenshotTest: true}, '.b'),
          makeRange(27, 42, {}, '.c'),
        ],
        text: dialogCss,
      },
    ]);
    assert.lengthOf(session.sentCommands.filter(cmd => cmd === 'CSS.getStyleSheetText'), 1);
  });

  it('includes completely unused regular stylesheets and ignores non-regular origins', async () => {
    const {collector, session} = await createCollector('unit');
    const unusedCss = '.never{display:none}';
    session.addStyleSheet('1', 'http://127.0.0.1:9876/base/out/Default/gen/front_end/ui/unused.css', unusedCss);
    session.addStyleSheet('2', 'http://127.0.0.1:9876/base/out/Default/gen/front_end/ua.css', 'div{}', 5, 'user-agent');

    const entries = await collector.finalizeEntries();
    assert.deepEqual(entries, [
      {url: 'front_end/ui/unused.css', ranges: [makeRange(0, 20, {}, '.never')], text: unusedCss},
    ]);
  });

  it('reports stylesheets without a url and combines anonymous sheets with identical text', async () => {
    const {collector, session} = await createCollector('unit');
    const sharedInlineCss = '.inline-a{color:red}.inline-b{color:blue}';
    const otherInlineCss = '.other{display:block}';

    session.addStyleSheet('a1', '', sharedInlineCss);
    session.queueRuleUsage({styleSheetId: 'a1', startOffset: 0, endOffset: 20, used: true});
    await collector.collectDelta();
    session.removeStyleSheet('a1');

    session.addStyleSheet('a2', '', sharedInlineCss);
    session.queueRuleUsage({styleSheetId: 'a2', startOffset: 20, endOffset: 41, used: true});
    await collector.collectScreenshotCoverage();
    session.removeStyleSheet('a2');

    session.addStyleSheet('a3', '', otherInlineCss);
    await collector.collectDelta();
    session.removeStyleSheet('a3');

    const entries = await collector.finalizeEntries();
    assert.isFalse('url' in entries[0]);
    assert.deepEqual(entries, [
      {
        ranges: [
          makeRange(0, 20, {usedInUnitTest: true}, '.inline-a'),
          makeRange(20, 41, {usedInUnitTest: true, usedInScreenshotTest: true}, '.inline-b'),
        ],
        text: sharedInlineCss,
      },
      {ranges: [makeRange(0, 21, {}, '.other')], text: otherInlineCss},
    ]);
  });

  it('re-credits persistent stylesheets after non-screenshot deltas and skips restart on consecutive screenshots',
     async () => {
       const {collector, session} = await createCollector('unit');
       const tokensCss = ':root{--token:1px}';
       const url = 'http://127.0.0.1:9876/base/out/Default/gen/front_end/design_system_tokens.css';

       session.addStyleSheet('tokens', url, tokensCss);
       session.queueRuleUsage({styleSheetId: 'tokens', startOffset: 0, endOffset: tokensCss.length, used: true});
       await collector.collectDelta();

       session.setPersistentUsageOnRestart(
           {styleSheetId: 'tokens', startOffset: 0, endOffset: tokensCss.length, used: true});
       const beforeFirstScreenshot = session.sentCommands.length;
       await collector.collectScreenshotCoverage();
       assert.deepEqual(
           session.sentCommands.slice(beforeFirstScreenshot),
           ['CSS.stopRuleUsageTracking', 'CSS.startRuleUsageTracking', 'CSS.takeCoverageDelta'],
       );

       const beforeSecondScreenshot = session.sentCommands.length;
       await collector.collectScreenshotCoverage();
       assert.deepEqual(session.sentCommands.slice(beforeSecondScreenshot), ['CSS.takeCoverageDelta']);

       const entries = await collector.finalizeEntries();
       assert.deepEqual(
           entries[0].ranges,
           [makeRange(0, tokensCss.length, {usedInUnitTest: true, usedInScreenshotTest: true}, ':root')],
       );
     });

  it('sets usedInE2eTest without setting usedInUnitTest in e2e mode', async () => {
    const {collector, session} = await createCollector('e2e');
    const css = '.used-e2e{color:red}.unused-e2e{color:blue}';
    session.addStyleSheet('e2e1', 'devtools://devtools/bundled/panels/elements/elementsPanel.css', css);
    session.queueRuleUsage({styleSheetId: 'e2e1', startOffset: 0, endOffset: 20, used: true});
    await collector.collectDelta();

    const entries = await collector.finalizeEntries();
    assert.deepEqual(entries, [
      {
        url: 'front_end/panels/elements/elementsPanel.css',
        ranges: [
          makeRange(0, 20, {usedInE2eTest: true}, '.used-e2e'),
          makeRange(20, 43, {}, '.unused-e2e'),
        ],
        text: css,
      },
    ]);
  });

  it('retries fetching stylesheet text if an earlier instance was removed too quickly', async () => {
    const {collector, session} = await createCollector('unit');
    const css = '.retry{color:red}';
    const url = 'http://127.0.0.1:9876/base/out/Default/gen/front_end/ui/retry.css';

    session.addStyleSheet('missing', url, null, css.length);
    await collector.collectDelta();

    session.addStyleSheet('ok', url, css);
    session.queueRuleUsage({styleSheetId: 'ok', startOffset: 0, endOffset: css.length, used: true});

    const entries = await collector.finalizeEntries();
    assert.deepEqual(entries, [
      {url: 'front_end/ui/retry.css', ranges: [makeRange(0, css.length, {usedInUnitTest: true}, '.retry')], text: css},
    ]);
  });

  it('drops detached sessions without sending further CDP commands to them', async () => {
    const {collector, session} = await createCollector('e2e');
    session.detached = true;
    const countBefore = session.sentCommands.length;
    await collector.collectDelta();
    await collector.finalizeEntries();
    assert.strictEqual(session.sentCommands.length, countBefore);
  });
});
