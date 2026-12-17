// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import {TraceLoader} from '../../../testing/TraceLoader.js';
import * as Trace from '../trace.js';

describe('ScreenshotsHandler', function() {
  if (this.timeout() > 0) {
    this.timeout(20_000);
  }
  beforeEach(async function() {
    Trace.Handlers.ModelHandlers.Meta.reset();
    Trace.Handlers.ModelHandlers.Screenshots.reset();
  });
  afterEach(function() {
    Trace.Handlers.ModelHandlers.Screenshots.reset();
  });
  describe('supporting old and new screenshot formats', () => {
    async function runHandler(events: readonly Trace.Types.Events.Event[]) {
      Trace.Helpers.SyntheticEvents.SyntheticEventsManager.createAndActivate(events);

      for (const event of events) {
        Trace.Handlers.ModelHandlers.Meta.handleEvent(event);
        Trace.Handlers.ModelHandlers.Screenshots.handleEvent(event);
      }

      await Trace.Handlers.ModelHandlers.Meta.finalize();
      await Trace.Handlers.ModelHandlers.Screenshots.finalize();
    }

    it('finds the screenshots in traces using the OBJECT_SNAPSHOT screenshot format', async function() {
      const events = await TraceLoader.rawEvents(this, 'web-dev-with-commit.json.gz');
      await runHandler(events);
      const data = Trace.Handlers.ModelHandlers.Screenshots.data();
      assert.isOk(data.legacySyntheticScreenshots);
      assert.isNull(data.screenshots);
      assert.lengthOf(data.legacySyntheticScreenshots, 18);
    });

    // TODO: leave explainer comment here
    it('finds the screenshots in traces using the new instant event screenshot format', async function() {
      const events = await TraceLoader.rawEvents(this, 'web-dev-screenshot-source-ids.json.gz');
      await runHandler(events);
      const data = Trace.Handlers.ModelHandlers.Screenshots.data();
      assert.isOk(data.screenshots);
      assert.isNull(data.legacySyntheticScreenshots);
      assert.lengthOf(data.screenshots, 20);
    });

    it('finds the screenshots in traces using the AV1 video screenshot format', async function() {
      const events = await TraceLoader.rawEvents(this, 'web-dev-screenshot-av1.json.gz');
      await runHandler(events);
      const data = Trace.Handlers.ModelHandlers.Screenshots.data();
      assert.isOk(data.screenshots);
      assert.isNull(data.legacySyntheticScreenshots);
      const videoScreenshots = data.screenshots.filter(Trace.Types.Events.isVideoScreenshot);
      assert.lengthOf(videoScreenshots, 7);

      Trace.Handlers.ModelHandlers.Screenshots.reset();
      const resetData = Trace.Handlers.ModelHandlers.Screenshots.data();
      assert.isNull(resetData.screenshots);
      assert.isNull(resetData.legacySyntheticScreenshots);

      if (!('VideoDecoder' in globalThis)) {
        return;
      }
      const bitmaps = await Promise.all(
          videoScreenshots.map(s => Trace.Handlers.ModelHandlers.Screenshots.screenshotImageBitmap(s)));
      assert.isTrue(bitmaps.every(b => b !== null && b.width === 498 && b.height === 378));
    });

    it('handles ring-buffer wraparound by discarding orphan delta frames before the first keyframe', async function() {
      // Chunks: first chunk is keyframe (red), second chunk is delta (green).
      const redKeyChunk = 'EgAKDAAAAAKv/4A0QENAYTIZEGVAPPPPFBJEtJyH7+mIn6YCg6gUEjhwQA==';
      const greenDeltaChunk = 'EgAyJzDAQP34JtA8AgABAAAAAAAAAC6664oNEgAAQhJHeusuplKkZiD+2A==';

      // Synthesize events simulating a trace buffer wraparound where leading delta frames exist
      // without an initial keyframe (including across multiple source_ids), followed by valid keyframes and deltas.
      const syntheticEvents = [
        {ts: 1000, source_id: 1, seq: 1, key_frame: false, chunk: greenDeltaChunk},
        {ts: 2000, source_id: 1, seq: 2, key_frame: false, chunk: greenDeltaChunk},
        {ts: 3000, source_id: 1, seq: 3, key_frame: true, chunk: redKeyChunk},
        {ts: 3500, source_id: 2, seq: 1, key_frame: false, chunk: greenDeltaChunk},
        {ts: 4000, source_id: 1, seq: 4, key_frame: false, chunk: greenDeltaChunk},
      ].map((f): Trace.Types.Events.VideoScreenshot => ({
              name: Trace.Types.Events.Name.VIDEO_SCREENSHOT,
              cat: 'disabled-by-default-devtools.video_screenshot',
              ph: Trace.Types.Events.Phase.INSTANT,
              ts: Trace.Types.Timing.Micro(f.ts),
              pid: Trace.Types.Events.ProcessID(1),
              tid: Trace.Types.Events.ThreadID(1),
              s: Trace.Types.Events.Scope.THREAD,
              args: {
                source_id: f.source_id,
                frame_sequence: f.seq,
                expected_display_time: Trace.Types.Timing.Micro(f.ts),
                key_frame: f.key_frame,
                av1_chunk: f.chunk,
              },
            }));
      await runHandler(syntheticEvents);

      const data = Trace.Handlers.ModelHandlers.Screenshots.data();
      assert.isOk(data.screenshots);
      const videoScreenshots = data.screenshots.filter(Trace.Types.Events.isVideoScreenshot);
      assert.lengthOf(videoScreenshots, 2);
      assert.strictEqual(videoScreenshots[0].ts, Trace.Types.Timing.Micro(3000));
      assert.strictEqual(videoScreenshots[1].ts, Trace.Types.Timing.Micro(4000));

      if (!('VideoDecoder' in globalThis)) {
        return;
      }
      const bitmaps = await Promise.all(
          videoScreenshots.map(s => Trace.Handlers.ModelHandlers.Screenshots.screenshotImageBitmap(s)));
      assert.isTrue(bitmaps.every(b => b !== null && b.width > 0 && b.height > 0));
    });

    it('recovers cleanly from malformed base64 or corrupt AV1 chunks without failing finalize', async function() {
      const consoleErrorStub = sinon.stub(console, 'error');
      const redKeyChunk = 'EgAKDAAAAAKv/4A0QENAYTIZEGVAPPPPFBJEtJyH7+mIn6YCg6gUEjhwQA==';
      const syntheticEvents = [
        {ts: 1000, source_id: 1, seq: 1, key_frame: true, chunk: '!!!not-valid-base64!!!'},
        {ts: 2000, source_id: 2, seq: 1, key_frame: true, chunk: redKeyChunk},
      ].map((f): Trace.Types.Events.VideoScreenshot => ({
              name: Trace.Types.Events.Name.VIDEO_SCREENSHOT,
              cat: 'disabled-by-default-devtools.video_screenshot',
              ph: Trace.Types.Events.Phase.INSTANT,
              ts: Trace.Types.Timing.Micro(f.ts),
              pid: Trace.Types.Events.ProcessID(1),
              tid: Trace.Types.Events.ThreadID(1),
              s: Trace.Types.Events.Scope.THREAD,
              args: {
                source_id: f.source_id,
                frame_sequence: f.seq,
                expected_display_time: Trace.Types.Timing.Micro(f.ts),
                key_frame: f.key_frame,
                av1_chunk: f.chunk,
              },
            }));

      await runHandler(syntheticEvents);
      const data = Trace.Handlers.ModelHandlers.Screenshots.data();
      assert.isOk(data.screenshots);
      const videoScreenshots = data.screenshots.filter(Trace.Types.Events.isVideoScreenshot);
      assert.lengthOf(videoScreenshots, 2);

      if (!('VideoDecoder' in globalThis)) {
        return;
      }
      sinon.assert.called(consoleErrorStub);
      assert.isNull(await Trace.Handlers.ModelHandlers.Screenshots.screenshotImageBitmap(videoScreenshots[0]));
      const validBitmap = await Trace.Handlers.ModelHandlers.Screenshots.screenshotImageBitmap(videoScreenshots[1]);
      assert.isNotNull(validBitmap);
      assert.isAbove(validBitmap.width, 0);
    });

    describe('mixed JPEG and AV1 screenshot events', () => {
      const redKeyChunk = 'EgAKDAAAAAKv/4A0QENAYTIZEGVAPPPPFBJEtJyH7+mIn6YCg6gUEjhwQA==';
      const greenDeltaChunk = 'EgAyJzDAQP34JtA8AgABAAAAAAAAAC6664oNEgAAQhJHeusuplKkZiD+2A==';
      const jpegEvent: Trace.Types.Events.Screenshot = {
        name: Trace.Types.Events.Name.SCREENSHOT,
        cat: 'disabled-by-default-devtools.screenshot',
        ph: Trace.Types.Events.Phase.INSTANT,
        ts: Trace.Types.Timing.Micro(1500),
        pid: Trace.Types.Events.ProcessID(1),
        tid: Trace.Types.Events.ThreadID(1),
        s: Trace.Types.Events.Scope.THREAD,
        args: {
          source_id: 1,
          frame_sequence: 1,
          expected_display_time: Trace.Types.Timing.Micro(1500),
          snapshot: 'dGVzdA==',
        },
      };
      const makeVideoEvent =
          (ts: number, seq: number, keyFrame: boolean, chunk: string): Trace.Types.Events.VideoScreenshot => ({
            name: Trace.Types.Events.Name.VIDEO_SCREENSHOT,
            cat: 'disabled-by-default-devtools.video_screenshot',
            ph: Trace.Types.Events.Phase.INSTANT,
            ts: Trace.Types.Timing.Micro(ts),
            pid: Trace.Types.Events.ProcessID(1),
            tid: Trace.Types.Events.ThreadID(1),
            s: Trace.Types.Events.Scope.THREAD,
            args: {
              source_id: 1,
              frame_sequence: seq,
              expected_display_time: Trace.Types.Timing.Micro(ts),
              key_frame: keyFrame,
              av1_chunk: chunk,
            },
          });

      it('prefers VideoScreenshot over JPEG Screenshot events when both are present', async function() {
        await runHandler([jpegEvent, makeVideoEvent(2000, 1, true, redKeyChunk)]);
        const data = Trace.Handlers.ModelHandlers.Screenshots.data();
        assert.isOk(data.screenshots);
        assert.lengthOf(data.screenshots, 1);
        assert.isTrue(Trace.Types.Events.isVideoScreenshot(data.screenshots[0]));
      });

      it('falls back to JPEG Screenshot events when all VideoScreenshot frames are orphan deltas', async function() {
        await runHandler([jpegEvent, makeVideoEvent(2000, 2, false, greenDeltaChunk)]);
        const data = Trace.Handlers.ModelHandlers.Screenshots.data();
        assert.isOk(data.screenshots);
        assert.lengthOf(data.screenshots, 1);
        assert.isTrue(Trace.Types.Events.isScreenshot(data.screenshots[0]));
      });
    });
  });

  describe('presentation timestamps', () => {
    function getMsDifferences(
        syntheticScreenshots: Trace.Types.Events.LegacySyntheticScreenshot[],
        originalScreenshotEvents: Trace.Types.Events.LegacyScreenshot[]): number[] {
      return syntheticScreenshots.map((synEvent, i) => {
        const origEvent = originalScreenshotEvents.at(i) as Trace.Types.Events.LegacyScreenshot;
        const msDifference = (synEvent.ts - origEvent.ts) / 1000;
        return msDifference;
      });
    }

    it('remain the same with older traces', async function() {
      // Any trace captured before  121.0.6156.3 doesn't have the extra data to correct the timestamps.
      const events = await TraceLoader.rawEvents(this, 'web-dev.json.gz');
      for (const event of events) {
        Trace.Handlers.ModelHandlers.Meta.handleEvent(event);
        Trace.Handlers.ModelHandlers.Screenshots.handleEvent(event);
      }
      await Trace.Handlers.ModelHandlers.Meta.finalize();
      await Trace.Handlers.ModelHandlers.Screenshots.finalize();

      const syntheticScreenshots = Trace.Handlers.ModelHandlers.Screenshots.data().legacySyntheticScreenshots;
      const originalScreenshotEvents = events.filter(Trace.Types.Events.isLegacyScreenshot);
      assert.isOk(syntheticScreenshots);
      assert.strictEqual(syntheticScreenshots.length, originalScreenshotEvents.length);

      for (const oEvent of originalScreenshotEvents) {
        assert.strictEqual(oEvent.id, '0x1');  // The ids here aren't the new frame sequence, but the hardcoded 1.
      }

      const msDifferences = getMsDifferences(syntheticScreenshots, originalScreenshotEvents);
      // No adjustment made.
      assert.deepEqual(msDifferences, [
        0,
        0,
        0,
        0,
        0,
      ]);
    });
  });
});
