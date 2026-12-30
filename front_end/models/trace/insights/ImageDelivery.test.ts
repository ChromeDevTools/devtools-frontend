// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {
  createContextForNavigation,
  getFirstOrError,
  getInsightOrError,
  processTrace,
} from '../../../testing/InsightHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';

import * as Insights from './insights.js';

const {ImageOptimizationType} = Insights.Models.ImageDelivery;

describe('ImageDelivery', function() {
  setupLocaleHooks();
  it('finds requests for remote fonts', async function() {
    // See the following for a description of each test case:
    // https://gist.github.com/adamraine/397e2bd08665f9e45f6072e446715115
    const {data, insights} = await processTrace(this, 'image-delivery.json.gz');

    const imageRequests = data.NetworkRequests.byTime.filter(r => r.args.data.resourceType === 'Image');
    assert.deepEqual(imageRequests.map(r => r.args.data.url), [
      'https://images.ctfassets.net/u275ja1nivmq/6T6z40ay5GFCUtwV7DONgh/0e23606ed1692d9721ab0f39a8d8a99e/yeti_cover.jpg',
      'https://raw.githubusercontent.com/GoogleChrome/lighthouse/refs/heads/main/cli/test/fixtures/dobetterweb/lighthouse-rotating.gif',
      'https://images-wixmp-ed30a86b8c4ca887773594c2.wixmp.com/f/5d52a2ab-7be3-4931-9e82-8728d1f55620/d51jfzi-b0efc925-7704-44bb-a3b8-8d98545af693.gif?token=eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1cm46YXBwOjdlMGQxODg5ODIyNjQzNzNhNWYwZDQxNWVhMGQyNmUwIiwiaXNzIjoidXJuOmFwcDo3ZTBkMTg4OTgyMjY0MzczYTVmMGQ0MTVlYTBkMjZlMCIsIm9iaiI6W1t7InBhdGgiOiJcL2ZcLzVkNTJhMmFiLTdiZTMtNDkzMS05ZTgyLTg3MjhkMWY1NTYyMFwvZDUxamZ6aS1iMGVmYzkyNS03NzA0LTQ0YmItYTNiOC04ZDk4NTQ1YWY2OTMuZ2lmIn1dXSwiYXVkIjpbInVybjpzZXJ2aWNlOmZpbGUuZG93bmxvYWQiXX0.T898HUlAbGFPboxRE43H5JujnDGl0zd_T128PnGLlpg',
      'https://images.ctfassets.net/u275ja1nivmq/6T6z40ay5GFCUtwV7DONgh/0e23606ed1692d9721ab0f39a8d8a99e/yeti_cover.jpg?fm=webp',
      'https://images.ctfassets.net/u275ja1nivmq/6T6z40ay5GFCUtwV7DONgh/0e23606ed1692d9721ab0f39a8d8a99e/yeti_cover.jpg?fm=avif',
      'https://raw.githubusercontent.com/GoogleChrome/lighthouse/refs/heads/main/cli/test/fixtures/byte-efficiency/lighthouse-2048x1356.webp',
      'https://raw.githubusercontent.com/GoogleChrome/lighthouse/refs/heads/main/cli/test/fixtures/byte-efficiency/lighthouse-480x320.webp',
      'https://onlinepngtools.com/images/examples-onlinepngtools/elephant-hd-quality.png',
      'https://raw.githubusercontent.com/GoogleChrome/lighthouse/refs/heads/main/cli/test/fixtures/dobetterweb/lighthouse-480x318.jpg',
    ]);

    const insight =
        getInsightOrError('ImageDelivery', insights, getFirstOrError(data.Meta.navigationsByNavigationId.values()));
    assert.strictEqual(insight.wastedBytes, 2007125);
    assert.strictEqual(insight.metricSavings!.FCP, 0);
    assert.strictEqual(insight.metricSavings!.LCP, 0);
    assert.deepEqual(
        insight.optimizableImages.map(
            o => ({url: o.request.args.data.url, optimizations: o.optimizations, byteSavings: o.byteSavings})),
        [
          {
            byteSavings: 1057876,
            optimizations: [
              {
                byteSavings: 1057876,
                type: ImageOptimizationType.MODERN_FORMAT_OR_COMPRESSION,
              },
            ],
            url:
                'https://images.ctfassets.net/u275ja1nivmq/6T6z40ay5GFCUtwV7DONgh/0e23606ed1692d9721ab0f39a8d8a99e/yeti_cover.jpg',
          },
          {
            byteSavings: 682028,
            optimizations: [
              {
                byteSavings: 682028,
                type: ImageOptimizationType.VIDEO_FORMAT,
              },
            ],
            url:
                'https://raw.githubusercontent.com/GoogleChrome/lighthouse/refs/heads/main/cli/test/fixtures/dobetterweb/lighthouse-rotating.gif',
          },
          {
            byteSavings: 176040,
            optimizations: [
              {
                byteSavings: 134075,
                type: ImageOptimizationType.MODERN_FORMAT_OR_COMPRESSION,
              },
              {
                byteSavings: 162947,
                type: ImageOptimizationType.RESPONSIVE_SIZE,
                fileDimensions: {width: 640, height: 436},
                displayDimensions: {width: 200, height: 136},
              },
            ],
            url: 'https://onlinepngtools.com/images/examples-onlinepngtools/elephant-hd-quality.png',
          },
          {
            byteSavings: 49760,
            optimizations: [
              {
                byteSavings: 49760,
                type: ImageOptimizationType.ADJUST_COMPRESSION,
              },
            ],
            url:
                'https://images.ctfassets.net/u275ja1nivmq/6T6z40ay5GFCUtwV7DONgh/0e23606ed1692d9721ab0f39a8d8a99e/yeti_cover.jpg?fm=webp',
          },
          {
            byteSavings: 41421,
            optimizations: [
              {
                byteSavings: 41421,
                type: ImageOptimizationType.RESPONSIVE_SIZE,
                fileDimensions: {width: 2048, height: 1356},
                displayDimensions: {width: 200, height: 132},
              },
            ],
            url:
                'https://raw.githubusercontent.com/GoogleChrome/lighthouse/refs/heads/main/cli/test/fixtures/byte-efficiency/lighthouse-2048x1356.webp',
          },
        ],
    );
  });

  it('handles responsive image exceptions', async function() {
    const {data, insights} = await processTrace(this, 'byte-efficiency.json.gz');

    const insight =
        getInsightOrError('ImageDelivery', insights, getFirstOrError(data.Meta.navigationsByNavigationId.values()));
    assert.deepEqual(
        insight.optimizableImages.map(o => o.request.args.data.url).sort(),
        [
          // Several additional images would be in this list if we did not ignore them
          // - A <picture> image
          // - An image with `srcset`
          // - CSS background images
          'http://localhost:10200/byte-efficiency/lighthouse-1024x680.jpg',
          'http://localhost:10200/byte-efficiency/lighthouse-480x320.jpg',
          'http://localhost:10200/byte-efficiency/lighthouse-480x320.jpg?attributesized',
          'http://localhost:10200/byte-efficiency/lighthouse-480x320.webp',
        ],
    );
  });

  it('falls back to the URL extension when mimeType is not an image type', async function() {
    const {data} = await processTrace(this, 'image-delivery.json.gz');
    const navigation = getFirstOrError(data.Meta.navigationsByNavigationId.values());
    const context = createContextForNavigation(data, navigation, data.Meta.mainFrameId);

    const baseRequest = data.NetworkRequests.byTime.find(r => r.args.data.url.endsWith('/yeti_cover.jpg'));
    assert.exists(baseRequest);
    const basePaints = data.ImagePainting.paintImageEventForUrl.get(baseRequest.args.data.url);
    assert.exists(basePaints);

    const cases = [
      {url: 'https://example.com/photo.avif', mimeType: 'application/octet-stream'},
      {url: 'https://example.com/photo.webp', mimeType: ''},
      {url: 'https://example.com/icon.svg', mimeType: 'application/octet-stream'},
      {url: 'https://example.com/photo.php', mimeType: 'application/octet-stream'},
      {url: 'https://example.com/photo', mimeType: 'application/octet-stream'},
      {url: 'https://example.com/explicit-jpeg.avif', mimeType: 'image/jpeg'},
    ];

    const paintImageEventForUrl = new Map(data.ImagePainting.paintImageEventForUrl);
    const syntheticRequests = cases.map(({url, mimeType}, index) => {
      paintImageEventForUrl.set(url, basePaints);
      return {
        ...baseRequest,
        args: {
          ...baseRequest.args,
          data: {
            ...baseRequest.args.data,
            requestId: `synthetic-image-${index}`,
            url,
            mimeType,
            redirects: [],
          },
        },
      };
    });

    const insight = Insights.Models.ImageDelivery.generateInsight({
      ...data,
      NetworkRequests: {...data.NetworkRequests, byTime: syntheticRequests},
      ImagePainting: {...data.ImagePainting, paintImageEventForUrl},
    },
                                                                  context);

    assert.deepEqual(
        insight.optimizableImages.map(o => ({
                                        url: o.request.args.data.url,
                                        types: o.optimizations.map(opt => opt.type),
                                      })),
        [
          {url: 'https://example.com/photo.avif', types: [ImageOptimizationType.ADJUST_COMPRESSION]},
          {url: 'https://example.com/photo.webp', types: [ImageOptimizationType.ADJUST_COMPRESSION]},
          {url: 'https://example.com/icon.svg', types: [ImageOptimizationType.MODERN_FORMAT_OR_COMPRESSION]},
          {url: 'https://example.com/photo.php', types: [ImageOptimizationType.MODERN_FORMAT_OR_COMPRESSION]},
          {url: 'https://example.com/photo', types: [ImageOptimizationType.MODERN_FORMAT_OR_COMPRESSION]},
          {url: 'https://example.com/explicit-jpeg.avif', types: [ImageOptimizationType.MODERN_FORMAT_OR_COMPRESSION]},
        ]);
  });
});
