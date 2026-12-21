// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Browser from './browser.js';

function createPngHeaderBase64(
    width: number,
    height: number,
    options?: {
      signature?: number[],
      chunkType?: string,
      length?: number,
    },
    ): string {
  const bytes = new Uint8Array(24);
  const signature = options?.signature ?? [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
  bytes.set(signature.slice(0, 8), 0);

  const view = new DataView(bytes.buffer);
  view.setUint32(8, 13, /* littleEndian= */ false);

  const chunkType = options?.chunkType ?? 'IHDR';
  for (let i = 0; i < 4; i++) {
    bytes[12 + i] = chunkType.charCodeAt(i);
  }

  view.setUint32(16, width, /* littleEndian= */ false);
  view.setUint32(20, height, /* littleEndian= */ false);

  const slice = options?.length !== undefined ? bytes.subarray(0, options.length) : bytes;
  return btoa(String.fromCharCode(...slice));
}

async function expectRejection(promise: Promise<unknown>, expectedMessage: RegExp): Promise<void> {
  let caughtError: unknown;
  try {
    await promise;
  } catch (error) {
    caughtError = error;
  }
  assert.instanceOf(caughtError, Error);
  assert.match((caughtError as Error).message, expectedMessage);
}

describe('HostRuntime', () => {
  describe('copyScreenshot', () => {
    it('writes a valid small PNG to the clipboard', async () => {
      const writeStub = sinon.stub(navigator.clipboard, 'write').resolves();

      await Browser.HostRuntime.HOST_RUNTIME.copyScreenshot({
        base64Png: createPngHeaderBase64(100, 200),
        fileName: 'screenshot',
      });

      sinon.assert.calledOnce(writeStub);
      const items = writeStub.firstCall.args[0];
      assert.lengthOf(items, 1);
      assert.include(items[0].types, 'image/png');
    });

    it('allows PNGs at the maximum dimension and uncompressed byte limits', async () => {
      const writeStub = sinon.stub(navigator.clipboard, 'write').resolves();

      await Browser.HostRuntime.HOST_RUNTIME.copyScreenshot({
        base64Png: createPngHeaderBase64(65_536, 1),
        fileName: 'max-width',
      });
      await Browser.HostRuntime.HOST_RUNTIME.copyScreenshot({
        base64Png: createPngHeaderBase64(8_192, 8_192),
        fileName: 'max-bytes',
      });

      sinon.assert.calledTwice(writeStub);
    });

    it('rejects a PNG whose width exceeds 65536 without writing to the clipboard', async () => {
      const writeStub = sinon.stub(navigator.clipboard, 'write').resolves();

      await expectRejection(
          Browser.HostRuntime.HOST_RUNTIME.copyScreenshot({
            base64Png: createPngHeaderBase64(65_537, 100),
            fileName: 'too-wide',
          }),
          /exceed clipboard limit/,
      );

      sinon.assert.notCalled(writeStub);
    });

    it('rejects a PNG whose height exceeds 65536 without writing to the clipboard', async () => {
      const writeStub = sinon.stub(navigator.clipboard, 'write').resolves();

      await expectRejection(
          Browser.HostRuntime.HOST_RUNTIME.copyScreenshot({
            base64Png: createPngHeaderBase64(100, 65_537),
            fileName: 'too-tall',
          }),
          /exceed clipboard limit/,
      );

      sinon.assert.notCalled(writeStub);
    });

    it('rejects a PNG whose uncompressed RGBA size exceeds 256 MiB without writing to the clipboard', async () => {
      const writeStub = sinon.stub(navigator.clipboard, 'write').resolves();

      await expectRejection(
          Browser.HostRuntime.HOST_RUNTIME.copyScreenshot({
            base64Png: createPngHeaderBase64(10_000, 10_000),
            fileName: 'too-many-pixels',
          }),
          /exceeds clipboard limit/,
      );
      await expectRejection(
          Browser.HostRuntime.HOST_RUNTIME.copyScreenshot({
            base64Png: createPngHeaderBase64(8_192, 8_193),
            fileName: 'just-over-256-mib',
          }),
          /exceeds clipboard limit/,
      );

      sinon.assert.notCalled(writeStub);
    });

    it('rejects a PNG with zero width or zero height without writing to the clipboard', async () => {
      const writeStub = sinon.stub(navigator.clipboard, 'write').resolves();

      await expectRejection(
          Browser.HostRuntime.HOST_RUNTIME.copyScreenshot({
            base64Png: createPngHeaderBase64(0, 100),
            fileName: 'zero-width',
          }),
          /invalid dimensions/,
      );
      await expectRejection(
          Browser.HostRuntime.HOST_RUNTIME.copyScreenshot({
            base64Png: createPngHeaderBase64(100, 0),
            fileName: 'zero-height',
          }),
          /invalid dimensions/,
      );

      sinon.assert.notCalled(writeStub);
    });

    it('rejects truncated or invalid PNG headers without writing to the clipboard', async () => {
      const writeStub = sinon.stub(navigator.clipboard, 'write').resolves();

      await expectRejection(
          Browser.HostRuntime.HOST_RUNTIME.copyScreenshot({
            base64Png: createPngHeaderBase64(100, 100, {length: 16}),
            fileName: 'truncated',
          }),
          /truncated/,
      );
      await expectRejection(
          Browser.HostRuntime.HOST_RUNTIME.copyScreenshot({
            base64Png: createPngHeaderBase64(100, 100, {signature: [0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07]}),
            fileName: 'bad-signature',
          }),
          /not a valid PNG/,
      );
      await expectRejection(
          Browser.HostRuntime.HOST_RUNTIME.copyScreenshot({
            base64Png: createPngHeaderBase64(100, 100, {chunkType: 'IDAT'}),
            fileName: 'missing-ihdr',
          }),
          /IHDR/,
      );

      sinon.assert.notCalled(writeStub);
    });
  });
});
