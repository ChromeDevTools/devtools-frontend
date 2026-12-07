// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Common from '../../../../core/common/common.js';
import * as Platform from '../../../../core/platform/platform.js';
import * as TextUtils from '../../../../core/text_utils/text_utils.js';
import * as Workspace from '../../../../models/workspace/workspace.js';
import {renderElementIntoDOM} from '../../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import {createContentProviderUISourceCode} from '../../../../testing/UISourceCodeHelpers.js';
import {render} from '../../../lit/lit.js';

import * as SourceFrame from './source_frame.js';

const {urlString} = Platform.DevToolsPath;

// 10x20 red PNG image (81 bytes)
const IMAGE_BASE64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAUCAYAAAC07qxWAAAAGElEQVR4nGP4z8DwnxjMMKpwVOGoQhAGAEf2joBDcsOVAAAAAElFTkSuQmCC';

describe('ImageView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('shows size, dimensions, aspect ratio, and mime type in toolbar items after image loads', async () => {
    const contentData = new TextUtils.ContentData.ContentData(IMAGE_BASE64, true, 'image/png');
    const contentProvider = new TextUtils.StaticContentProvider.StaticContentProvider(
        urlString`http://example.com/image.png`, Common.ResourceType.resourceTypes.Image,
        () => Promise.resolve(contentData));

    const imageView = new SourceFrame.ImageView.ImageView('image/png', contentProvider);

    const toolbarItemsTemplate = await imageView.toolbarItems();
    const toolbarContainer = document.createElement('div');
    render(toolbarItemsTemplate, toolbarContainer);

    const toolbarTexts =
        Array.from(toolbarContainer.querySelectorAll('.toolbar-text')).map(el => el.textContent?.trim());
    assert.include(toolbarTexts, '81\u00a0B');
    assert.include(toolbarTexts, '10 × 20');
    assert.include(toolbarTexts, Platform.NumberUtilities.aspectRatio(10, 20));
    assert.include(toolbarTexts, 'image/png');

    imageView.disposeView();
  });

  it('resolves toolbarItems even when image fails to load', async () => {
    const contentData = new TextUtils.ContentData.ContentData('not-an-image', true, 'image/png');
    const contentProvider = new TextUtils.StaticContentProvider.StaticContentProvider(
        urlString`http://example.com/broken.png`, Common.ResourceType.resourceTypes.Image,
        () => Promise.resolve(contentData));

    const imageView = new SourceFrame.ImageView.ImageView('image/png', contentProvider);

    const toolbarItemsTemplate = await imageView.toolbarItems();
    const toolbarContainer = document.createElement('div');
    render(toolbarItemsTemplate, toolbarContainer);

    const toolbarTexts =
        Array.from(toolbarContainer.querySelectorAll('.toolbar-text')).map(el => el.textContent?.trim());
    assert.include(toolbarTexts, 'image/png');

    imageView.disposeView();
  });

  it('dispatches TOOLBAR_ITEMS_CHANGED when working copy is committed while shown', async () => {
    const {uiSourceCode} = createContentProviderUISourceCode({
      url: urlString`http://example.com/image.png`,
      mimeType: 'image/png',
      content: IMAGE_BASE64,
    });
    const imageView = new SourceFrame.ImageView.ImageView('image/png', uiSourceCode);
    assert.isFalse(uiSourceCode.hasEventListeners(Workspace.UISourceCode.Events.WorkingCopyCommitted));

    renderElementIntoDOM(imageView);
    assert.isTrue(uiSourceCode.hasEventListeners(Workspace.UISourceCode.Events.WorkingCopyCommitted));

    const toolbarItemsPromise = new Promise<void>(resolve => {
      imageView.addEventListener(SourceFrame.ImageView.Events.TOOLBAR_ITEMS_CHANGED, () => resolve());
    });

    uiSourceCode.setWorkingCopy('new-content');
    uiSourceCode.commitWorkingCopy();

    await toolbarItemsPromise;
    imageView.detach();
    assert.isFalse(uiSourceCode.hasEventListeners(Workspace.UISourceCode.Events.WorkingCopyCommitted));
  });

  it('dispatches TOOLBAR_ITEMS_CHANGED when re-shown after working copy is committed while hidden', async () => {
    const {uiSourceCode} = createContentProviderUISourceCode({
      url: urlString`http://example.com/image.png`,
      mimeType: 'image/png',
      content: IMAGE_BASE64,
    });
    const imageView = new SourceFrame.ImageView.ImageView('image/png', uiSourceCode);
    renderElementIntoDOM(imageView);
    await imageView.toolbarItems();

    let toolbarItemsChanged = false;
    imageView.addEventListener(SourceFrame.ImageView.Events.TOOLBAR_ITEMS_CHANGED, () => {
      toolbarItemsChanged = true;
    });

    imageView.detach();
    uiSourceCode.setWorkingCopy('new-content');
    uiSourceCode.commitWorkingCopy();

    renderElementIntoDOM(imageView);
    await imageView.toolbarItems();

    assert.isTrue(toolbarItemsChanged, 'Expected TOOLBAR_ITEMS_CHANGED to be dispatched');
    imageView.detach();
  });

  it('waits for in-flight image load when toolbarItems is called concurrently with wasShown', async () => {
    const contentData = new TextUtils.ContentData.ContentData(IMAGE_BASE64, true, 'image/png');
    const contentProvider = new TextUtils.StaticContentProvider.StaticContentProvider(
        urlString`http://example.com/image.png`, Common.ResourceType.resourceTypes.Image,
        () => Promise.resolve(contentData));

    const imageView = new SourceFrame.ImageView.ImageView('image/png', contentProvider);
    imageView.wasShown();

    const toolbarItemsTemplate = await imageView.toolbarItems();
    const toolbarContainer = document.createElement('div');
    render(toolbarItemsTemplate, toolbarContainer);

    const toolbarTexts =
        Array.from(toolbarContainer.querySelectorAll('.toolbar-text')).map(el => el.textContent?.trim());
    assert.include(toolbarTexts, '81\u00a0B');
    assert.include(toolbarTexts, '10 × 20');
    assert.include(toolbarTexts, Platform.NumberUtilities.aspectRatio(10, 20));
    assert.include(toolbarTexts, 'image/png');

    imageView.disposeView();
  });

  it('shows unavailable fallback instead of a blob: URL for oversized SVGs', async () => {
    const largeSvgContent = '<svg>' +
        'a'.repeat(1024 * 1024 + 1) + '</svg>';
    const contentData = new TextUtils.ContentData.ContentData(largeSvgContent, false, 'image/svg+xml');
    const contentProvider = new TextUtils.StaticContentProvider.StaticContentProvider(
        urlString`https://example.com/large.svg`, Common.ResourceType.resourceTypes.Image,
        () => Promise.resolve(contentData));

    const imageView = new SourceFrame.ImageView.ImageView('image/svg+xml', contentProvider);
    renderElementIntoDOM(imageView);
    await imageView.toolbarItems();

    const img = imageView.contentElement.querySelector('img.resource-image-view') as HTMLImageElement | null;
    assert.exists(img);
    assert.isTrue(img.hidden);
    assert.isFalse(img.hasAttribute('src'));

    const unavailableLink = imageView.contentElement.querySelector('.resource-image-unavailable');
    assert.exists(unavailableLink);
    assert.isFalse(unavailableLink.classList.contains('hidden'));
    assert.strictEqual(unavailableLink.getAttribute('href'), 'https://example.com/large.svg');

    imageView.detach();
  });
});
