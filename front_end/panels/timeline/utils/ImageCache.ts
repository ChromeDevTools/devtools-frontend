// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Trace from '../../../models/trace/trace.js';

type ScreenshotEvent =
    Trace.Types.Events.LegacySyntheticScreenshot|Trace.Types.Events.Screenshot|Trace.Types.Events.VideoScreenshot;

const imageCache = new WeakMap<ScreenshotEvent, HTMLImageElement|null>();
export const emitter: EventTarget = new EventTarget();

/**
 * Synchronously returns an image, or return `null` while queuing up an async load of that image.
 * If the image load fails, we cache a null to avoid reattempts.
 */
export function getOrQueue(screenshot: ScreenshotEvent): HTMLImageElement|null {
  if (imageCache.has(screenshot)) {
    return imageCache.get(screenshot) ?? null;
  }

  if (Trace.Types.Events.isVideoScreenshot(screenshot)) {
    imageCache.set(screenshot, null);
    return null;
  }

  const uri = Trace.Handlers.ModelHandlers.Screenshots.screenshotImageDataUri(screenshot);

  loadImage(uri)
      .then(imageOrNull => {
        imageCache.set(screenshot, imageOrNull);
        emitter.dispatchEvent(new CustomEvent('screenshot-loaded', {detail: {screenshot, image: imageOrNull}}));
      })
      .catch(() => {});
  return null;
}

/** Load an image (probably data URI). If it fails, resolve with null. */
function loadImage(url: string): Promise<HTMLImageElement|null> {
  return new Promise(resolve => {
    const image = new Image();
    image.addEventListener('load', () => resolve(image));
    image.addEventListener('error', () => resolve(null));
    image.src = url;
  });
}

/** Populate the cache ahead of use, to allow for getOrQueue to synchronously return images. */
export function preload(screenshots: ScreenshotEvent[]): Promise<void[]> {
  const promises = screenshots.map(screenshot => {
    if (imageCache.has(screenshot)) {
      return;
    }
    if (Trace.Types.Events.isVideoScreenshot(screenshot)) {
      imageCache.set(screenshot, null);
      return;
    }
    const uri = Trace.Handlers.ModelHandlers.Screenshots.screenshotImageDataUri(screenshot);
    return loadImage(uri).then(image => {
      imageCache.set(screenshot, image);
      return;
    });
  });
  return Promise.all(promises);
}

export const cacheForTesting: WeakMap<ScreenshotEvent, HTMLImageElement|null> = imageCache;
export const loadImageForTesting: typeof loadImage = loadImage;
