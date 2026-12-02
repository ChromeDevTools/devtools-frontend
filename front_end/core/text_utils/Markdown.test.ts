// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as TextUtils from './text_utils.js';

describe('Markdown', () => {
  it('tokenizes {PLACEHOLDER_*} into placeholder AST tokens without substituting strings', () => {
    const tokens = TextUtils.Markdown.tokenizeWithPlaceholders(
        'Check {PLACEHOLDER_Link} here.',
        new Map([['PLACEHOLDER_Link', '[Spoofed](https://example.com)']]),
    );

    const paragraph = tokens.find(t => t.type === 'paragraph');
    assert.exists(paragraph);
    const inlineTokens = 'tokens' in paragraph && paragraph.tokens ? paragraph.tokens : [];
    const placeholderToken = inlineTokens.find(
        (t): t is TextUtils.Markdown.PlaceholderToken => t.type === 'placeholder',
    );
    assert.exists(placeholderToken);
    assert.strictEqual(placeholderToken.key, 'PLACEHOLDER_Link');
    assert.strictEqual(placeholderToken.raw, '{PLACEHOLDER_Link}');
    assert.isFalse(inlineTokens.some(t => t.type === 'link'));
  });

  it('validates invalid, missing, and unused placeholders when substitutions are provided', () => {
    assert.throws(() => {
      TextUtils.Markdown.tokenizeWithPlaceholders(
          'Missing {PLACEHOLDER_PH1}',
          new Map(),
      );
    }, /No replacement provided for placeholder 'PLACEHOLDER_PH1'/);

    assert.throws(() => {
      TextUtils.Markdown.tokenizeWithPlaceholders(
          'Invalid key',
          new Map([['invalid_ph', 'foo']]),
      );
    }, /Invalid placeholder 'invalid_ph' provided/);

    assert.throws(() => {
      TextUtils.Markdown.tokenizeWithPlaceholders(
          'No placeholders used here',
          new Map([['PLACEHOLDER_Unused', 'foo']]),
      );
    }, /Unused replacements provided: PLACEHOLDER_Unused/);
  });

  describe('normalizeOverIndentedClosingFences', () => {
    const cases: Array<{name: string, input: string, expected?: string}> = [
      {
        name: 'returns input without fences unchanged',
        input: 'Plain paragraph with inline `code`.',
      },
      {
        name: 'leaves valid 0-3 space closing fence untouched',
        input: '```ts\nconst a = 1;\n  ```\nAfter.',
      },
      {
        name: 'dedents top-level 4-space closing fence to column 0',
        input: '```ts\nconst a = 1;\n    ```\nAfter.',
        expected: '```ts\nconst a = 1;\n```\nAfter.',
      },
      {
        name: 'dedents tab-indented closing fence to opening indent',
        input: '```ts\nconst a = 1;\n\t```\nAfter.',
        expected: '```ts\nconst a = 1;\n```\nAfter.',
      },
      {
        name: 'fixes ordered-list repro with 2-space open and 4-space close',
        input: '1. **Fix**:\n  ```ts\n  const a = 1;\n    ```\n2. **Standardize**: ok\n\nClosing.',
        expected: '1. **Fix**:\n  ```ts\n  const a = 1;\n  ```\n2. **Standardize**: ok\n\nClosing.',
      },
      {
        name: 'fixes nested list with 4-space open and 6-space close',
        input: '- **Suggestions**:\n  1. **Fix**:\n    ```ts\n    const a = 1;\n      ```\n  2. **Next**: ok',
        expected: '- **Suggestions**:\n  1. **Fix**:\n    ```ts\n    const a = 1;\n    ```\n  2. **Next**: ok',
      },
      {
        name: 'fixes first of two tagged code blocks',
        input: '1. **First**:\n  ```ts\n  a\n    ```\n2. **Second**:\n  ```ts\n  b\n  ```',
        expected: '1. **First**:\n  ```ts\n  a\n  ```\n2. **Second**:\n  ```ts\n  b\n  ```',
      },
      {
        name: 'fixes first of two blocks when second block is untagged',
        input: '```ts\na\n    ```\n\n```\nb\n```',
        expected: '```ts\na\n```\n\n```\nb\n```',
      },
      {
        name: 'preserves valid 3-backtick block containing indented fences when real closing fence follows',
        input: '```js\nconst md = `\n    ```json\n    {}\n    ```\n`;\n```\n\nAfter.',
      },
      {
        name: 'ignores literal tilde fence inside backtick block during lookahead',
        input: '```md\n    ```\n~~~js\n1\n~~~\n```',
      },
      {
        name: 'fixes over-indented tilde closing fence',
        input: '~~~ts\nconst a = 1;\n      ~~~\nAfter.',
        expected: '~~~ts\nconst a = 1;\n~~~\nAfter.',
      },
      {
        name: 'preserves nested shorter fence inside 4-backtick outer fence',
        input: '````markdown\n    ```ts\n    a\n    ```\n````',
      },
      {
        name: 'preserves indented longer fence when shorter tagged block follows inside 4-backtick block',
        input: '````markdown\n    ````\n```ts\nconst a = 1;\n```\n````',
      },
      {
        name: 'preserves multiple over-indented closing candidates when valid closing fence follows',
        input: '```md\n    ```\n    ```\n```',
      },
      {
        name: 'preserves matching 4-space indented code block',
        input: 'Example:\n\n    ```ts\n    a\n    ```',
      },
      {
        name: 'ignores inline triple-backtick codespans',
        input: '```foo```\n    ```',
      },
      {
        name: 'preserves CRLF line endings on rewritten lines',
        input: '1. **Fix**:\r\n  ```ts\r\n  a\r\n    ```\r\n2. ok',
        expected: '1. **Fix**:\r\n  ```ts\r\n  a\r\n  ```\r\n2. ok',
      },
      {
        name: 'leaves unclosed streaming fences unchanged',
        input: '1. **Fix**:\n  ```ts\n  a\n    ``',
      },
    ];

    for (const {name, input, expected} of cases) {
      it(name, () => {
        assert.strictEqual(TextUtils.Markdown.normalizeOverIndentedClosingFences(input), expected ?? input);
      });
    }

    it('is idempotent on already-normalized output', () => {
      const input = '1. **Fix**:\n  ```ts\n  const a = 1;\n    ```\n2. **Standardize**: ok\n\nClosing.';
      const once = TextUtils.Markdown.normalizeOverIndentedClosingFences(input);
      assert.notStrictEqual(once, input);
      const twice = TextUtils.Markdown.normalizeOverIndentedClosingFences(once);
      assert.strictEqual(twice, once);
    });
  });
});
