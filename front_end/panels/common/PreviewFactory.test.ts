// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as SourceFrame from '../../ui/legacy/components/source_frame/source_frame.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as PanelsCommon from './common.js';

const {urlString} = Platform.DevToolsPath;

function createProvider(
    contentType: Common.ResourceType.ResourceType,
    contentData: TextUtils.ContentData.ContentDataOrError): TextUtils.StaticContentProvider.StaticContentProvider {
  return new TextUtils.StaticContentProvider.StaticContentProvider(urlString`http://example.com/resource`, contentType,
                                                                   () => Promise.resolve(contentData));
}

describe('PreviewFactory', () => {
  setupGlobalTestUniverseHooks();
  setupLocaleHooks();
  it('creates an ImageView for image resources', async () => {
    const provider = createProvider(Common.ResourceType.resourceTypes.Image,
                                    new TextUtils.ContentData.ContentData('', true, 'image/png'));

    const preview = await PanelsCommon.PreviewFactory.PreviewFactory.createPreview(provider, 'image/png');

    assert.instanceOf(preview, SourceFrame.ImageView.ImageView);
  });

  it('creates a FontView for font resources', async () => {
    const provider = createProvider(Common.ResourceType.resourceTypes.Font,
                                    new TextUtils.ContentData.ContentData('', true, 'font/woff2'));

    const preview = await PanelsCommon.PreviewFactory.PreviewFactory.createPreview(provider, 'font/woff2');

    assert.instanceOf(preview, SourceFrame.FontView.FontView);
  });

  it('falls back to the provider content type when the MIME type maps to Other', async () => {
    const provider = createProvider(Common.ResourceType.resourceTypes.Image,
                                    new TextUtils.ContentData.ContentData('', true, 'image/png'));

    const preview =
        await PanelsCommon.PreviewFactory.PreviewFactory.createPreview(provider, 'application/octet-stream');

    assert.instanceOf(preview, SourceFrame.ImageView.ImageView);
  });

  it('shows an empty widget with the error when loading content fails', async () => {
    const provider = createProvider(Common.ResourceType.resourceTypes.XHR, {error: 'Network failure'});

    const preview = await PanelsCommon.PreviewFactory.PreviewFactory.createPreview(provider, 'text/plain');

    assert.instanceOf(preview, UI.EmptyWidget.EmptyWidget);
    assert.strictEqual(preview.header, 'Failed to load data');
    assert.strictEqual(preview.text, 'Network failure');
  });

  it('returns null for non-text content', async () => {
    const provider = createProvider(Common.ResourceType.resourceTypes.XHR,
                                    new TextUtils.ContentData.ContentData('AAEC', true, 'application/octet-stream'));

    const preview =
        await PanelsCommon.PreviewFactory.PreviewFactory.createPreview(provider, 'application/octet-stream');

    assert.isNull(preview);
  });

  it('shows an empty widget when there is nothing to preview', async () => {
    const provider = createProvider(Common.ResourceType.resourceTypes.XHR,
                                    new TextUtils.ContentData.ContentData('', false, 'text/plain'));

    const preview = await PanelsCommon.PreviewFactory.PreviewFactory.createPreview(provider, 'text/plain');

    assert.instanceOf(preview, UI.EmptyWidget.EmptyWidget);
    assert.strictEqual(preview.header, 'Nothing to preview');
    assert.strictEqual(preview.text, '');
  });

  it('creates a searchable XML view for XML content', async () => {
    const provider = createProvider(Common.ResourceType.resourceTypes.XHR,
                                    new TextUtils.ContentData.ContentData('<root><child/></root>', false, 'text/xml'));

    const preview = await PanelsCommon.PreviewFactory.PreviewFactory.createPreview(provider, 'text/xml');

    assert.instanceOf(preview, UI.SearchableView.SearchableView);
    assert.instanceOf(preview.searchProvider, SourceFrame.XMLView.XMLView);
  });

  it('creates a searchable JSON view for JSON content', async () => {
    const provider =
        createProvider(Common.ResourceType.resourceTypes.XHR,
                       new TextUtils.ContentData.ContentData('{"key": "value"}', false, 'application/json'));

    const preview = await PanelsCommon.PreviewFactory.PreviewFactory.createPreview(provider, 'application/json');

    assert.instanceOf(preview, UI.SearchableView.SearchableView);
    assert.instanceOf(preview.searchProvider, SourceFrame.JSONView.JSONView);
  });

  it('creates a searchable source frame for plain text content', async () => {
    const provider = createProvider(Common.ResourceType.resourceTypes.XHR,
                                    new TextUtils.ContentData.ContentData('plain text', false, 'text/plain'));

    const preview = await PanelsCommon.PreviewFactory.PreviewFactory.createPreview(provider, 'text/plain');

    assert.instanceOf(preview, SourceFrame.ResourceSourceFrame.SearchableContainer);
  });
});
