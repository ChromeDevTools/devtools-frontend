// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {TraceLoader} from '../../../testing/TraceLoader.js';
import * as Trace from '../trace.js';

describe('FilmStrip', function() {
  setupLocaleHooks();
  /**
   * See `models/trace/types/TraceEvents.ts` for the type of `LegacyScreenshot`
   * and the comment explaining the differences in the "old" and "new" format.
   */
  describe('using the old screenshot format', () => {
    it('identifies the frames from a trace', async function() {
      const {data} = await TraceLoader.traceEngine(this, 'web-dev.json.gz');
      const filmStrip = Trace.Extras.FilmStrip.fromHandlerData(data);
      assert.lengthOf(filmStrip.frames, 5);
    });

    it('exposes the snapshot string for each frame', async function() {
      const {data} = await TraceLoader.traceEngine(this, 'web-dev.json.gz');
      const filmStrip = Trace.Extras.FilmStrip.fromHandlerData(data);
      assert.isTrue(filmStrip.frames.every(frame => {
        return Trace.Types.Events.isLegacySyntheticScreenshot(frame.screenshotEvent) &&
            typeof frame.screenshotEvent.args.dataUri === 'string' && frame.screenshotEvent.args.dataUri.length > 0;
      }));
    });

    it('can use a custom zero time to filter out screenshots', async function() {
      const {screenshotImageDataUri} = Trace.Handlers.ModelHandlers.Screenshots;
      const {data} = await TraceLoader.traceEngine(this, 'web-dev.json.gz');
      const filmStrip = Trace.Extras.FilmStrip.fromHandlerData(data);
      // Set a custom zero time after the first screenshot and ensure that we now only have four events.
      const newCustomZeroTime = Trace.Types.Timing.Micro(filmStrip.frames[0].screenshotEvent.ts + 1000);
      const newFilmStrip = Trace.Extras.FilmStrip.fromHandlerData(data, newCustomZeroTime);
      const toDataUri = (frame: Trace.Extras.FilmStrip.Frame): string => {
        if (Trace.Types.Events.isVideoScreenshot(frame.screenshotEvent)) {
          assert.fail('Expected JPEG screenshot');
        }
        return screenshotImageDataUri(frame.screenshotEvent);
      };
      // Check that the new film strip is all the frames other than the first, now we have set a custom time.
      assert.deepEqual(newFilmStrip.frames.map(toDataUri), [
        toDataUri(filmStrip.frames[1]),
        toDataUri(filmStrip.frames[2]),
        toDataUri(filmStrip.frames[3]),
        toDataUri(filmStrip.frames[4]),
      ]);
    });
  });

  describe('using the new screenshot format', () => {
    it('identifies the frames from a trace', async function() {
      const {data} = await TraceLoader.traceEngine(this, 'example-dot-com.json.gz');
      const filmStrip = Trace.Extras.FilmStrip.fromHandlerData(data);
      assert.lengthOf(filmStrip.frames, 2);
    });

    it('has an array of new screenshot events', async function() {
      const {data} = await TraceLoader.traceEngine(this, 'example-dot-com.json.gz');
      const filmStrip = Trace.Extras.FilmStrip.fromHandlerData(data);
      assert.isTrue(filmStrip.frames.every(f => Trace.Types.Events.isScreenshot(f.screenshotEvent)));
    });

    it('identifies frames and queries closest timestamps from AV1 video screenshots', async function() {
      if (this.timeout() > 0) {
        this.timeout(20_000);
      }
      const {data} = await TraceLoader.traceEngine(this, 'web-dev-screenshot-av1.json.gz');
      const filmStrip = Trace.Extras.FilmStrip.fromHandlerData(data);
      assert.lengthOf(filmStrip.frames, 7);
      assert.isTrue(filmStrip.frames.every(f => Trace.Types.Events.isVideoScreenshot(f.screenshotEvent)));

      const frameTimestamps = filmStrip.frames.map(frame => frame.screenshotEvent.ts);
      assert.deepEqual(frameTimestamps, frameTimestamps.toSorted((a, b) => a - b));

      // Query timestamp close to the first frame.
      const timestampNearestFirstFrame = Trace.Types.Timing.Micro(frameTimestamps[0] + 10);
      assert.strictEqual(Trace.Extras.FilmStrip.frameClosestToTimestamp(filmStrip, timestampNearestFirstFrame),
                         filmStrip.frames.at(0));

      // Query timestamp close to the fifth frame.
      const timestampNearestFifthFrame = Trace.Types.Timing.Micro(frameTimestamps[4] + 10);
      assert.strictEqual(Trace.Extras.FilmStrip.frameClosestToTimestamp(filmStrip, timestampNearestFifthFrame),
                         filmStrip.frames.at(4));

      // Query timestamp before any frames returns null.
      const timestampBeforeAnyFrames = Trace.Types.Timing.Micro(frameTimestamps[0] - 100);
      assert.isNull(Trace.Extras.FilmStrip.frameClosestToTimestamp(filmStrip, timestampBeforeAnyFrames));
    });
  });

  it('caches the film strip based on the trace data and the zero time', async function() {
    const {data} = await TraceLoader.traceEngine(this, 'web-dev.json.gz');
    const filmStrip1 = Trace.Extras.FilmStrip.fromHandlerData(data);
    const filmStrip2 = Trace.Extras.FilmStrip.fromHandlerData(data);
    // It is from cache so you get back the exact same object.
    assert.strictEqual(filmStrip1, filmStrip2);

    const filmStrip3 = Trace.Extras.FilmStrip.fromHandlerData(data, Trace.Types.Timing.Micro(0));
    const filmStrip4 = Trace.Extras.FilmStrip.fromHandlerData(data, Trace.Types.Timing.Micro(5));
    // Not equal as the calls had different start times.
    assert.notStrictEqual(filmStrip3, filmStrip4);
  });

  it('can return the frame closest to a given timestamp', async function() {
    const {data} = await TraceLoader.traceEngine(this, 'web-dev.json.gz');
    const filmStrip = Trace.Extras.FilmStrip.fromHandlerData(data);
    const frameTimestamps = filmStrip.frames.map(frame => frame.screenshotEvent.ts);
    assert.deepEqual(frameTimestamps, [1020034823345, 1020034961883, 1020035045298, 1020035061981, 1020035112030]);

    const timestampNearestFirstFrame = Trace.Types.Timing.Micro(frameTimestamps[0] + 10);
    assert.strictEqual(
        Trace.Extras.FilmStrip.frameClosestToTimestamp(filmStrip, timestampNearestFirstFrame), filmStrip.frames.at(0));
    const timestampNearestThirdFrame = Trace.Types.Timing.Micro(frameTimestamps[2] + 10);
    assert.strictEqual(
        Trace.Extras.FilmStrip.frameClosestToTimestamp(filmStrip, timestampNearestThirdFrame), filmStrip.frames.at(2));

    const timestampBeforeAnyFrames = Trace.Types.Timing.Micro(frameTimestamps[0] - 100);
    assert.isNull(Trace.Extras.FilmStrip.frameClosestToTimestamp(filmStrip, timestampBeforeAnyFrames));
  });
});
