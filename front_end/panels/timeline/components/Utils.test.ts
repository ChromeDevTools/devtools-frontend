// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Protocol from '../../../generated/protocol.js';
import type * as Trace from '../../../models/trace/trace.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {render} from '../../../ui/lit/lit.js';

import * as Components from './components.js';

describe('Utils', () => {
  setupLocaleHooks();

  describe('NumberWithUnit', () => {
    const {NumberWithUnit} = Components.Utils;

    it('renders number with unit (formatMicroSecondsAsSeconds)', () => {
      const result = NumberWithUnit.formatMicroSecondsAsSeconds(100_000 as Trace.Types.Timing.Micro);
      const container = document.createElement('div');
      render(result.template, container);
      assert.strictEqual(result.text, '0.10s');
      assert.strictEqual(container.textContent, '0.10s');
      assert.strictEqual(container.querySelector('.unit')?.textContent, 's');
    });

    it('renders number with unit (formatMicroSecondsAsMillisFixed)', () => {
      const result = NumberWithUnit.formatMicroSecondsAsMillisFixed(100_000 as Trace.Types.Timing.Micro);
      const container = document.createElement('div');
      render(result.template, container);
      assert.strictEqual(result.text, '100ms');
      assert.strictEqual(container.textContent, '100ms');
      assert.strictEqual(container.querySelector('.unit')?.textContent, 'ms');
    });

    it('parse', () => {
      // en
      assert.deepEqual(NumberWithUnit.parse('100[s]()'), {firstPart: '100', unitPart: 's', lastPart: ''});
      assert.deepEqual(NumberWithUnit.parse('100 [s]()'), {firstPart: '100 ', unitPart: 's', lastPart: ''});

      // Decimal separators
      assert.deepEqual(NumberWithUnit.parse('100.123[ms]()'), {firstPart: '100.123', unitPart: 'ms', lastPart: ''});
      assert.deepEqual(NumberWithUnit.parse('100,2[s]()'), {firstPart: '100,2', unitPart: 's', lastPart: ''});

      // zh
      assert.deepEqual(NumberWithUnit.parse('100[毫秒]()'), {firstPart: '100', unitPart: '毫秒', lastPart: ''});
      // zh-Hans-CN-u-nu-hanidec
      assert.deepEqual(NumberWithUnit.parse('一〇〇[毫秒]()'), {firstPart: '一〇〇', unitPart: '毫秒', lastPart: ''});

      // ar-SA (RTL language, but the UIString still places the number first in the string)
      assert.deepEqual(
          NumberWithUnit.parse('١٠٠[ملي ثانية]()'), {firstPart: '١٠٠', unitPart: 'ملي ثانية', lastPart: ''});

      // ar
      assert.deepEqual(
          NumberWithUnit.parse('100[ملي ثانية]()'), {firstPart: '100', unitPart: 'ملي ثانية', lastPart: ''});

      // sw (only one that places unit first)
      assert.deepEqual(NumberWithUnit.parse('[Sek]()100'), {firstPart: '', unitPart: 'Sek', lastPart: '100'});
      assert.deepEqual(NumberWithUnit.parse('[Sek]() 100'), {firstPart: '', unitPart: 'Sek', lastPart: ' 100'});

      // error cases
      assert.isNull(NumberWithUnit.parse(''));
      assert.isNull(NumberWithUnit.parse('100s'));
      assert.isNull(NumberWithUnit.parse('100[s]('));
      assert.isNull(NumberWithUnit.parse('100[s]'));
      assert.isNull(NumberWithUnit.parse('100[s'));
      assert.isNull(NumberWithUnit.parse('100 s]('));
    });
  });

  describe('networkResourceCategory', function() {
    const {networkResourceCategory, NetworkCategory} = Components.Utils;
    const {ResourceType} = Protocol.Network;
    const getCategory = networkResourceCategory;

    function tweakRequest(
        mimeType: string, resourceType: Protocol.Network.ResourceType = Protocol.Network.ResourceType.Other):
        Trace.Types.Events.SyntheticNetworkRequest {
      return {
        args: {
          data: {
            mimeType,
            resourceType,
          },
        },
      } as unknown as Trace.Types.Events.SyntheticNetworkRequest;
    }

    it('uses resource type when available', () => {
      assert.strictEqual(getCategory(tweakRequest('text/html', ResourceType.Document)), NetworkCategory.DOC);
      assert.strictEqual(getCategory(tweakRequest('text/css', ResourceType.Stylesheet)), NetworkCategory.CSS);
      assert.strictEqual(getCategory(tweakRequest('image/png', ResourceType.Image)), NetworkCategory.IMG);
      assert.strictEqual(getCategory(tweakRequest('video/webm', ResourceType.Media)), NetworkCategory.MEDIA);
      assert.strictEqual(getCategory(tweakRequest('font/woff2', ResourceType.Font)), NetworkCategory.FONT);
      assert.strictEqual(getCategory(tweakRequest('text/javascript', ResourceType.Script)), NetworkCategory.JS);
      assert.strictEqual(getCategory(tweakRequest('something/unknown', ResourceType.WebSocket)), NetworkCategory.JS);
      assert.strictEqual(getCategory(tweakRequest('something/unknown', ResourceType.Other)), NetworkCategory.OTHER);
    });

    it('falls back to mime type for older traces', () => {
      assert.strictEqual(getCategory(tweakRequest('text/html')), NetworkCategory.DOC);
      assert.strictEqual(getCategory(tweakRequest('text/css')), NetworkCategory.CSS);
      assert.strictEqual(getCategory(tweakRequest('image/png')), NetworkCategory.IMG);
      assert.strictEqual(getCategory(tweakRequest('video/webm')), NetworkCategory.MEDIA);
      assert.strictEqual(getCategory(tweakRequest('font/woff2')), NetworkCategory.FONT);
      assert.strictEqual(getCategory(tweakRequest('text/javascript')), NetworkCategory.JS);
      assert.strictEqual(getCategory(tweakRequest('application/javascript')), NetworkCategory.JS);
      assert.strictEqual(getCategory(tweakRequest('application/wasm')), NetworkCategory.WASM);
      assert.strictEqual(getCategory(tweakRequest('application/x-font-woff')), NetworkCategory.FONT);
      assert.strictEqual(getCategory(tweakRequest('application/font-woff2')), NetworkCategory.FONT);
      assert.strictEqual(getCategory(tweakRequest('something/unknown')), NetworkCategory.OTHER);
    });
  });

  describe('renderMetricValue', () => {
    const {renderMetricValue, LCP_THRESHOLDS} = Components.Utils;

    function renderToSpan(template: ReturnType<typeof renderMetricValue>): HTMLSpanElement {
      const container = document.createElement('div');
      render(template, container);
      const span = container.querySelector('span');
      assert.isNotNull(span);
      return span;
    }

    it('renders waiting state when value is undefined', () => {
      const element = renderToSpan(renderMetricValue('test-context', undefined, LCP_THRESHOLDS, v => `${v}ms`));
      assert.strictEqual(element.tagName, 'SPAN');
      assert.isTrue(element.classList.contains('metric-value'));
      assert.isTrue(element.classList.contains('waiting'));
      assert.strictEqual(element.textContent, '-');
      assert.isNull(element.getAttribute('jslog'));
    });

    it('renders rated values with jslog and optional dim class', () => {
      const goodEl = renderToSpan(renderMetricValue('test-good', 1000, LCP_THRESHOLDS, v => `${v}ms`));
      assert.strictEqual(goodEl.textContent, '1000ms');
      assert.isTrue(goodEl.classList.contains('metric-value'));
      assert.isTrue(goodEl.classList.contains('good'));
      assert.isFalse(goodEl.classList.contains('dim'));
      assert.strictEqual(goodEl.getAttribute('jslog'), 'Section; context: test-good');

      const okEl = renderToSpan(renderMetricValue('test-ok', 3000, LCP_THRESHOLDS, v => `${v}ms`, {dim: true}));
      assert.strictEqual(okEl.textContent, '3000ms');
      assert.isTrue(okEl.classList.contains('needs-improvement'));
      assert.isTrue(okEl.classList.contains('dim'));

      const poorEl = renderToSpan(renderMetricValue('test-poor', 5000, LCP_THRESHOLDS, v => `${v}ms`));
      assert.strictEqual(poorEl.textContent, '5000ms');
      assert.isTrue(poorEl.classList.contains('poor'));
    });
  });
});
