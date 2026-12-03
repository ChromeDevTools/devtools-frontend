# Text utilities (`front_end/core/text_utils/`)

## Overview

This module holds the shared types for resource content and plain text.
`ContentData` wraps text or base64 bytes with a MIME type and charset.
`ContentProvider` is the interface that scripts, style sheets, network
requests, and UI source codes implement to hand out that content. The module
also has text position helpers, content search, filter parsing, and Markdown
placeholder lexing.

This is a `core` module. Dependencies go `core -> models -> ui -> panels`.
It depends only on `core/common`, `core/platform`, CodeMirror, and Marked.
[core/sdk](../sdk/README.md) depends on this module, so never import SDK, model,
or UI code here. The implementation is a `devtools_foundation_module`, so all
code must also run in Node.js (see [foundation](../../foundation/README.md)).
Don't use `window`, `document`, or other DOM-only APIs.

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `text_utils.ts` | All of `core/`, `models/`, `panels/`, entrypoints, testing, the legacy test runner, `ui/legacy`, a few `ui/components`, `devtools_visibility` | Public barrel. |
| `:text_utils` | — (implementation) | — | `devtools_foundation_module` with the implementation `.ts` files. |
| `:foundation_unittests` | — | — | Unit tests. |

`text_utils.ts` defines the public surface. Files it does not re-export are
internal. `BUILD.gn` has the exact `visibility` lists.

`ContentData.asDeferedContent()` and the static
`ContentData.asDeferredContent()` are `@deprecated`. They bridge to the legacy
`DeferredContent` type for code that is not migrated yet. New code uses
`requestContentData()` and `ContentData`.

- **Key classes:**
  - `ContentData` (`ContentData.ts`): immutable text or base64 content.
    `ContentDataOrError` is `ContentData | {error: string}`.
  - `StreamingContentData` (`StreamingContentData.ts`): content that grows by
    base64 chunks. It fires `Events.CHUNK_ADDED`.
  - `ContentProvider` and `StreamingContentProvider` (`ContentProvider.ts`):
    the content interfaces. `StaticContentProvider` is a simple implementation.
  - `Text` (`Text.ts`): a string with cached line endings. It maps between
    offsets and line/column positions.
  - `TextRange` and `SourceRange` (`TextRange.ts`): line/column and
    offset/length ranges.
  - `TextUtils.ts`: `FilterParser`, `performSearchInContent()`, and the
    `detectIndentation()` and `isMinified()` heuristics.

## Local Invariants & Anti-Patterns

### 1. Check the content kind before you read `text` or `base64`

`ContentData.text` throws for base64 content with a non-text MIME type.
`ContentData.base64` throws if the object was built from text.
`requestContentData()` returns errors instead of throwing, so check
`ContentData.isError()` first. Use the static helpers when a fallback is fine.

```ts
// ❌ BAD: throws for an image, and for an error result it reads `undefined`.
const contentData = await uiSourceCode.requestContentData() as TextUtils.ContentData.ContentData;
const lines = contentData.text.split('\n');
```

```ts
// ✅ GOOD: falls back to '' for errors. Check isTextContent for binary types.
const contentData = await uiSourceCode.requestContentData();
const text = TextUtils.ContentData.ContentData.textOr(contentData, '');
```

### 2. Stream only base64 chunks

`StreamingContentData.addChunk()` takes base64 data. `StreamingContentData.from()`
on content built from text forbids `addChunk()`. `TextEncoder` only does UTF-8,
so text in another charset can't be turned back into bytes. `content()`
returns an immutable snapshot. Call it again after `CHUNK_ADDED`.

```ts
// ❌ BAD: throws "Cannot add base64 data to a text-only ContentData."
const streaming = TextUtils.StreamingContentData.StreamingContentData.from(
    new TextUtils.ContentData.ContentData(text, /* isBase64 */ false, 'text/plain'));
streaming.addChunk(data);
```

```ts
// ✅ GOOD: NetworkRequest. streamResponseBody() always returns base64 content.
const streamingContentData = TextUtils.StreamingContentData.StreamingContentData.from(contentData);
streamingContentData.addChunk(data);
```

### 3. Get image previews only from `asImagePreviewUrl()`

`asImagePreviewUrl()` returns a `data:` URL up to 1MB. Above that, it uses a
`blob:` URL only for raster images. SVG can hold scripts, and a `blob:` URL
would make it a document in the DevTools origin. The method also caches the URL
and revokes it when the `ContentData` is garbage collected.

```ts
// ❌ BAD: a scriptable same-origin SVG document, and the URL is never revoked.
image.src = URL.createObjectURL(contentData.asBlob() ?? new Blob());
```

```ts
// ✅ GOOD: NetworkRequest.populateImageSource().
const imageSrc = contentData.asImagePreviewUrl();
image.src = imageSrc ?? '';  // Empty the image if we cannot generate a preview URL
```

### 4. Reuse `textObj` instead of building a new `Text`

`Text` computes line endings on first use. `ContentData.textObj` always returns
the same `Text`, so the work happens once per content. For search, use
`performSearchInContentData()`. It uses `textObj` and returns no matches for
errors and binary content.

```ts
// ❌ BAD: scans the whole file for line endings on every call.
const text = new TextUtils.Text.Text(contentData.text);
return text.lineAt(uiLocation.lineNumber);
```

```ts
// ✅ GOOD: BreakpointsView. Line endings are computed once.
return contentData.textObj.lineAt(uiLocation.lineNumber);
```

### 5. Substitute Markdown placeholders after lexing

`tokenizeWithPlaceholders()` keeps each `{PLACEHOLDER_*}` as a `placeholder`
token, so a value can't inject Markdown. `validateSubstitutions()` throws on a
missing, unused, or badly named placeholder.

```ts
// ❌ BAD: a URL with "](" or "*" in it changes the parsed Markdown.
const markdownAst = Marked.Marked.lexer(markdown.replaceAll('{PLACEHOLDER_url}', url));
```

```ts
// ✅ GOOD: MarkdownIssueDescription.
const markdownAst = TextUtils.Markdown.tokenizeWithPlaceholders(markdown, description.substitutions);
```

## Verification

```bash
./dt test front_end/core/text_utils
autoninja -C out/Default front_end/core/text_utils:foundation_unittests
./dt lint front_end/core/text_utils
```

`TextUtils.test.ts` uses snapshot tests. Its expected output is in
`TextUtils.snapshot.txt`, which is a `data` dependency in `BUILD.gn`.
