// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../../core/common/common.js';
import * as Helpers from '../helpers/helpers.js';
import * as Types from '../types/types.js';

import type {HandlerName} from './types.js';

let legacyScreenshotEvents: Types.Events.LegacyScreenshot[] = [];
let modernScreenshotEvents: Types.Events.Screenshot[] = [];
let videoScreenshotEvents: Types.Events.VideoScreenshot[] = [];
let syntheticScreenshots: Types.Events.LegacySyntheticScreenshot[] = [];
const decodedBitmaps = new WeakMap<Types.Events.VideoScreenshot, Promise<DecodedImageBitmap|null>>();

export interface DecodedImageBitmap {
  readonly width: number;
  readonly height: number;
  close(): void;
}

interface DecodedVideoFrame {
  timestamp: number;
  close(): void;
}

/**
 * Minimal structural types for WebCodecs globals (`VideoDecoder`,
 * `EncodedVideoChunk`, `createImageBitmap`). `models/trace` compiles for both
 * browser and Node targets (where DOM/WebCodecs lib types are absent), so this
 * narrows `globalThis` safely at compile time and lets `decodeAv1Screenshots`
 * bail out cleanly when running in Node.
 */
interface WebCodecsEnvironment {
  globalThis?: unknown;
  createImageBitmap?: ((image: DecodedVideoFrame) => Promise<DecodedImageBitmap>)|unknown;
  // eslint-disable-next-line @typescript-eslint/naming-convention
  VideoDecoder?: new(init: {output: (frame: DecodedVideoFrame) => void, error: (err: Error) => void}) => {
    configure(config: {codec: string, hardwareAcceleration?: 'no-preference'|'prefer-hardware'|'prefer-software'}):
        void, decode(chunk: unknown): void, flush(): Promise<void>, close(): void, state: string,
  };
  // eslint-disable-next-line @typescript-eslint/naming-convention
  EncodedVideoChunk?: new(init: {type: 'key'|'delta', timestamp: number, data: Uint8Array}) => unknown;
}

export function reset(): void {
  legacyScreenshotEvents = [];
  syntheticScreenshots = [];
  modernScreenshotEvents = [];
  videoScreenshotEvents = [];
}

export function handleEvent(event: Types.Events.Event): void {
  if (Types.Events.isLegacyScreenshot(event)) {
    legacyScreenshotEvents.push(event);
  } else if (Types.Events.isVideoScreenshot(event)) {
    videoScreenshotEvents.push(event);
  } else if (Types.Events.isScreenshot(event)) {
    modernScreenshotEvents.push(event);
  }
}

/**
 * Decodes AV1 video-encoded screenshot chunks (`args.av1_chunk`) into
 * `ImageBitmap`s via WebCodecs.
 *
 * Traces can contain three screenshot formats:
 * 1. Legacy `OBJECT_SNAPSHOT` JPEG screenshots (`legacySyntheticScreenshots`).
 * 2. Modern instant-event JPEG screenshots (`args.snapshot`).
 * 3. Modern `VideoScreenshot` AV1 video screenshots (`args.av1_chunk`).
 *
 * AV1 frames arrive as Groups of Pictures (GOPs): a keyframe followed by the
 * delta frames that depend on it. Leading orphan delta frames (for example
 * after ring-buffer wraparound) are discarded before decoding.
 */
