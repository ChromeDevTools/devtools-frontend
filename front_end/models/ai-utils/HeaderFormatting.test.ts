// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as AiUtils from './ai-utils.js';

describe('HeaderFormatting', () => {
  describe('allowHeader', () => {
    it('allows standard allowlisted headers case-insensitively', () => {
      assert.isTrue(AiUtils.HeaderFormatting.allowHeader('content-type'));
      assert.isTrue(AiUtils.HeaderFormatting.allowHeader(' Content-Type '));
      assert.isTrue(AiUtils.HeaderFormatting.allowHeader(':authority'));
    });

    it('rejects sensitive or unknown headers', () => {
      assert.isFalse(AiUtils.HeaderFormatting.allowHeader('cookie'));
      assert.isFalse(AiUtils.HeaderFormatting.allowHeader('set-cookie'));
      assert.isFalse(AiUtils.HeaderFormatting.allowHeader('authorization'));
      assert.isFalse(AiUtils.HeaderFormatting.allowHeader('x-custom-secret'));
    });
  });

  describe('sanitizeHeaders', () => {
    it('redacts values for unapproved headers while preserving allowlisted ones', () => {
      assert.deepEqual(AiUtils.HeaderFormatting.sanitizeHeaders([
        {name: 'content-type', value: 'application/json'},
        {name: 'cookie', value: 'session=secret'},
      ]),
                       [
                         {name: 'content-type', value: 'application/json'},
                         {name: 'cookie', value: '<redacted>'},
                       ]);
    });
  });

  describe('formatHeaders', () => {
    it('formats headers with optional list prefixes and redaction', () => {
      assert.strictEqual(AiUtils.HeaderFormatting.formatHeaders('Request headers:',
                                                                [
                                                                  {name: 'origin', value: 'https://example.com'},
                                                                  {name: 'authorization', value: 'Bearer token'},
                                                                ],
                                                                true),
                         'Request headers:\n- origin: https://example.com\n- authorization: <redacted>');
    });

    it('truncates headers once the maximum length budget is exceeded', () => {
      const longValue = 'a'.repeat(600);
      assert.strictEqual(AiUtils.HeaderFormatting.formatHeaders('Headers:',
                                                                [
                                                                  {name: 'origin', value: longValue},
                                                                  {name: 'referer', value: longValue},
                                                                ]),
                         `Headers:\norigin: ${longValue}`);
    });
  });
});
