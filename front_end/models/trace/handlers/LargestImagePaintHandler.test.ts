// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';

import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {TraceLoader} from '../../../testing/TraceLoader.js';
import * as Trace from '../trace.js';

describe('LargestImagePaintHandler', function() {
  setupLocaleHooks();
  beforeEach(async () => {
    Trace.Handlers.ModelHandlers.LargestImagePaint.reset();
  });

  it('creates a map of DOM Node IDs to image candidates', async function() {
    const {data} = await TraceLoader.traceEngine(this, 'lcp-images.json.gz');

    const {mainFrameNavigations} = data.Meta;
    // There is only one main frame navigation in this trace.
    assert.lengthOf(mainFrameNavigations, 1);
    const mainNavigation = mainFrameNavigations.at(0);
    assert.isOk(mainNavigation?.args.data?.navigationId);

    const {lcpRequestByNavigationId} = data.LargestImagePaint;
    const lcpRequest = lcpRequestByNavigationId.get(mainNavigation.args.data?.navigationId);
    assert.isOk(lcpRequest);
    assert.strictEqual(lcpRequest.args.data.url, 'https://via.placeholder.com/2000.jpg');
  });

  it('is able to identify the LCP image request for each navigation', async function() {
    // The handler depends on Meta + Network requests, let's just execute
    // all of them rather than call them individually.
    const {data} = await TraceLoader.traceEngine(this, 'lcp-multiple-frames.json.gz');

    const {mainFrameNavigations} = data.Meta;
    // There is only one main frame navigation in this trace.
    assert.lengthOf(mainFrameNavigations, 1);
    const mainNavigation = mainFrameNavigations.at(0);
    assert.isOk(mainNavigation?.args.data?.navigationId);

    const {lcpRequestByNavigationId} = data.LargestImagePaint;
    const lcpRequest = lcpRequestByNavigationId.get(mainNavigation.args.data.navigationId);
    assert.isOk(lcpRequest);
    assert.strictEqual(lcpRequest.args.data.url, 'https://placehold.co/1000.jpg');
  });

  it('handles image paints which happen after the LCP event', async function() {
    const {data} = await TraceLoader.traceEngine(this, 'lcp-late-paint-event.json.gz');

    const {mainFrameNavigations} = data.Meta;
    // There is only one main frame navigation in this trace.
    assert.lengthOf(mainFrameNavigations, 1);
    const mainNavigation = mainFrameNavigations.at(0);
    assert.isOk(mainNavigation?.args.data?.navigationId);

    const {lcpRequestByNavigationId} = data.LargestImagePaint;
    const lcpRequest = lcpRequestByNavigationId.get(mainNavigation.args.data.navigationId);

    // There is a largest image paint event, but it happens after the LCP candidate
    // so it's ignored. The actual LCP is text.
    assert.isUndefined(lcpRequest);
  });

  it('selects the image request when an earlier preload for the same URL was not reused', async function() {
    const {data} = await TraceLoader.traceEngine(this, 'lcp-unused-preload.json.gz');

    const {mainFrameNavigations} = data.Meta;
    // There is only one main frame navigation in this trace.
    assert.lengthOf(mainFrameNavigations, 1);
    const mainNavigation = mainFrameNavigations.at(0);
    assert.isOk(mainNavigation?.args.data?.navigationId);

    const {lcpRequestByNavigationId} = data.LargestImagePaint;
    const lcpRequest = lcpRequestByNavigationId.get(mainNavigation.args.data.navigationId);
    assert.isOk(lcpRequest);
    // The preload for the same URL comes first and has a fetch priority hint of 'auto'.
    assert.isFalse(lcpRequest.args.data.isLinkPreload);
    assert.strictEqual(lcpRequest.args.data.fetchPriorityHint, 'high');
  });

  it('ignores an earlier request for the LCP image URL from another frame', async function() {
    const {data} = await TraceLoader.traceEngine(this, 'lcp-iframe-requests-image-first.json.gz');

    const {mainFrameNavigations} = data.Meta;
    // There is only one main frame navigation in this trace.
    assert.lengthOf(mainFrameNavigations, 1);
    const mainNavigation = mainFrameNavigations.at(0);
    assert.isOk(mainNavigation?.args.data?.navigationId);

    const {lcpRequestByNavigationId} = data.LargestImagePaint;
    const lcpRequest = lcpRequestByNavigationId.get(mainNavigation.args.data.navigationId);
    assert.isOk(lcpRequest);
    // The iframe requests the same URL with an image element before the main
    // frame does, and neither request is a preload.
    assert.strictEqual(lcpRequest.args.data.frame, data.Meta.mainFrameId);
  });
});