async function decodeAv1Screenshots(): Promise<void> {
  // Groups of Pictures (GOPs): each group starts with a keyframe followed by
  // its dependent delta frames for the same `source_id`.
  const groupsOfPictures: Types.Events.VideoScreenshot[][] = [];
  const activeGroupBySource = new Map<number, Types.Events.VideoScreenshot[]>();
  videoScreenshotEvents = videoScreenshotEvents.filter(event => {
    let groupOfPictures = activeGroupBySource.get(event.args.source_id);
    if (event.args.key_frame) {
      groupOfPictures = [];
      groupsOfPictures.push(groupOfPictures);
      activeGroupBySource.set(event.args.source_id, groupOfPictures);
    }
    if (!groupOfPictures) {
      // Leading orphan delta frame before the first keyframe (e.g. after ring-buffer wraparound).
      return false;
    }
    groupOfPictures.push(event);
    return true;
  });

  const {VideoDecoder, EncodedVideoChunk, createImageBitmap}: WebCodecsEnvironment = globalThis;
  if (!VideoDecoder || !EncodedVideoChunk || typeof createImageBitmap !== 'function') {
    return;
  }

  await Promise.all(groupsOfPictures.map(async groupOfPictures => {
    const bitmapPromises: Array<Promise<DecodedImageBitmap|null>> = [];
    const decoder = new VideoDecoder({
      output(frame: DecodedVideoFrame) {
        const event = groupOfPictures[frame.timestamp];
        if (event) {
          const bitmapPromise = createImageBitmap(frame).catch(() => null).finally(() => frame.close());
          decodedBitmaps.set(event, bitmapPromise);
          bitmapPromises.push(bitmapPromise);
        } else {
          frame.close();
        }
      },
      error(err: Error) {
        console.error('Failed to decode trace AV1 screenshot', err);
      },
    });

    try {
      decoder.configure({codec: 'av01.0.04M.08', hardwareAcceleration: 'prefer-software'});

      for (let i = 0; i < groupOfPictures.length; i++) {
        if (decoder.state === 'closed') {
          break;
        }
        const event = groupOfPictures[i];
        decoder.decode(new EncodedVideoChunk({
          type: event.args.key_frame ? 'key' : 'delta',
          timestamp: i,
          data: Common.Base64.decode(event.args.av1_chunk),
        }));
      }

      if (decoder.state !== 'closed') {
        await decoder.flush();
      }
    } catch (err) {
      console.error('Failed to decode trace AV1 screenshot', err);
    } finally {
      if (decoder.state !== 'closed') {
        decoder.close();
      }
      await Promise.all(bitmapPromises);
    }
  }));
}

export async function finalize(): Promise<void> {
  for (const snapshotEvent of legacyScreenshotEvents) {
    const {cat, name, ph, pid, tid} = snapshotEvent;
    const syntheticEvent =
        Helpers.SyntheticEvents.SyntheticEventsManager.registerSyntheticEvent<Types.Events.LegacySyntheticScreenshot>({
          rawSourceEvent: snapshotEvent,
          cat,
          name,
          ph,
          pid,
          tid,
          // TODO(paulirish, crbug.com/41363012): fix snapshot timestamps.
          ts: snapshotEvent.ts,
          args: {
            dataUri: `data:image/jpg;base64,${snapshotEvent.args.snapshot}`,
          },
        });
    syntheticScreenshots.push(syntheticEvent);
  }

  await decodeAv1Screenshots();
}

/**
 * Returns the decoded `ImageBitmap` for an AV1 video screenshot event, or
 * `null` if decoding failed or WebCodecs decoding is unavailable.
 */
export async function screenshotImageBitmap(event: Types.Events.VideoScreenshot): Promise<DecodedImageBitmap|null> {
  return await (decodedBitmaps.get(event) ?? null);
}

/** Returns a JPEG `data:` URI for legacy or modern JPEG screenshot events. */
export function screenshotImageDataUri(event: Types.Events.LegacySyntheticScreenshot|Types.Events.Screenshot): string {
  if (Types.Events.isLegacySyntheticScreenshot(event)) {
    return event.args.dataUri;
  }
  return `data:image/jpg;base64,${event.args.snapshot}`;
}

export interface Data {
  // These are nullable because in January 2025 a CL in Chromium
  // crrev.com/c/6197645 landed which changed the format of screenshots. For a
  // given trace, it can have either "legacy" screenshot events, or "modern"
  // screenshot events, but no trace can ever contain both.
  // So, if either of these arrays are empty, we instead return `null`. This forces consumers to check the presence of the array.
  // Traces can have no screenshots if the trace category is not enabled, so it
  // is possible for a trace to return null for both of these arrays.
  legacySyntheticScreenshots: Types.Events.LegacySyntheticScreenshot[]|null;
  // If both categories are recorded together, `videoScreenshotEvents` is preferred.
  screenshots: Array<Types.Events.Screenshot|Types.Events.VideoScreenshot>|null;
}

export function data(): Data {
  return {
    legacySyntheticScreenshots: syntheticScreenshots.length ? syntheticScreenshots : null,
    screenshots: videoScreenshotEvents.length ? videoScreenshotEvents :
                                                (modernScreenshotEvents.length ? modernScreenshotEvents : null),
  };
}

export function deps(): HandlerName[] {
  return ['Meta'];
}
