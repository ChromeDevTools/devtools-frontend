// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../../core/common/common.js';
import * as Helpers from '../helpers/helpers.js';
import * as Types from '../types/types.js';
let legacyScreenshotEvents = [];
let modernScreenshotEvents = [];
let videoScreenshotEvents = [];
let syntheticScreenshots = [];
const decodedBitmaps = new WeakMap();
export function reset() {
    legacyScreenshotEvents = [];
    syntheticScreenshots = [];
    modernScreenshotEvents = [];
    videoScreenshotEvents = [];
}
export function handleEvent(event) {
    if (Types.Events.isLegacyScreenshot(event)) {
        legacyScreenshotEvents.push(event);
    }
    else if (Types.Events.isVideoScreenshot(event)) {
        videoScreenshotEvents.push(event);
    }
    else if (Types.Events.isScreenshot(event)) {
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
async function decodeAv1Screenshots() {
    // Groups of Pictures (GOPs): each group starts with a keyframe followed by
    // its dependent delta frames for the same `source_id`.
    const groupsOfPictures = [];
    const activeGroupBySource = new Map();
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
    const { VideoDecoder, EncodedVideoChunk, createImageBitmap } = globalThis;
    if (!VideoDecoder || !EncodedVideoChunk || typeof createImageBitmap !== 'function') {
        return;
    }
    await Promise.all(groupsOfPictures.map(async (groupOfPictures) => {
        const bitmapPromises = [];
        const decoder = new VideoDecoder({
            output(frame) {
                const event = groupOfPictures[frame.timestamp];
                if (event) {
                    const bitmapPromise = createImageBitmap(frame).catch(() => null).finally(() => frame.close());
                    decodedBitmaps.set(event, bitmapPromise);
                    bitmapPromises.push(bitmapPromise);
                }
                else {
                    frame.close();
                }
            },
            error(err) {
                console.error('Failed to decode trace AV1 screenshot', err);
            },
        });
        try {
            decoder.configure({ codec: 'av01.0.04M.08', hardwareAcceleration: 'prefer-software' });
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
        }
        catch (err) {
            console.error('Failed to decode trace AV1 screenshot', err);
        }
        finally {
            if (decoder.state !== 'closed') {
                decoder.close();
            }
            await Promise.all(bitmapPromises);
        }
    }));
}
export async function finalize() {
    for (const snapshotEvent of legacyScreenshotEvents) {
        const { cat, name, ph, pid, tid } = snapshotEvent;
        const syntheticEvent = Helpers.SyntheticEvents.SyntheticEventsManager.registerSyntheticEvent({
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
export async function screenshotImageBitmap(event) {
    return await (decodedBitmaps.get(event) ?? null);
}
/** Returns a JPEG `data:` URI for legacy or modern JPEG screenshot events. */
export function screenshotImageDataUri(event) {
    if (Types.Events.isLegacySyntheticScreenshot(event)) {
        return event.args.dataUri;
    }
    return `data:image/jpg;base64,${event.args.snapshot}`;
}
export function data() {
    return {
        legacySyntheticScreenshots: syntheticScreenshots.length ? syntheticScreenshots : null,
        screenshots: videoScreenshotEvents.length ? videoScreenshotEvents :
            (modernScreenshotEvents.length ? modernScreenshotEvents : null),
    };
}
export function deps() {
    return ['Meta'];
}
//# sourceMappingURL=ScreenshotsHandler.js.map