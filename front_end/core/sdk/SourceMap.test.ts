// Copyright 2019 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Formatter from '../../models/formatter/formatter.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {encodeSourceMap} from '../../testing/SourceMapEncoder.js';
import * as ScopesCodec from '../../third_party/source-map-scopes-codec/source-map-scopes-codec.js';
import * as Common from '../common/common.js';
import * as Platform from '../platform/platform.js';
import * as TextUtils from '../text_utils/text_utils.js';

import * as SDK from './sdk.js';

const {urlString} = Platform.DevToolsPath;
const sourceUrlFoo = urlString`<foo>`;

describe('SourceMapEntry', () => {
  it('can be instantiated correctly', () => {
    const sourceMapEntry =
        new SDK.SourceMap.SourceMapEntry(1, 1, 0, urlString`http://www.example.com/`, 1, 1, 'example');
    assert.strictEqual(sourceMapEntry.lineNumber, 1, 'line number was not set correctly');
    assert.strictEqual(sourceMapEntry.columnNumber, 1, 'column number was not set correctly');
    assert.strictEqual(
        sourceMapEntry.sourceURL, urlString`http://www.example.com/`, 'source URL was not set correctly');
    assert.strictEqual(sourceMapEntry.sourceLineNumber, 1, 'source line number was not set correctly');
    assert.strictEqual(sourceMapEntry.sourceColumnNumber, 1, 'source column number was not set correctly');
    assert.strictEqual(sourceMapEntry.name, 'example', 'name was not set correctly');
  });

  describe('comparison', () => {
    it('checks line numbers first', () => {
      const sourceMapEntry1 = new SDK.SourceMap.SourceMapEntry(1, 5, 0, sourceUrlFoo, 1, 5, 'foo');
      const sourceMapEntry2 = new SDK.SourceMap.SourceMapEntry(2, 5, 0, sourceUrlFoo, 2, 5, 'foo');
      assert.isBelow(
          SDK.SourceMap.SourceMapEntry.compare(sourceMapEntry1, sourceMapEntry2), 0, 'first entry is not smaller');
    });

    it('checks column numbers second when line numbers are equal', () => {
      const sourceMapEntry1 = new SDK.SourceMap.SourceMapEntry(2, 5, 0, sourceUrlFoo, 1, 5, 'foo');
      const sourceMapEntry2 = new SDK.SourceMap.SourceMapEntry(2, 25, 0, sourceUrlFoo, 2, 5, 'foo');
      assert.isBelow(
          SDK.SourceMap.SourceMapEntry.compare(sourceMapEntry1, sourceMapEntry2), 0, 'first entry is not smaller');
    });

    it('works for equal SourceMapEntries', () => {
      const sourceMapEntry1 = new SDK.SourceMap.SourceMapEntry(2, 5, 0, sourceUrlFoo, 1, 5, 'foo');
      const sourceMapEntry2 = new SDK.SourceMap.SourceMapEntry(2, 5, 0, sourceUrlFoo, 1, 5, 'foo');
      assert.strictEqual(SDK.SourceMap.SourceMapEntry.compare(sourceMapEntry1, sourceMapEntry2), 0);
    });
  });
});

describe('SourceMap', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();
  const compiledUrl = urlString`compiled.js`;
  const sourceMapJsonUrl = urlString`source-map.json`;
  const sourceUrlExample = urlString`example.js`;
  const sourceUrlOther = urlString`other.js`;

  describe('TokenIterator', () => {
    it('detects when it has reached the end', () => {
      const emptyIterator = new SDK.SourceMap.TokenIterator('');
      assert.isFalse(emptyIterator.hasNext());

      const iterator = new SDK.SourceMap.TokenIterator('foo');
      assert.isTrue(iterator.hasNext());
    });

    it('peeks the next character', () => {
      const emptyIterator = new SDK.SourceMap.TokenIterator('');
      assert.strictEqual(emptyIterator.peek(), '');

      const iterator = new SDK.SourceMap.TokenIterator('foo');
      assert.strictEqual(iterator.peek(), 'f');
    });

    it('advances when {next} is called', () => {
      const iterator = new SDK.SourceMap.TokenIterator('bar');
      assert.strictEqual(iterator.next(), 'b');
      assert.strictEqual(iterator.next(), 'a');
      assert.strictEqual(iterator.next(), 'r');
      assert.isFalse(iterator.hasNext());
    });

    it('peeks the next VLQ number without moving the iterator', () => {
      const cases: Array<[string, number | null]> = [
        ['', null],
        ['0C', 42],
        ['0C0C', 42],
        [',0C', null],
        [';0C', null],
        ['$foo', null],
      ];

      for (const [input, expectedOutput] of cases) {
        const iter = new SDK.SourceMap.TokenIterator(input);
        // Call twice to make sure the iterator doesn't move in all cases.
        assert.strictEqual(iter.peekVLQ(), expectedOutput, `'${input}' must result in '${expectedOutput}'`);
        assert.strictEqual(iter.peekVLQ(), expectedOutput, `'${input}' must result in '${expectedOutput}'`);
      }
    });

    it('decodes unsigned VLQ numbers without interpreting a sign bit', () => {
      const cases: Array<[string, number]> = [
        ['A', 0],
        ['B', 1],
        ['C', 2],
        ['f', 31],
      ];

      for (const [input, expectedOutput] of cases) {
        const iter = new SDK.SourceMap.TokenIterator(input);
        assert.strictEqual(iter.nextUnsignedVLQ(), expectedOutput, `'${input}' must result in '${expectedOutput}'`);
      }
    });

    it('decodes unsigned VLQ numbers that use the continuation bit', () => {
      const cases: Array<[string, number]> = [
        ['gB', 32],
        ['gC', 64],
        ['ggggggB', 1 << 30],
      ];

      for (const [input, expectedOutput] of cases) {
        const iter = new SDK.SourceMap.TokenIterator(input);
        assert.strictEqual(iter.nextUnsignedVLQ(), expectedOutput, `'${input}' must result in '${expectedOutput}'`);
      }
    });

    it('decodes consecutive unsigned VLQ numbers', () => {
      const iter = new SDK.SourceMap.TokenIterator('AgCF');
      assert.strictEqual(iter.nextUnsignedVLQ(), 0);
      assert.strictEqual(iter.nextUnsignedVLQ(), 64);
      assert.strictEqual(iter.nextUnsignedVLQ(), 5);
      assert.isFalse(iter.hasNext());
    });

    it('throws when an unsigned VLQ number does not fit into 32 bits', () => {
      const iter = new SDK.SourceMap.TokenIterator('gggggggB');
      assert.throws(() => iter.nextUnsignedVLQ(), /32 bits/);
    });

    it('throws when an unsigned VLQ number is truncated', () => {
      const iter = new SDK.SourceMap.TokenIterator('g');
      assert.throws(() => iter.nextUnsignedVLQ(), /end of input/);
    });
  });

  function assertMapping(
      actual: SDK.SourceMap.SourceMapEntry|null, expectedSourceIndex: number|undefined,
      expectedSourceURL: string|undefined, expectedSourceLineNumber: number|undefined,
      expectedSourceColumnNumber: number|undefined) {
    assert.exists(actual);
    assert.strictEqual(actual.sourceIndex, expectedSourceIndex, 'unexpected source index');
    assert.strictEqual(actual.sourceURL, expectedSourceURL, 'unexpected source URL');
    assert.strictEqual(actual.sourceLineNumber, expectedSourceLineNumber, 'unexpected source line number');
    assert.strictEqual(actual.sourceColumnNumber, expectedSourceColumnNumber, 'unexpected source column number');
  }

  function assertReverseMapping(
      actual: SDK.SourceMap.SourceMapEntry|null, expectedCompiledLineNumber: number,
      expectedCompiledColumnNumber: number) {
    assert.exists(actual);
    assert.strictEqual(actual.lineNumber, expectedCompiledLineNumber, 'unexpected compiled line number');
    assert.strictEqual(actual.columnNumber, expectedCompiledColumnNumber, 'unexpected compiled column number');
  }

  // FIXME(szuend): The following tests are a straight-up port from a corresponding layout test.
  //                These tests should be cleaned up, made more readable and maybe refactor
  //                the underlying code to make the individual parts more testable.

  it('can parse a simple source map', () => {
    /*
          The numbers above the respective scripts are column numbers from 0 to 35.
          example.js:
          0         1         2         3
          012345678901234567890123456789012345
          function add(variable_x, variable_y)
          {
              return variable_x + variable_y;
          }

          var global = "foo";
          ----------------------------------------
          example-compiled.js:
          0         1         2         3
          012345678901234567890123456789012345
          function add(a,b){return a+b}var global="foo";
          foo
    */
    const mappingPayload = encodeSourceMap([
      // clang-format off
      '0:0 => example.js:0:9@add',
      '0:8 => example.js:0:9@add',
      '0:12 => example.js:0:12',
      '0:13 => example.js:0:13@variable_x',
      '0:14 => example.js:0:12',
      '0:15 => example.js:0:25@variable_y',
      '0:16 => example.js:0:12',
      '0:17 => example.js:1:0',
      '0:18 => example.js:2:4',
      '0:24 => example.js:2:11@variable_x',
      '0:26 => example.js:2:4',
      '0:27 => example.js:2:24@variable_y',
      '0:28 => example.js:1:0',
      '0:29 => example.js:5:0',
      '0:33 => example.js:5:4@global',
      '0:40 => example.js:5:13',
      '1:0',
      // clang-format on
    ]);

    const sourceMap =
        new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, mappingPayload, new Common.Console.Console());

    assertMapping(sourceMap.findEntry(0, 9), 0, 'example.js', 0, 9);
    assertMapping(sourceMap.findEntry(0, 13), 0, 'example.js', 0, 13);
    assertMapping(sourceMap.findEntry(0, 15), 0, 'example.js', 0, 25);
    assertMapping(sourceMap.findEntry(0, 18), 0, 'example.js', 2, 4);
    assertMapping(sourceMap.findEntry(0, 25), 0, 'example.js', 2, 11);
    assertMapping(sourceMap.findEntry(0, 27), 0, 'example.js', 2, 24);
    assertMapping(sourceMap.findEntry(1, 0), undefined, undefined, undefined, undefined);

    assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 0, 0), 0, 0);
    assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 1, 0), 0, 17);
    assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 2, 0), 0, 18);
    assert.isNull(sourceMap.sourceLineMapping(sourceUrlExample, 4, 0), 'unexpected source mapping for line 4');
    assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 5, 0), 0, 29);
  });

  it('can do reverse lookups', () => {
    const mappingPayload = encodeSourceMap([
      // clang-format off
      '0:0 => example.js:1:0',
      '1:0 => example.js:3:0',
      '2:0 => example.js:1:0',
      '4:0 => other.js:5:0',
      '5:0 => example.js:3:0',
      '7:2 => example.js:1:0',
      '10:5 => other.js:5:0',
      // clang-format on
    ]);

    const sourceMap =
        new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, mappingPayload, new Common.Console.Console());

    // Exact match for source location.
    assert.deepEqual(sourceMap.findReverseRanges(sourceUrlExample, 3, 0).map(r => r.serializeToObject()), [
      {startLine: 1, startColumn: 0, endLine: 2, endColumn: 0},
      {startLine: 5, startColumn: 0, endLine: 7, endColumn: 2},
    ]);

    // Inexact match.
    assert.deepEqual(sourceMap.findReverseRanges(sourceUrlExample, 10, 0).map(r => r.serializeToObject()), [
      {startLine: 1, startColumn: 0, endLine: 2, endColumn: 0},
      {startLine: 5, startColumn: 0, endLine: 7, endColumn: 2},
    ]);

    // Match with more than two locations.
    assert.deepEqual(sourceMap.findReverseRanges(sourceUrlExample, 1, 0).map(r => r.serializeToObject()), [
      {startLine: 0, startColumn: 0, endLine: 1, endColumn: 0},
      {startLine: 2, startColumn: 0, endLine: 4, endColumn: 0},
      {startLine: 7, startColumn: 2, endLine: 10, endColumn: 5},
    ]);

    // Match at the end of file.
    assert.deepEqual(sourceMap.findReverseRanges(sourceUrlOther, 5, 0).map(r => r.serializeToObject()), [
      {startLine: 4, startColumn: 0, endLine: 5, endColumn: 0},
      {startLine: 10, startColumn: 5, endLine: 2 ** 31 - 1, endColumn: 2 ** 31 - 1},
    ]);

    // No match.
    assert.isEmpty(sourceMap.findReverseRanges(sourceUrlExample, 0, 0));
    assert.isEmpty(sourceMap.findReverseRanges(sourceUrlOther, 1, 0));

    // Also test the reverse lookup that returns points.
    assert.deepEqual(sourceMap.findReverseEntries(sourceUrlOther, 5, 0).map(e => e.lineNumber), [4, 10]);
    assert.deepEqual(sourceMap.findReverseEntries(sourceUrlOther, 10, 0).map(e => e.lineNumber), [4, 10]);
  });

  it('can do reverse lookups with merging', () => {
    const mappingPayload = encodeSourceMap([
      // clang-format off
      '0:0 => example.js:1:0',
      '1:0 => example.js:3:0',
      '2:0 => example.js:1:0',
      '3:0 => example.js:1:0',
      '4:0 => example.js:1:0',
      '5:0 => example.js:2:0',
      '5:2 => example.js:2:1',
      '5:4 => example.js:2:1',
      '5:6 => example.js:2:2',
      '5:8 => example.js:2:1',
      '6:2 => example.js:2:1',
      '6:4 => example.js:2:2',
      '7:0 => example.js:1:0',
      '8:0 => example.js:1:0',
      // clang-format on
    ]);

    const sourceMap =
        new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, mappingPayload, new Common.Console.Console());

    assert.deepEqual(sourceMap.findReverseRanges(sourceUrlExample, 1, 0).map(r => r.serializeToObject()), [
      {startLine: 0, startColumn: 0, endLine: 1, endColumn: 0},
      {startLine: 2, startColumn: 0, endLine: 5, endColumn: 0},
      {startLine: 7, startColumn: 0, endLine: 2 ** 31 - 1, endColumn: 2 ** 31 - 1},
    ]);

    assert.deepEqual(sourceMap.findReverseRanges(sourceUrlExample, 2, 1).map(r => r.serializeToObject()), [
      {startLine: 5, startColumn: 2, endLine: 5, endColumn: 6},
      {startLine: 5, startColumn: 8, endLine: 6, endColumn: 4},
    ]);
  });

  it('can do reverse lookups with contiguous filtering', () => {
    const mappingPayload = encodeSourceMap([
      // clang-format off
      '0:0 => example.js:1:0',
      '1:0 => example.js:1:0',
      '2:0 => example.js:1:0',
      '3:0 => example.js:2:0',
      '4:0 => example.js:1:0',
      '5:0 => example.js:1:0',
      // clang-format on
    ]);

    const sourceMap =
        new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, mappingPayload, new Common.Console.Console());

    // Without filtering, we should get all entries.
    assert.deepEqual(sourceMap.findReverseEntries(sourceUrlExample, 1, 0).map(e => e.lineNumber), [0, 1, 2, 4, 5]);

    // With filtering, we should only get the first of contiguous blocks:
    // - Block 1: 0, 1, 2 (contiguous) -> keep 0
    // - Block 2: 4, 5 (contiguous) -> keep 4
    assert.deepEqual(sourceMap.findReverseEntries(sourceUrlExample, 1, 0, true).map(e => e.lineNumber), [0, 4]);
  });

  it('can parse source maps with segments that contain no mapping information', () => {
    const mappingPayload = {
      mappings: 'AAAA,C,CAAE;',
      sources: [sourceUrlExample],
      version: 3,
    };
    const sourceMap =
        new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, mappingPayload, new Common.Console.Console());

    assertMapping(sourceMap.findEntry(0, 0), 0, 'example.js', 0, 0);
    assertMapping(sourceMap.findEntry(0, 2), 0, 'example.js', 0, 2);

    const emptyEntry = sourceMap.findEntry(0, 1);
    assert.exists(emptyEntry);
    assert.isUndefined(emptyEntry.sourceURL, 'unexpected url present for empty segment');
    assert.isUndefined(emptyEntry.sourceLineNumber, 'unexpected source line number for empty segment');
    assert.isUndefined(emptyEntry.sourceColumnNumber, 'unexpected source line number for empty segment');
  });

  it('can parse source maps with empty lines', () => {
    const mappingPayload = {
      mappings: 'AAAA;;;CACA',
      sources: [sourceUrlExample],
      version: 3,
    };
    const sourceMap =
        new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, mappingPayload, new Common.Console.Console());

    assertMapping(sourceMap.findEntry(0, 0), 0, 'example.js', 0, 0);
    assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 1, 0), 3, 1);
  });

  it('can parse source maps with mappings in reverse direction', () => {
    /*
        example.js:
        ABCD

        compiled.js:
        DCBA
     */
    const sourceMap = new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, {
      // mappings go in reversed direction.
      mappings: 'GAAA,DAAC,DAAC,DAAC',
      sources: ['example.js'],
      version: 3,
    },
                                                  new Common.Console.Console());

    assertMapping(sourceMap.findEntry(0, 0), 0, 'example.js', 0, 3);
    assertMapping(sourceMap.findEntry(0, 1), 0, 'example.js', 0, 2);
    assertMapping(sourceMap.findEntry(0, 2), 0, 'example.js', 0, 1);
    assertMapping(sourceMap.findEntry(0, 3), 0, 'example.js', 0, 0);
  });

  it('can parse the multiple sections format', () => {
    const mappingPayload: SDK.SourceMap.SourceMapV3 = {
      sections: [
        {
          offset: {line: 0, column: 0},
          map: {
            mappings: 'AAAA,CAEC',
            sources: ['source1.js', 'source2.js'],
            version: 3,
          },
        },
        {
          offset: {line: 2, column: 10},
          map: {
            mappings: 'AAAA,CAEC',
            sources: ['source3.js'],
            version: 3,
          },
        },
      ],
      version: 3,
    };
    const sourceMap =
        new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, mappingPayload, new Common.Console.Console());

    assert.lengthOf(sourceMap.sourceURLs(), 3, 'unexpected number of original source URLs');
    assertMapping(sourceMap.findEntry(0, 0), 0, 'source1.js', 0, 0);
    assertMapping(sourceMap.findEntry(0, 1), 0, 'source1.js', 2, 1);
    assertMapping(sourceMap.findEntry(2, 10), 2, 'source3.js', 0, 0);
    assertMapping(sourceMap.findEntry(2, 11), 2, 'source3.js', 2, 1);
  });

  it('warns when a section contains an unsupported "url" field', () => {
    const mappingPayload: SDK.SourceMap.SourceMapV3 = {
      version: 3,
      file: 'app.js',
      sections: [
        {offset: {line: 0, column: 0}, url: 'url_for_part1.map'},
        {
          offset: {line: 100, column: 10},
          map: {
            version: 3,
            file: 'section.js',
            sources: ['foo.js', 'bar.js'],
            names: ['src', 'maps', 'are', 'fun'],
            mappings: 'AAAA,E;;ABCDE;',
          },
        },
      ],
    };
    const console = new Common.Console.Console();
    const compiledURL = urlString`http://127.0.0.1:8000/devtools/resources/source-map-warning.js`;
    const sourceMapURL = urlString`http://127.0.0.1:8000/devtools/resources/source-map-warning.map.json`;
    const sourceMap = new SDK.SourceMap.SourceMap(compiledURL, sourceMapURL, mappingPayload, console);

    assert.lengthOf(console.messages(), 1);
    assert.strictEqual(console.messages()[0].level, Common.Console.MessageLevel.WARNING);
    assert.strictEqual(
        console.messages()[0].text,
        'SourceMap "http://127.0.0.1:8000/devtools/resources/source-map-warning.map.json" contains unsupported "URL" field in one of its sections.',
    );
    assert.deepEqual(sourceMap.sourceURLs(), [
      urlString`http://127.0.0.1:8000/devtools/resources/foo.js`,
      urlString`http://127.0.0.1:8000/devtools/resources/bar.js`,
    ]);
  });

  it('does not warn when sections contain only inline maps', () => {
    const mappingPayload: SDK.SourceMap.SourceMapV3 = {
      version: 3,
      file: 'app.js',
      sections: [
        {
          offset: {line: 0, column: 0},
          map: {
            version: 3,
            file: 'section1.js',
            sources: ['foo.js'],
            mappings: 'AAAA',
          },
        },
        {
          offset: {line: 100, column: 10},
          map: {
            version: 3,
            file: 'section2.js',
            sources: ['bar.js'],
            mappings: 'AAAA',
          },
        },
      ],
    };
    const console = new Common.Console.Console();
    const compiledURL = urlString`http://127.0.0.1:8000/devtools/resources/source-map-inline.js`;
    const sourceMapURL = urlString`http://127.0.0.1:8000/devtools/resources/source-map-inline.map.json`;
    const sourceMap = new SDK.SourceMap.SourceMap(compiledURL, sourceMapURL, mappingPayload, console);

    assert.isEmpty(console.messages());
    assert.deepEqual(sourceMap.sourceURLs(), [
      urlString`http://127.0.0.1:8000/devtools/resources/foo.js`,
      urlString`http://127.0.0.1:8000/devtools/resources/bar.js`,
    ]);
  });

  it('can parse source maps with ClosureScript names', () => {
    /*
      ------------------------------------------------------------------------------------
      chrome_issue_611738.clj:
      (ns devtools-sample.chrome-issue-611738)

      (defmacro m []
        `(let [generated# "value2"]))
      ------------------------------------------------------------------------------------
      chrome_issue_611738.cljs:
      (ns devtools-sample.chrome-issue-611738
      (:require-macros [devtools-sample.chrome-issue-611738 :refer [m]]))

      (let [name1 "value1"]
        (m))
      ------------------------------------------------------------------------------------
      chrome_issue_611738.js:
      // Compiled by ClojureScript 1.9.89 {}
      goog.provide('devtools_sample.chrome_issue_611738');
      goog.require('cljs.core');
      var name1_31466 = "value1";
      var generated31465_31467 = "value2";

      //# sourceMappingURL=chrome_issue_611738.js.map
      ------------------------------------------------------------------------------------
      chrome_issue_611738.js.map:
      {"version":3,"file":"\/Users\/darwin\/code\/cljs-devtools-sample\/resources\/public\/_compiled\/demo\/devtools_sample\/chrome_issue_611738.js","sources":["chrome_issue_611738.cljs"],"lineCount":7,"mappings":";AAAA;;AAGA,kBAAA,dAAMA;AAAN,AACE,IAAAC,uBAAA;AAAA,AAAA","names":["name1","generated31465"]}
      ------------------------------------------------------------------------------------
    */
    const sourceMap = new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, {
      version: 3,
      sources: ['chrome_issue_611738.cljs'],
      mappings: ';AAAA;;AAGA,kBAAA,dAAMA;AAAN,AACE,IAAAC,uBAAA;AAAA,AAAA',
      names: ['name1', 'generated31465'],
    },
                                                  new Common.Console.Console());

    assert.propertyVal(sourceMap.findEntry(1, 0), 'name', undefined);
    assert.propertyVal(sourceMap.findEntry(3, 0), 'name', undefined);
    assert.propertyVal(sourceMap.findEntry(3, 4), 'name', 'name1');
    assert.propertyVal(sourceMap.findEntry(3, 18), 'name', undefined);
    assert.propertyVal(sourceMap.findEntry(4, 0), 'name', undefined);
    assert.propertyVal(sourceMap.findEntry(4, 4), 'name', 'generated31465');
    assert.propertyVal(sourceMap.findEntry(4, 27), 'name', undefined);
    assert.propertyVal(sourceMap.findEntry(5, 0), 'name', undefined);
  });

  it('resolves duplicate canonical urls', () => {
    const mappingPayload = encodeSourceMap(
        [
          // clang-format off
          '0:0 => example.js:1:0',
          '1:0 => ./example.js:3:0',
          '2:0 => example.js:1:0',
          '4:0 => other.js:5:0',
          '5:0 => example.js:3:0',
          '7:2 => example.js:1:0',
          '10:5 => other.js:5:0',
          // clang-format on
        ],
        'wp:///' /* sourceRoot */);

    const sourceMapJsonUrl = urlString`wp://test/source-map.json`;
    const sourceMap =
        new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, mappingPayload, new Common.Console.Console());

    assertMapping(sourceMap.findEntry(0, 0), 0, 'wp:///example.js', 1, 0);
    assertMapping(sourceMap.findEntry(1, 0), 1, 'wp:///example.js', 3, 0);
    assertMapping(sourceMap.findEntry(4, 0), 2, 'wp:///other.js', 5, 0);
  });

  describe('compatibleForURL', () => {
    const compiledURL = urlString`http://example.com/foo.js`;
    const sourceMappingURL = urlString`${`${compiledURL}.map`}`;
    const sourceRoot = 'webpack:///src';
    const sourceURL = urlString`${`${sourceRoot}/foo.ts`}`;

    it('correctly identifies equal sourcemaps with content', () => {
      const payload = {
        mappings: '',
        sourceRoot,
        sources: ['foo.ts'],
        sourcesContent: ['function foo() {\n  console.log("Hello world!");\n}'],
        version: 3,
      };
      const sourceMap1 =
          new SDK.SourceMap.SourceMap(compiledURL, sourceMappingURL, payload, new Common.Console.Console());
      const sourceMap2 =
          new SDK.SourceMap.SourceMap(compiledURL, sourceMappingURL, payload, new Common.Console.Console());
      assert.isTrue(sourceMap1.compatibleForURL(sourceURL, sourceMap2));
      assert.isTrue(sourceMap2.compatibleForURL(sourceURL, sourceMap1));
    });

    it('correctly identifies equal sourcemaps without content', () => {
      const payload = {
        mappings: '',
        sourceRoot,
        sources: ['foo.ts'],
        version: 3,
      };
      const sourceMap1 =
          new SDK.SourceMap.SourceMap(compiledURL, sourceMappingURL, payload, new Common.Console.Console());
      const sourceMap2 =
          new SDK.SourceMap.SourceMap(compiledURL, sourceMappingURL, payload, new Common.Console.Console());
      assert.isTrue(sourceMap1.compatibleForURL(sourceURL, sourceMap2));
      assert.isTrue(sourceMap2.compatibleForURL(sourceURL, sourceMap1));
    });

    it('correctly differentiates based on content', () => {
      const sourceMap1 = new SDK.SourceMap.SourceMap(compiledURL, sourceMappingURL, {
        mappings: '',
        sourceRoot,
        sources: ['foo.ts'],
        sourcesContent: ['function foo() {\n  console.log("Hello from first!");\n}'],
        version: 3,
      },
                                                     new Common.Console.Console());
      const sourceMap2 = new SDK.SourceMap.SourceMap(compiledURL, sourceMappingURL, {
        mappings: '',
        sourceRoot,
        sources: ['foo.ts'],
        sourcesContent: ['function foo() {\n  console.log("Hello from second!");\n}'],
        version: 3,
      },
                                                     new Common.Console.Console());
      assert.isFalse(sourceMap1.compatibleForURL(sourceURL, sourceMap2));
      assert.isFalse(sourceMap2.compatibleForURL(sourceURL, sourceMap1));
    });

    it('correctly differentiates based on ignore-list hint', () => {
      const payload1 = {
        mappings: '',
        sourceRoot,
        sources: ['foo.ts'],
        sourcesContent: ['function foo() {\n  console.log("Hello world!");\n}'],
        version: 3,
      };
      const payload2 = {
        ...payload1,
        ignoreList: [0],
      };
      const sourceMap1 =
          new SDK.SourceMap.SourceMap(compiledURL, sourceMappingURL, payload1, new Common.Console.Console());
      const sourceMap2 =
          new SDK.SourceMap.SourceMap(compiledURL, sourceMappingURL, payload2, new Common.Console.Console());
      assert.isFalse(sourceMap1.compatibleForURL(sourceURL, sourceMap2));
      assert.isFalse(sourceMap2.compatibleForURL(sourceURL, sourceMap1));
    });
  });

  describe('source URL resolution', () => {
    const noSourceRoot = '';
    const absoluteSourceRootExample = 'http://example.com/src';
    const absoluteSourceRootFoo = 'http://foo.com/src';
    const relativeSourceRootSrc = 'src';
    const relativeSourceRootSlashSrc = '/src';
    const relativeSourceRootSrcSlash = 'src/';
    const relativeSourceRootCSlashD = 'c/d';
    const cases = [
      // No sourceRoot, relative sourceURL. sourceURL is normalized and resolved relative to sourceMapURL.
      {
        sourceRoot: noSourceRoot,
        sourceURL: 'foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/foo.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: 'foo.ts',
        sourceMapURL: 'http://example.com/a/foo.js.map',
        expected: 'http://example.com/a/foo.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: 'foo.ts',
        sourceMapURL: 'http://example.com/a/b/foo.js.map',
        expected: 'http://example.com/a/b/foo.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: '/foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/foo.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: '/foo.ts',
        sourceMapURL: 'http://example.com/a/foo.js.map',
        expected: 'http://example.com/foo.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: '/foo.ts',
        sourceMapURL: 'http://example.com/a/b/foo.js.map',
        expected: 'http://example.com/foo.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: '/./foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/foo.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: '/./foo.ts',
        sourceMapURL: 'http://example.com/a/foo.js.map',
        expected: 'http://example.com/foo.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: '/./foo.ts',
        sourceMapURL: 'http://example.com/a/b/foo.js.map',
        expected: 'http://example.com/foo.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: '../foo.ts',
        sourceMapURL: 'http://example.com/a/b/foo.js.map',
        expected: 'http://example.com/a/foo.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: '../../foo.ts',
        sourceMapURL: 'http://example.com/a/b/foo.js.map',
        expected: 'http://example.com/foo.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: '../../../foo.ts',
        sourceMapURL: 'http://example.com/a/b/foo.js.map',
        expected: 'http://example.com/foo.ts',
      },

      // No sourceRoot, absolute sourceURL. The sourceURL is normalized and then used as-is.
      {
        sourceRoot: noSourceRoot,
        sourceURL: 'webpack://example/src/foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'webpack://example/src/foo.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: 'webpack://example/src/a/b/foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'webpack://example/src/a/b/foo.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: 'webpack://example/../../../src/a/b/foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'webpack://example/src/a/b/foo.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: 'webpack://example/src/a/../b/foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'webpack://example/src/b/foo.ts',
      },

      // Relative sourceRoot, relative sourceURL. The sourceRoot and sourceURL paths are concatenated and normalized before resolving against the sourceMapURL.
      {
        sourceRoot: relativeSourceRootSrc,
        sourceURL: 'foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/src/foo.ts',
      },
      {
        sourceRoot: relativeSourceRootSrc,
        sourceURL: 'foo.ts',
        sourceMapURL: 'http://example.com/a/foo.js.map',
        expected: 'http://example.com/a/src/foo.ts',
      },
      {
        sourceRoot: relativeSourceRootSrc,
        sourceURL: 'foo.ts',
        sourceMapURL: 'http://example.com/a/b/foo.js.map',
        expected: 'http://example.com/a/b/src/foo.ts',
      },
      {
        sourceRoot: relativeSourceRootSrc,
        sourceURL: '/foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/src/foo.ts',
      },
      {
        sourceRoot: relativeSourceRootSrc,
        sourceURL: '/foo.ts',
        sourceMapURL: 'http://example.com/a/foo.js.map',
        expected: 'http://example.com/a/src/foo.ts',
      },
      {
        sourceRoot: relativeSourceRootSrc,
        sourceURL: '/foo.ts',
        sourceMapURL: 'http://example.com/a/b/foo.js.map',
        expected: 'http://example.com/a/b/src/foo.ts',
      },
      {
        sourceRoot: relativeSourceRootSrcSlash,
        sourceURL: 'foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/src/foo.ts',
      },
      {
        sourceRoot: relativeSourceRootSrcSlash,
        sourceURL: 'foo.ts',
        sourceMapURL: 'http://example.com/a/foo.js.map',
        expected: 'http://example.com/a/src/foo.ts',
      },
      {
        sourceRoot: relativeSourceRootSrcSlash,
        sourceURL: 'foo.ts',
        sourceMapURL: 'http://example.com/a/b/foo.js.map',
        expected: 'http://example.com/a/b/src/foo.ts',
      },
      {
        sourceRoot: relativeSourceRootSlashSrc,
        sourceURL: 'foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/src/foo.ts',
      },
      {
        sourceRoot: relativeSourceRootSlashSrc,
        sourceURL: 'foo.ts',
        sourceMapURL: 'http://example.com/a/foo.js.map',
        expected: 'http://example.com/src/foo.ts',
      },
      {
        sourceRoot: relativeSourceRootSlashSrc,
        sourceURL: 'foo.ts',
        sourceMapURL: 'http://example.com/a/b/foo.js.map',
        expected: 'http://example.com/src/foo.ts',
      },
      {
        sourceRoot: relativeSourceRootSrc,
        sourceURL: '../foo.ts',
        sourceMapURL: 'http://example.com/a/b/foo.js.map',
        expected: 'http://example.com/a/b/foo.ts',
      },
      {
        sourceRoot: relativeSourceRootSrc,
        sourceURL: '../../foo.ts',
        sourceMapURL: 'http://example.com/a/b/foo.js.map',
        expected: 'http://example.com/a/foo.ts',
      },
      {
        sourceRoot: relativeSourceRootSrc,
        sourceURL: '../../../foo.ts',
        sourceMapURL: 'http://example.com/a/foo.js.map',
        expected: 'http://example.com/foo.ts',
      },

      // Relative sourceRoot, absolute sourceURL. Ignore the sourceRoot, normalize the sourceURL.
      {
        sourceRoot: relativeSourceRootCSlashD,
        sourceURL: 'webpack://example/src/foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'webpack://example/src/foo.ts',
      },
      {
        sourceRoot: relativeSourceRootCSlashD,
        sourceURL: 'webpack://example/../../../src/a/b/foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'webpack://example/src/a/b/foo.ts',
      },

      // Absolute sourceRoot, relative sourceURL. Append the sourceURL path into the sourceRoot path, normalize and use the resulting URL.
      {
        sourceRoot: absoluteSourceRootExample,
        sourceURL: 'foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/src/foo.ts',
      },
      {
        sourceRoot: absoluteSourceRootExample,
        sourceURL: 'a/foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/src/a/foo.ts',
      },
      {
        sourceRoot: absoluteSourceRootExample,
        sourceURL: 'a/b/foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/src/a/b/foo.ts',
      },
      {
        sourceRoot: absoluteSourceRootExample,
        sourceURL: '/foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/src/foo.ts',
      },
      {
        sourceRoot: absoluteSourceRootExample,
        sourceURL: '/a/foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/src/a/foo.ts',
      },
      {
        sourceRoot: absoluteSourceRootExample,
        sourceURL: '/a/b/foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/src/a/b/foo.ts',
      },
      {
        sourceRoot: absoluteSourceRootExample,
        sourceURL: '../foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/foo.ts',
      },
      {
        sourceRoot: absoluteSourceRootExample,
        sourceURL: '../../foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/foo.ts',
      },
      {
        sourceRoot: 'http://example.com/src/a/b',
        sourceURL: '../../../foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'http://example.com/foo.ts',
      },

      // Absolute sourceRoot, absolute sourceURL. Ignore the sourceRoot, normalize the sourceURL.
      {
        sourceRoot: absoluteSourceRootFoo,
        sourceURL: 'webpack://example/src/foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'webpack://example/src/foo.ts',
      },
      {
        sourceRoot: absoluteSourceRootFoo,
        sourceURL: 'webpack://example/../../../src/a/b/foo.ts',
        sourceMapURL: 'http://example.com/foo.js.map',
        expected: 'webpack://example/src/a/b/foo.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: 'file.ts',
        sourceMapURL: 'https://example.com/some///random/file.js.map',
        expected: 'https://example.com/some///random/file.ts',
      },
      {
        sourceRoot: noSourceRoot,
        sourceURL: 'https://example.com/some///random/file.ts',
        sourceMapURL: 'https://example.com/some///random/file.js.map',
        expected: 'https://example.com/some///random/file.ts',
      },
    ];

    for (const {sourceRoot, sourceURL, sourceMapURL, expected} of cases) {
      it(`can resolve sourceURL "${sourceURL}" with sourceRoot "${sourceRoot}" and sourceMapURL "${sourceMapURL}"`,
          () => {
            const mappingPayload = {mappings: 'AAAA;;;CACA', sourceRoot, sources: [sourceURL], version: 3};
            const sourceMap = new SDK.SourceMap.SourceMap(compiledUrl, urlString`${sourceMapURL}`, mappingPayload,
                                                          new Common.Console.Console());
            const sourceURLs = sourceMap.sourceURLs();
            assert.lengthOf(sourceURLs, 1, 'unexpected number of original source URLs');
            assert.strictEqual(sourceURLs[0], expected);
          });
    }

    it('does not touch sourceURLs that conflict with the compiled URL', () => {
      const sourceURL = urlString`http://localhost:12345/index.js`;
      const sourceMappingURL = urlString`${`${sourceURL}.map`}`;
      const sourceMap = new SDK.SourceMap.SourceMap(sourceURL, sourceMappingURL, {
        version: 3,
        sources: [sourceURL],
        sourcesContent: ['console.log(42)'],
        mappings: '',
      },
                                                    new Common.Console.Console());
      const sourceURLs = sourceMap.sourceURLs();
      assert.lengthOf(sourceURLs, 1);
      assert.strictEqual(sourceURLs[0], sourceURL);
    });
  });

  describe('automatic ignore-listing', () => {
    it('parses the known third parties from the `ignoreList` section', () => {
      const mappingPayload = encodeSourceMap(
          [
            // clang-format off
            '0:0 => vendor.js:1:0',
            '1:0 => main.js:1:0',
            '2:0 => example.js:1:0',
            '3:0 => other.js:1:0',
            // clang-format on
          ],
          'wp:///' /* sourceRoot */);

      mappingPayload.ignoreList = [0 /* vendor.js */, 3 /* other.js */];

      const sourceMapJsonUrl = urlString`wp://test/source-map.json`;
      const sourceMap =
          new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, mappingPayload, new Common.Console.Console());

      assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///vendor.js`));
      assert.isFalse(sourceMap.hasIgnoreListHint(urlString`wp:///main.js`));
      assert.isFalse(sourceMap.hasIgnoreListHint(urlString`wp:///example.js`));
      assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///other.js`));
    });

    it('parses the known third parties from the deprecated `x_google_ignoreList` section if `ignoreList` is not present',
       () => {
         const mappingPayload = encodeSourceMap(
             [
               // clang-format off
               '0:0 => vendor.js:1:0',
               '1:0 => main.js:1:0',
               '2:0 => example.js:1:0',
               '3:0 => other.js:1:0',
               // clang-format on
             ],
             'wp:///' /* sourceRoot */);

         mappingPayload.x_google_ignoreList = [0 /* vendor.js */, 3 /* other.js */];

         const sourceMapJsonUrl = urlString`wp://test/source-map.json`;
         const sourceMap =
             new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, mappingPayload, new Common.Console.Console());

         assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///vendor.js`));
         assert.isFalse(sourceMap.hasIgnoreListHint(urlString`wp:///main.js`));
         assert.isFalse(sourceMap.hasIgnoreListHint(urlString`wp:///example.js`));
         assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///other.js`));
       });

    it('parses the known third parties from the `ignoreList` section and ignores deprecated `x_google_ignoreList`',
       () => {
         const mappingPayload = encodeSourceMap(
             [
               // clang-format off
               '0:0 => vendor.js:1:0',
               '1:0 => main.js:1:0',
               '2:0 => example.js:1:0',
               '3:0 => other.js:1:0',
               // clang-format on
             ],
             'wp:///' /* sourceRoot */);

         mappingPayload.ignoreList = [0 /* vendor.js */, 3 /* other.js */];
         mappingPayload.x_google_ignoreList = [1 /* main.js */, 2 /* example.js */];

         const sourceMapJsonUrl = urlString`wp://test/source-map.json`;
         const sourceMap =
             new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, mappingPayload, new Common.Console.Console());

         assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///vendor.js`));
         assert.isFalse(sourceMap.hasIgnoreListHint(urlString`wp:///main.js`));
         assert.isFalse(sourceMap.hasIgnoreListHint(urlString`wp:///example.js`));
         assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///other.js`));
       });

    it('computes ranges for third party code in a simple case', () => {
      const mappingPayload = encodeSourceMap(
          [
            // clang-format off
            '0:0 => vendor1.js:1:0',
            '1:0 => vendor2.js:1:0',
            '2:0 => vendor3.js:1:0',
            '3:0 => foo.js:1:0', // known end
            // clang-format on
          ],
          'wp:///' /* sourceRoot */);

      mappingPayload.ignoreList = [0 /* vendor1.js */, 1 /* vendor2.js */, 2 /* vendor3.js */];

      const sourceMapJsonUrl = urlString`wp://test/source-map.json`;
      const sourceMap =
          new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, mappingPayload, new Common.Console.Console());

      assert.isFalse(sourceMap.hasIgnoreListHint(urlString`wp:///foo.js`));
      assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///vendor1.js`));
      assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///vendor2.js`));
      assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///vendor3.js`));

      assert.deepEqual(sourceMap.findRanges(url => sourceMap.hasIgnoreListHint(url)) as [], [
        {
          startLine: 0,
          startColumn: 0,
          endLine: 3,
          endColumn: 0,
        },
      ]);
    });

    it('computes ranges for third party code when parts of the script are third-party', () => {
      const mappingPayload = encodeSourceMap(
          [
            // clang-format off
            '10:9 => foo.js:1:0',
            '11:8 => vendor1.js:1:0',
            '12:7 => vendor1.js:1:0',
            '13:6 => bar.js:1:0',
            '14:5 => vendor1.js:1:0',
            '15:4 => vendor2.js:1:0',
            '16:3 => vendor1.js:1:0',
            '17:2 => foo.js:1:0',
            '18:1 => baz.js:1:0',
            '19:0 => vendor3.js:1:0', // unknown end
            // clang-format on
          ],
          'wp:///' /* sourceRoot */);

      mappingPayload.ignoreList = [1 /* vendor1.js */, 3 /* vendor2.js */, 5 /* vendor3.js */];

      const sourceMapJsonUrl = urlString`wp://test/source-map.json`;
      const sourceMap =
          new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, mappingPayload, new Common.Console.Console());

      assert.isFalse(sourceMap.hasIgnoreListHint(urlString`wp:///foo.js`));
      assert.isFalse(sourceMap.hasIgnoreListHint(urlString`wp:///bar.js`));
      assert.isFalse(sourceMap.hasIgnoreListHint(urlString`wp:///baz.js`));
      assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///vendor1.js`));
      assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///vendor2.js`));
      assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///vendor3.js`));

      assert.deepEqual(sourceMap.findRanges(url => sourceMap.hasIgnoreListHint(url)) as [], [
        {
          startLine: 11,
          startColumn: 8,
          endLine: 13,
          endColumn: 6,
        },
        {
          startLine: 14,
          startColumn: 5,
          endLine: 17,
          endColumn: 2,
        },
        {
          startLine: 19,
          startColumn: 0,
          endLine: 2147483647,
          endColumn: 2147483647,
        },
      ]);
    });

    it('computes ranges when the first mapping is for third-party code that is not on the first char', () => {
      const mappingPayload = encodeSourceMap(
          [
            // clang-format off
            '10:9 => vendor1.js:1:0', // initial mapping not at 0:0
            '11:8 => vendor2.js:1:0',
            '12:7 => vendor3.js:1:0',
            '13:6 => foo.js:1:0', // known end
            // clang-format on
          ],
          'wp:///' /* sourceRoot */);

      mappingPayload.ignoreList = [0 /* vendor1.js */, 1 /* vendor2.js */, 2 /* vendor3.js */];

      const sourceMapJsonUrl = urlString`wp://test/source-map.json`;
      const sourceMap =
          new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, mappingPayload, new Common.Console.Console());

      assert.isFalse(sourceMap.hasIgnoreListHint(urlString`wp:///foo.js`));
      assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///vendor1.js`));
      assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///vendor2.js`));
      assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///vendor3.js`));

      assert.deepEqual(sourceMap.findRanges(url => sourceMap.hasIgnoreListHint(url)) as [], [
        {
          startLine: 10,   // By default, unmapped code (before 10:9) is not considered
          startColumn: 9,  // special, and will therefore not be included in the range.
          endLine: 13,
          endColumn: 6,
        },
      ]);

      assert.deepEqual(sourceMap.findRanges(url => sourceMap.hasIgnoreListHint(url), {isStartMatching: true}) as [], [
        {
          startLine: 0,    // Starting at 0:0 instead of 10:9 because all the code until
          startColumn: 0,  // the initial mapping is now assumed to match the predicate.
          endLine: 13,
          endColumn: 6,
        },
      ]);
    });

    it('computes ranges when the first mapping is for first-party code that is not on the first char', () => {
      const mappingPayload = encodeSourceMap(
          [
            // clang-format off
            '5:5 => foo.js:1:0', // initial mapping not at 0:0
            '10:9 => vendor1.js:1:0',
            '11:8 => vendor2.js:1:0',
            '12:7 => vendor3.js:1:0',
            '13:6 => foo.js:1:0', // known end
            // clang-format on
          ],
          'wp:///' /* sourceRoot */);

      mappingPayload.ignoreList = [1 /* vendor1.js */, 2 /* vendor2.js */, 3 /* vendor3.js */];

      const sourceMapJsonUrl = urlString`wp://test/source-map.json`;
      const sourceMap =
          new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, mappingPayload, new Common.Console.Console());

      assert.isFalse(sourceMap.hasIgnoreListHint(urlString`wp:///foo.js`));
      assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///vendor1.js`));
      assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///vendor2.js`));
      assert.isTrue(sourceMap.hasIgnoreListHint(urlString`wp:///vendor3.js`));

      assert.deepEqual(sourceMap.findRanges(url => sourceMap.hasIgnoreListHint(url)) as [], [
        {
          startLine: 10,   // By default, unmapped code (before 5:5) is not considered
          startColumn: 9,  // special, and will therefore not be included in the range.
          endLine: 13,
          endColumn: 6,
        },
      ]);

      assert.deepEqual(sourceMap.findRanges(url => sourceMap.hasIgnoreListHint(url), {isStartMatching: true}) as [], [
        {
          startLine: 0,    // Starting at 0:0 instead of 10:9 because all the code until
          startColumn: 0,  // the initial mapping is now assumed to match the predicate.
          endLine: 5,      // And because the first source url is not hinted as being on
          endColumn: 5,    // the ignore-list, there's now an extra initial range.
        },
        {
          startLine: 10,
          startColumn: 9,
          endLine: 13,
          endColumn: 6,
        },
      ]);
    });
  });

  describe('loadSourceMap', () => {
    const payload: SDK.SourceMap.SourceMapV3 = {version: 3, sources: [], mappings: ''};
    const {parseSourceMap} = SDK.SourceMap;

    it('can parse sourcemap with BOM at the beginning of the file', () => {
      const content = '\uFEFF' + JSON.stringify(payload);
      assert.deepEqual(parseSourceMap(content), payload);
    });

    it('skips over first line when file starts with )]}', () => {
      const content = ')]} {"version": 2}\n' + JSON.stringify(payload);
      assert.deepEqual(parseSourceMap(content), payload);
    });
  });

  describe('reverseMapTextRanges', () => {
    const {SourceMap} = SDK.SourceMap;
    const {TextRange} = TextUtils.TextRange;

    it('yields an empty array for unknown source URLs', () => {
      const sourceMap = new SourceMap(compiledUrl, sourceMapJsonUrl, encodeSourceMap(['0:0 => example.js:0:0']),
                                      new Common.Console.Console());
      assert.isEmpty(sourceMap.reverseMapTextRanges(sourceUrlOther, new TextRange(0, 0, 1, 1)));
    });

    it('yields a single range for trivial single-line, fully contained mappings', () => {
      const sourceMap = new SourceMap(compiledUrl, sourceMapJsonUrl, encodeSourceMap([
                                        '0:0 => example.js:0:0',
                                        '0:5 => example.js:0:6',
                                        '1:0 => other.js:0:0',
                                        '1:8 => other.js:0:9',
                                      ]),
                                      new Common.Console.Console());

      const exampleRanges = sourceMap.reverseMapTextRanges(sourceUrlExample, new TextRange(0, 0, 0, 6));
      assert.lengthOf(exampleRanges, 1, 'expected a single range');
      assert.deepEqual(exampleRanges[0], new TextRange(0, 0, 0, 5));

      const otherRanges = sourceMap.reverseMapTextRanges(sourceUrlOther, new TextRange(0, 4, 0, 7));
      assert.lengthOf(otherRanges, 1, 'expected a single range');
      assert.deepEqual(otherRanges[0], new TextRange(1, 0, 1, 8));
    });

    it('yields a combined range for adjacent single-line mappings', () => {
      const sourceMap = new SourceMap(compiledUrl, sourceMapJsonUrl, encodeSourceMap([
                                        '0:0 => example.js:0:0',
                                        '0:5 => example.js:0:5',
                                        '0:9 => example.js:0:9',
                                        '5:0 => other.js:1:1',
                                        '5:1 => other.js:1:4',
                                        '5:8 => other.js:1:8',
                                      ]),
                                      new Common.Console.Console());

      const exampleRanges = sourceMap.reverseMapTextRanges(sourceUrlExample, new TextRange(0, 1, 0, 6));
      assert.lengthOf(exampleRanges, 1, 'expected a single range');
      assert.deepEqual(exampleRanges[0], new TextRange(0, 0, 0, 9));

      const otherRanges = sourceMap.reverseMapTextRanges(sourceUrlOther, new TextRange(1, 1, 1, 7));
      assert.lengthOf(otherRanges, 1, 'expected a single range');
      assert.deepEqual(otherRanges[0], new TextRange(5, 0, 5, 8));
    });

    it('yields a combined range for adjacent multi-line mappings', () => {
      const sourceMap = new SourceMap(compiledUrl, sourceMapJsonUrl, encodeSourceMap([
                                        '0:0 => example.js:0:0',
                                        '2:5 => example.js:1:5',
                                        '9:9 => example.js:1:9',
                                      ]),
                                      new Common.Console.Console());

      let exampleRanges = sourceMap.reverseMapTextRanges(sourceUrlExample, new TextRange(0, 0, 1, 6));
      assert.lengthOf(exampleRanges, 1, 'expected a single range');
      assert.deepEqual(exampleRanges[0], new TextRange(0, 0, 9, 9));

      exampleRanges = sourceMap.reverseMapTextRanges(sourceUrlExample, new TextRange(0, 0, 1, 9));
      assert.lengthOf(exampleRanges, 1, 'expected a single range');
      assert.deepEqual(exampleRanges[0], new TextRange(0, 0, 9, 9));
    });

    it('does not include a mapping on an earlier line just because its column is smaller', () => {
      const sourceMap = new SourceMap(compiledUrl, sourceMapJsonUrl, encodeSourceMap([
                                        '0:0 => example.js:0:0',
                                        '0:4 => example.js:1:2',
                                        '0:8 => example.js:3:0',
                                      ]),
                                      new Common.Console.Console());

      // The mapping for 1:2 covers the queried range, while the one for 0:0 ends at 1:2.
      const exampleRanges = sourceMap.reverseMapTextRanges(sourceUrlExample, new TextRange(2, 0, 2, 3));
      assert.deepEqual(exampleRanges, [new TextRange(0, 4, 0, 8)]);
    });

    it('correctly handles exact range matches', () => {
      const sourceMap = new SourceMap(compiledUrl, sourceMapJsonUrl, encodeSourceMap([
                                        '0:0 => example.js:0:0',
                                        '0:1 => example.js:0:3',
                                      ]),
                                      new Common.Console.Console());

      const exampleRanges = sourceMap.reverseMapTextRanges(sourceUrlExample, new TextRange(0, 0, 0, 3));
      assert.lengthOf(exampleRanges, 1, 'expected a single range');
      assert.deepEqual(exampleRanges[0], new TextRange(0, 0, 0, 1));
    });

    it('correctly handles un-mapped prefixes in source files', () => {
      const sourceMap = new SourceMap(compiledUrl, sourceMapJsonUrl, encodeSourceMap([
                                        '1:2 => example.js:4:0',
                                        '3:4 => example.js:4:5',
                                      ]),
                                      new Common.Console.Console());

      const exampleRanges = sourceMap.reverseMapTextRanges(sourceUrlExample, new TextRange(0, 0, 4, 1));
      assert.lengthOf(exampleRanges, 1, 'expected a single range');
      assert.deepEqual(exampleRanges[0], new TextRange(1, 2, 3, 4));
    });

    it('correctly handles un-mapped suffixes in source files', () => {
      const sourceMap = new SourceMap(compiledUrl, sourceMapJsonUrl, encodeSourceMap([
                                        '1:2 => example.js:4:0',
                                        '3:4 => example.js:4:5',
                                      ]),
                                      new Common.Console.Console());

      let exampleRanges = sourceMap.reverseMapTextRanges(sourceUrlExample, new TextRange(4, 0, 10, 0));
      assert.lengthOf(exampleRanges, 1, 'expected a single range');
      assert.deepEqual(exampleRanges[0], TextRange.createUnboundedFromLocation(1, 2));

      exampleRanges = sourceMap.reverseMapTextRanges(sourceUrlExample, new TextRange(4, 1, 10, 0));
      assert.lengthOf(exampleRanges, 1, 'expected a single range');
      assert.deepEqual(exampleRanges[0], TextRange.createUnboundedFromLocation(1, 2));

      exampleRanges = sourceMap.reverseMapTextRanges(sourceUrlExample, new TextRange(4, 5, 10, 0));
      assert.lengthOf(exampleRanges, 1, 'expected a single range');
      assert.deepEqual(exampleRanges[0], TextRange.createUnboundedFromLocation(3, 4));

      exampleRanges = sourceMap.reverseMapTextRanges(sourceUrlExample, new TextRange(4, 8, 10, 0));
      assert.lengthOf(exampleRanges, 1, 'expected a single range');
      assert.deepEqual(exampleRanges[0], TextRange.createUnboundedFromLocation(3, 4));
    });

    it('correctly handles single-line mappings with holes', () => {
      const sourceMap = new SourceMap(compiledUrl, sourceMapJsonUrl, encodeSourceMap([
                                        '1:0 => example.js:4:0',
                                        '1:1 => other.js:6:0',
                                        '1:4 => example.js:4:5',
                                        '1:5 => example.js:4:8',
                                        '1:6 => example.js:1:0',
                                        '1:7 => example.js:4:9',
                                      ]),
                                      new Common.Console.Console());

      let exampleRanges = sourceMap.reverseMapTextRanges(sourceUrlExample, new TextRange(4, 1, 4, 6));
      assert.lengthOf(exampleRanges, 2, 'expected two distinct ranges');
      assert.deepEqual(exampleRanges[0], new TextRange(1, 0, 1, 1));
      assert.deepEqual(exampleRanges[1], new TextRange(1, 4, 1, 5));

      exampleRanges = sourceMap.reverseMapTextRanges(sourceUrlExample, new TextRange(4, 1, 4, 9));
      assert.lengthOf(exampleRanges, 2, 'expected two distinct ranges');
      assert.deepEqual(exampleRanges[0], new TextRange(1, 0, 1, 1));
      assert.deepEqual(exampleRanges[1], new TextRange(1, 4, 1, 6));
    });

    it('correctly handles overlapping mappings', () => {
      // This presents a really weird example, which we believe is unlikely to be relevant
      // in practice. But just in case, this test case serves as a documentation for how
      // DevTools will currently resolve this case: It will purely go by the reverse
      // mapping to figure out which chunks belong together and then afterwards will
      // try to combine mappings in the order in which the reverse mappings are sorted.
      const sourceMap = new SourceMap(compiledUrl, sourceMapJsonUrl, encodeSourceMap([
                                        '1:0 => example.js:1:0',
                                        '1:4 => example.js:1:5',
                                        '1:5 => example.js:1:8',
                                        '2:6 => example.js:1:1',
                                        '2:7 => example.js:1:9',
                                      ]),
                                      new Common.Console.Console());

      const exampleRanges = sourceMap.reverseMapTextRanges(sourceUrlExample, new TextRange(1, 2, 1, 7));
      assert.lengthOf(exampleRanges, 2, 'expected two distinct ranges');
      assert.deepEqual(exampleRanges[0], new TextRange(1, 4, 1, 5));
      assert.deepEqual(exampleRanges[1], new TextRange(2, 6, 2, 7));
    });

    it('correctly sorts and merges adjacent mappings even if source map is unsorted', () => {
      // This is a slight variation of the previous test. We want to ensure that
      // no matter how crazy the source map, we always yield a maximally merged
      // and sorted result.
      const sourceMap = new SourceMap(compiledUrl, sourceMapJsonUrl, encodeSourceMap([
                                        '1:0 => example.js:1:0',
                                        '1:5 => example.js:1:8',
                                        '2:6 => example.js:1:1',
                                        '2:7 => example.js:1:9',
                                      ]),
                                      new Common.Console.Console());

      const exampleRanges = sourceMap.reverseMapTextRanges(sourceUrlExample, new TextRange(1, 0, 1, 9));
      assert.lengthOf(exampleRanges, 1, 'expected a single maximally merged range');
      assert.deepEqual(exampleRanges[0], new TextRange(1, 0, 2, 7));
    });
  });

  it('combines "scopes" proposal scopes appropriately for index maps', () => {
    const info1 = new ScopesCodec.ScopeInfoBuilder()
                      .startSource()
                      .startScope(0, 0, {kind: 'global', key: 'global'})
                      .startScope(10, 0, {name: 'foo', key: 'foo', kind: 'function', isStackFrame: true})
                      .endScope(20, 0)
                      .endScope(30, 0)
                      .endSource()
                      .startRange(0, 0, {scopeKey: 'global'})
                      .startRange(0, 7, {scopeKey: 'foo', isStackFrame: true})
                      .endRange(0, 14)
                      .endRange(0, 21)
                      .build();
    const map1 = ScopesCodec.encode(info1, {
      version: 3,
      sources: ['foo.ts'],
      mappings: '',
    });

    const info2 = new ScopesCodec.ScopeInfoBuilder()
                      .startSource()
                      .startScope(0, 0, {kind: 'global', key: 'global'})
                      .startScope(10, 0, {name: 'bar', key: 'bar', kind: 'function', isStackFrame: true})
                      .endScope(20, 0)
                      .endScope(30, 0)
                      .endSource()
                      .startRange(0, 0, {scopeKey: 'global'})
                      .startRange(0, 7, {scopeKey: 'bar', isStackFrame: true})
                      .endRange(0, 14)
                      .endRange(0, 21)
                      .build();
    const map2 = ScopesCodec.encode(info2, {
      version: 3,
      sources: ['bar.ts'],
      mappings: '',
    });
    const indexMap: SDK.SourceMap.SourceMapV3 = {
      version: 3,
      sections: [
        {offset: {line: 0, column: 0}, map: map1 as SDK.SourceMap.SourceMapV3Object},
        {offset: {line: 1, column: 100}, map: map2 as SDK.SourceMap.SourceMapV3Object},
      ],
    };

    const sourceMap =
        new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, indexMap, new Common.Console.Console());

    assert.strictEqual(sourceMap.findOriginalFunctionName({line: 0, column: 10}), 'foo');
    assert.strictEqual(sourceMap.findOriginalFunctionName({line: 1, column: 110}), 'bar');
  });

  it('translates raw frames using "scopes" proposal information', () => {
    const info = new ScopesCodec.ScopeInfoBuilder()
                     .startSource()
                     .startScope(0, 0, {kind: 'global', key: 'global'})
                     .startScope(10, 0, {name: 'foo', key: 'foo', kind: 'function', isStackFrame: true})
                     .endScope(20, 0)
                     .endScope(30, 0)
                     .endSource()
                     .startRange(0, 0, {scopeKey: 'global'})
                     .startRange(0, 7, {scopeKey: 'foo', isStackFrame: true, isHidden: true})
                     .endRange(0, 14)
                     .endRange(0, 21)
                     .build();
    const map = ScopesCodec.encode(info, {version: 3, sources: ['foo.ts'], mappings: ''});
    const sourceMap = new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, map as SDK.SourceMap.SourceMapV3Object,
                                                  new Common.Console.Console());

    assert.strictEqual(sourceMap.translateRawFrame(0, 10)?.kind, SDK.SourceMapScopesInfo.GeneratedFrameKind.OUTLINED);
    assert.strictEqual(sourceMap.translateRawFrame(0, 17)?.kind, SDK.SourceMapScopesInfo.GeneratedFrameKind.VISIBLE);
  });

  it('translates raw frames of source maps without "scopes" proposal information as VISIBLE', () => {
    const sourceMap = new SDK.SourceMap.SourceMap(
        compiledUrl, sourceMapJsonUrl, encodeSourceMap(['0:0 => example.js:0:0']), new Common.Console.Console());

    assert.strictEqual(sourceMap.translateRawFrame(0, 0)?.kind, SDK.SourceMapScopesInfo.GeneratedFrameKind.VISIBLE);
  });

  it('handles source maps with empty sources list (https://crbug.com/395822775)', () => {
    const sourceMap = new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, {
      version: 3,
      mappings: 'A',
      sources: [],
      names: [],
    },
                                                  new Common.Console.Console());

    assert.doesNotThrow(() => sourceMap.mappings());
  });

  it('handles source maps with illegal source indices (https://crbug.com/395822775)', () => {
    const sourceMap = new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, {
      version: 3,
      mappings: 'ACAA',  // [0, 1, 0, 0]
      sources: [],
      names: [],
    },
                                                  new Common.Console.Console());

    assert.doesNotThrow(() => sourceMap.mappings());
  });

  it('builds scopes fallback when the source map does not have any scope information', async () => {
    const scopeTreeStub = sinon.stub(Formatter.FormatterWorkerPool.formatterWorkerPool(), 'javaScriptScopeTree')
                              .returns(Promise.resolve({start: 0, end: 38, variables: [], kind: 1, children: []}));
    const script = sinon.createStubInstance(SDK.Script.Script, {
      requestContentData: Promise.resolve(
          new TextUtils.ContentData.ContentData('function f() { console.log("hello"); }', false, 'text/javascript')),
    });
    const sourceMap = new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, {
      version: 3,
      // [ 0, 1, 0, 0]
      // [37, 0, 0, 0]
      mappings: 'ACAA,qCAAA',
      sources: ['module1.js', 'module2.js'],
      names: [],
    },
                                                  new Common.Console.Console(), script);

    sinon.assert.notCalled(scopeTreeStub);

    await sourceMap.waitForScopeInfo();

    assert.isTrue(sourceMap.hasScopeInfo());
    assert.isFalse(sourceMap.hasEncodedScopeInfo());
    sinon.assert.calledOnceWithExactly(scopeTreeStub, 'function f() { console.log("hello"); }', 'script');
  });

  describe('hasEncodedScopeInfo', () => {
    it('is true for source maps with "scopes" proposal information', () => {
      const info = new ScopesCodec.ScopeInfoBuilder()
                       .startSource()
                       .startScope(0, 0, {kind: 'global', key: 'global'})
                       .endScope(30, 0)
                       .endSource()
                       .startRange(0, 0, {scopeKey: 'global'})
                       .endRange(0, 21)
                       .build();
      const map = ScopesCodec.encode(info, {version: 3, sources: ['foo.ts'], mappings: ''});
      const sourceMap = new SDK.SourceMap.SourceMap(
          compiledUrl, sourceMapJsonUrl, map as SDK.SourceMap.SourceMapV3Object, new Common.Console.Console());

      assert.isTrue(sourceMap.hasEncodedScopeInfo());
    });

    it('is false for source maps without "scopes" proposal information', () => {
      const sourceMap = new SDK.SourceMap.SourceMap(
          compiledUrl, sourceMapJsonUrl, encodeSourceMap(['0:0 => example.js:0:0']), new Common.Console.Console());

      assert.isFalse(sourceMap.hasEncodedScopeInfo());
    });
  });

  describe('rangeMappings', () => {
    function createSourceMap(payload: SDK.SourceMap.SourceMapV3, console = new Common.Console.Console()) {
      return new SDK.SourceMap.SourceMap(compiledUrl, sourceMapJsonUrl, payload, console);
    }

    describe('decoding', () => {
      it('does not mark any entry as a range mapping without the field', () => {
        const sourceMap = createSourceMap(encodeSourceMap(['0:0 => example.js:0:0', '0:5 => example.js:0:5']));

        assert.deepEqual(sourceMap.mappings().map(entry => entry.isRangeMapping), [false, false]);
      });

      it('marks the entries referenced by the field', () => {
        const sourceMap = createSourceMap(encodeSourceMap([
          '0:0 => example.js:0:0 (range)',
          '0:5 => example.js:0:5',
          '1:0 => example.js:1:0 (range)',
        ]));

        assert.deepEqual(sourceMap.mappings().map(entry => entry.isRangeMapping), [true, false, true]);
      });

      it('keeps the remaining entry data intact', () => {
        const sourceMap = createSourceMap(encodeSourceMap(['0:4 => example.js:2:7@foo (range)']));

        const [entry] = sourceMap.mappings();
        assert.strictEqual(entry.lineNumber, 0);
        assert.strictEqual(entry.columnNumber, 4);
        assert.strictEqual(entry.sourceURL, sourceUrlExample);
        assert.strictEqual(entry.sourceLineNumber, 2);
        assert.strictEqual(entry.sourceColumnNumber, 7);
        assert.strictEqual(entry.name, 'foo');
        assert.isTrue(entry.isRangeMapping);
      });

      it('marks the right entry when the mappings are not sorted', () => {
        // The spec doesn't require `mappings` to be sorted, and `rangeMappings` addresses
        // entries in the order they are encoded, not in the order they end up in. Here the
        // second mapping on line 0 starts at a *lower* column than the first, so the marked
        // entry moves to the back once the mappings are sorted.
        //   [4, 0, 0, 0]  => 0:4 => example.js:0:0
        //   [-1, 0, 1, 0] => 0:3 => example.js:1:0
        const sourceMap = createSourceMap({
          version: 3,
          sources: ['example.js'],
          names: [],
          mappings: 'IAAA,DACA',
          rangeMappings: 'A',
        });

        assert.deepEqual(sourceMap.mappings().map(entry => [entry.columnNumber, entry.isRangeMapping]),
                         [[3, false], [4, true]]);
        assertMapping(sourceMap.findEntry(0, 6), 0, 'example.js', 0, 2);
        assertMapping(sourceMap.findEntry(0, 3), 0, 'example.js', 1, 0);
      });

      it('marks entries of every section of an index map', () => {
        const sourceMap = createSourceMap({
          version: 3,
          sections: [
            {offset: {line: 0, column: 0}, map: encodeSourceMap(['0:0 => example.js:0:0 (range)'])},
            {offset: {line: 2, column: 0}, map: encodeSourceMap(['0:0 => other.js:0:0 (range)'])},
          ],
        });

        assert.deepEqual(sourceMap.mappings().map(entry => [entry.lineNumber, entry.sourceURL, entry.isRangeMapping]),
                         [[0, sourceUrlExample, true], [2, sourceUrlOther, true]]);
      });
    });

    describe('findEntry', () => {
      it('interpolates positions inside the range along the line', () => {
        /*
              example.js:
              0         1
              01234567890123456
                        ^ the range mapping starts here
              ----------------------------------------
              compiled.js:
              0
              0123456789
                ^     ^ and ends where the next mapping starts
        */
        const sourceMap = createSourceMap(encodeSourceMap([
          '0:2 => example.js:0:10 (range)',
          '0:8 => example.js:5:0',
        ]));

        assertMapping(sourceMap.findEntry(0, 2), 0, 'example.js', 0, 10);
        assertMapping(sourceMap.findEntry(0, 3), 0, 'example.js', 0, 11);
        assertMapping(sourceMap.findEntry(0, 7), 0, 'example.js', 0, 15);
        // The range ends where the next mapping begins.
        assertMapping(sourceMap.findEntry(0, 8), 0, 'example.js', 5, 0);
      });

      it('interpolates positions inside the range across newlines', () => {
        const sourceMap = createSourceMap(encodeSourceMap([
          '0:4 => example.js:1:2 (range)',
          '2:6 => example.js:9:0',
        ]));

        assertMapping(sourceMap.findEntry(0, 4), 0, 'example.js', 1, 2);
        assertMapping(sourceMap.findEntry(0, 9), 0, 'example.js', 1, 7);
        // Past a newline both sides restart at column 0, so the column carries over as is.
        assertMapping(sourceMap.findEntry(1, 0), 0, 'example.js', 2, 0);
        assertMapping(sourceMap.findEntry(1, 5), 0, 'example.js', 2, 5);
        assertMapping(sourceMap.findEntry(2, 5), 0, 'example.js', 3, 5);
        assertMapping(sourceMap.findEntry(2, 6), 0, 'example.js', 9, 0);
      });

      it('extends a trailing range mapping indefinitely', () => {
        const sourceMap = createSourceMap(encodeSourceMap(['0:0 => example.js:0:0 (range)']));

        assertMapping(sourceMap.findEntry(5, 3), 0, 'example.js', 5, 3);
      });

      it('reports the queried position as the generated position', () => {
        const sourceMap = createSourceMap(encodeSourceMap([
          '0:2 => example.js:0:10 (range)',
          '0:8 => example.js:5:0',
        ]));

        assertReverseMapping(sourceMap.findEntry(0, 5), 0, 5);
      });

      it('keeps collapsing positions inside a regular mapping', () => {
        const sourceMap = createSourceMap(encodeSourceMap([
          '0:2 => example.js:0:10',
          '0:8 => example.js:5:0',
        ]));

        assertMapping(sourceMap.findEntry(0, 5), 0, 'example.js', 0, 10);
        assertReverseMapping(sourceMap.findEntry(0, 5), 0, 2);
      });

      it('returns null for positions preceding all mappings', () => {
        const sourceMap = createSourceMap(encodeSourceMap(['0:2 => example.js:0:10 (range)']));

        assert.isNull(sourceMap.findEntry(0, 1));
      });

      it('only reports the name at the exact start of the range', () => {
        const sourceMap = createSourceMap(encodeSourceMap([
          '0:0 => example.js:0:0@foo (range)',
          '0:10 => example.js:5:0',
        ]));

        assert.strictEqual(sourceMap.findEntry(0, 0)?.name, 'foo');
        assert.isUndefined(sourceMap.findEntry(0, 3)?.name);
      });

      it('treats positions inside the range as exact', () => {
        const sourceMap = createSourceMap(encodeSourceMap([
          '0:2 => example.js:0:10 (range)',
          '0:8 => example.js:5:0',
          '0:12 => example.js:6:0',
        ]));

        assertMapping(sourceMap.findEntryExact(0, 2), 0, 'example.js', 0, 10);
        assertMapping(sourceMap.findEntryExact(0, 3), 0, 'example.js', 0, 11);
        assertMapping(sourceMap.findEntryExact(0, 7), 0, 'example.js', 0, 15);
        assert.isNull(sourceMap.findEntryExact(0, 1));
        // Positions inside a regular mapping are still not exact.
        assertMapping(sourceMap.findEntryExact(0, 8), 0, 'example.js', 5, 0);
        assert.isNull(sourceMap.findEntryExact(0, 10));
      });
    });

    describe('findEntryRanges', () => {
      it('maps the generated range onto the matching original range', () => {
        const sourceMap = createSourceMap(encodeSourceMap([
          '0:2 => example.js:0:10 (range)',
          '0:8 => example.js:5:0',
        ]));

        const ranges = sourceMap.findEntryRanges(0, 4);

        assert.exists(ranges);
        assert.deepEqual(ranges.range, new TextUtils.TextRange.TextRange(0, 2, 0, 8));
        assert.deepEqual(ranges.sourceRange, new TextUtils.TextRange.TextRange(0, 10, 0, 16));
        assert.strictEqual(ranges.sourceURL, sourceUrlExample);
      });

      it('maps a generated range that spans newlines', () => {
        const sourceMap = createSourceMap(encodeSourceMap([
          '0:4 => example.js:1:2 (range)',
          '2:6 => example.js:9:0',
        ]));

        const ranges = sourceMap.findEntryRanges(1, 0);

        assert.exists(ranges);
        assert.deepEqual(ranges.range, new TextUtils.TextRange.TextRange(0, 4, 2, 6));
        assert.deepEqual(ranges.sourceRange, new TextUtils.TextRange.TextRange(1, 2, 3, 6));
      });

      it('keeps the unbounded end for a trailing range mapping', () => {
        const sourceMap = createSourceMap(encodeSourceMap(['0:0 => example.js:3:1 (range)']));

        const ranges = sourceMap.findEntryRanges(0, 0);

        assert.exists(ranges);
        assert.deepEqual(ranges.range, new TextUtils.TextRange.TextRange(0, 0, 2 ** 31 - 1, 2 ** 31 - 1));
        assert.deepEqual(ranges.sourceRange, new TextUtils.TextRange.TextRange(3, 1, 2 ** 31 - 1, 2 ** 31 - 1));
      });
    });

    describe('reverse lookups', () => {
      /*
       * A range mapping starting at generated 0:4, mapping to original 1:2, and ending where
       * the next mapping starts at generated 2:6. It therefore covers the original text from
       * 1:2 up to (but excluding) 3:6.
       */
      function createSourceMapWithRangeOverLines() {
        return createSourceMap(encodeSourceMap([
          '0:4 => example.js:1:2 (range)',
          '2:6 => example.js:9:0',
        ]));
      }

      describe('rangeMappedSourceRanges', () => {
        it('reports the original text a range mapping covers', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          assert.deepEqual(sourceMap.rangeMappedSourceRanges(sourceUrlExample),
                           [new TextUtils.TextRange.TextRange(1, 2, 3, 6)]);
        });

        it('reports an unbounded end for a trailing range mapping', () => {
          const sourceMap = createSourceMap(encodeSourceMap(['0:0 => example.js:3:1 (range)']));

          assert.deepEqual(sourceMap.rangeMappedSourceRanges(sourceUrlExample),
                           [new TextUtils.TextRange.TextRange(3, 1, SDK.SourceMap.UNBOUNDED, SDK.SourceMap.UNBOUNDED)]);
        });

        it('is empty for sources without range mappings', () => {
          const sourceMap = createSourceMap(encodeSourceMap(['0:0 => example.js:0:0']));

          assert.isEmpty(sourceMap.rangeMappedSourceRanges(sourceUrlExample));
          assert.isEmpty(sourceMap.rangeMappedSourceRanges(sourceUrlOther));
        });
      });

      describe('sourceLineMapping', () => {
        it('resolves a line in the middle of a range mapping', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 2, 0), 1, 0);
          assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 2, 4), 1, 4);
        });

        it('resolves a column in the middle of the first line of a range mapping', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 1, 5), 0, 7);
        });

        it('resolves the last line a range mapping reaches into', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 3, 5), 2, 5);
        });

        it('reports the covered position as the original position', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          assertMapping(sourceMap.sourceLineMapping(sourceUrlExample, 2, 4), 0, 'example.js', 2, 4);
        });

        it('snaps forward to the start of a range mapping', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 1, 0), 0, 4);
        });

        it('returns null for lines beyond the range mapping', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          assert.isNull(sourceMap.sourceLineMapping(sourceUrlExample, 4, 0));
          assert.isNull(sourceMap.sourceLineMapping(sourceUrlExample, 0, 0));
        });

        it('still resolves regular mappings', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 9, 0), 2, 6);
        });

        it('falls back to the start of an empty range mapping', () => {
          // The next mapping starts at the same generated position, so the range mapping
          // covers nothing and only its start entry is left.
          const sourceMap = createSourceMap(encodeSourceMap([
            '0:4 => example.js:1:2 (range)',
            '0:4 => example.js:5:0',
          ]));

          assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 1, 2), 0, 4);
          assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 1, 5), 0, 4);
        });

        it('ignores the line a range mapping ends on if it covers nothing there', () => {
          // The next mapping starts at generated 1:0, so the range mapping ends at original
          // 2:0 and covers nothing on line 2.
          const sourceMap = createSourceMap(encodeSourceMap([
            '0:4 => example.js:1:2 (range)',
            '1:0 => example.js:9:0',
          ]));

          assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 1, 5), 0, 7);
          assert.isNull(sourceMap.sourceLineMapping(sourceUrlExample, 2, 0));
        });

        it('snaps backward to the last column a range mapping covers on its last line', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          // The range mapping covers line 3 up to (but excluding) column 6.
          assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 3, 10), 2, 5);
        });

        describe('with a range mapping and regular mappings on the same line', () => {
          /*
           * Original line 1 has a regular mapping at 1:0, a range mapping covering 1:4 up to
           * (but excluding) 1:8, and, if requested, another regular mapping at
           * `trailingColumn`.
           */
          function createSourceMapWithMixedLine(trailingColumn?: number) {
            const mappings = [
              '0:0 => example.js:1:0',
              '0:2 => example.js:5:0',
              '1:0 => example.js:1:4 (range)',
              '1:4 => example.js:9:0',
            ];
            if (trailingColumn !== undefined) {
              mappings.push(`2:0 => example.js:1:${trailingColumn}`);
            }
            return createSourceMap(encodeSourceMap(mappings));
          }

          it('prefers the range mapping when it gets closer to a column after both', () => {
            const sourceMap = createSourceMapWithMixedLine();

            assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 1, 20), 1, 3);
          });

          it('prefers the regular mapping when it gets closer to a column after both', () => {
            const sourceMap = createSourceMapWithMixedLine(10);

            assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 1, 20), 2, 0);
          });

          it('prefers the range mapping when it covers the column', () => {
            const sourceMap = createSourceMapWithMixedLine(6);

            assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 1, 5), 1, 1);
          });

          it('prefers a later range mapping over a preceding regular mapping', () => {
            const sourceMap = createSourceMapWithMixedLine();

            assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 1, 2), 1, 0);
          });
        });

        describe('with several range mappings on the same line', () => {
          it('picks the range mapping closest to the column', () => {
            // Range mappings covering 1:0 up to 1:2 and 1:6 up to 1:8.
            const sourceMap = createSourceMap(encodeSourceMap([
              '0:0 => example.js:1:0 (range)',
              '0:2 => example.js:5:0',
              '1:0 => example.js:1:6 (range)',
              '1:2 => example.js:9:0',
            ]));

            assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 1, 4), 1, 0);
            assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 1, 20), 1, 1);
          });

          it('picks the first range mapping when overlapping ones map the column', () => {
            // Two range mappings both covering 1:0 up to 1:10.
            const sourceMap = createSourceMap(encodeSourceMap([
              '0:0 => example.js:1:0 (range)',
              '0:10 => example.js:5:0',
              '1:0 => example.js:1:0 (range)',
              '1:10 => example.js:9:0',
            ]));

            assertReverseMapping(sourceMap.sourceLineMapping(sourceUrlExample, 1, 3), 0, 3);
          });
        });
      });

      describe('findReverseEntries', () => {
        it('interpolates a position covered by a range mapping', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          const entries = sourceMap.findReverseEntries(sourceUrlExample, 2, 0);

          assert.deepEqual(entries.map(entry => [entry.lineNumber, entry.columnNumber]), [[1, 0]]);
        });

        it('returns the original entry for the exact start of a range mapping', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          const entries = sourceMap.findReverseEntries(sourceUrlExample, 1, 2);

          assert.deepEqual(entries.map(entry => [entry.lineNumber, entry.columnNumber]), [[0, 4]]);
        });

        it('reports every range mapping that covers the position', () => {
          // Both range mappings cover the original text from 0:0 up to 0:10, as happens when
          // a bundler duplicates code.
          const sourceMap = createSourceMap(encodeSourceMap([
            '0:0 => example.js:0:0 (range)',
            '0:10 => example.js:0:0 (range)',
            '0:20 => example.js:5:0',
          ]));

          const entries = sourceMap.findReverseEntries(sourceUrlExample, 0, 3);

          assert.deepEqual(entries.map(entry => [entry.lineNumber, entry.columnNumber]), [[0, 3], [0, 13]]);
        });
      });

      describe('findReverseRanges', () => {
        it('reports a single character for a position covered by a range mapping', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          assert.deepEqual(sourceMap.findReverseRanges(sourceUrlExample, 2, 0),
                           [new TextUtils.TextRange.TextRange(1, 0, 1, 1)]);
        });

        it('still reports the full span of regular mappings', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          assert.deepEqual(sourceMap.findReverseRanges(sourceUrlExample, 9, 0),
                           [new TextUtils.TextRange.TextRange(2, 6, 2 ** 31 - 1, 2 ** 31 - 1)]);
        });
      });

      describe('reverseMapTextRanges', () => {
        it('maps the intersection with a range mapping', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          assert.deepEqual(
              sourceMap.reverseMapTextRanges(sourceUrlExample, new TextUtils.TextRange.TextRange(2, 0, 2, 3)),
              [new TextUtils.TextRange.TextRange(1, 0, 1, 3)]);
        });

        it('clips the queried range to what the range mapping covers', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          assert.deepEqual(
              sourceMap.reverseMapTextRanges(sourceUrlExample, new TextUtils.TextRange.TextRange(0, 0, 2, 1)),
              [new TextUtils.TextRange.TextRange(0, 4, 1, 1)]);
        });

        it('combines the intersection with the regular mappings the queried range also overlaps', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          // The range mapping maps 2:0 up to 3:6 onto 1:0 up to 2:6, which is where the regular
          // mapping for 9:0 starts, so the two are merged.
          assert.deepEqual(
              sourceMap.reverseMapTextRanges(sourceUrlExample, new TextUtils.TextRange.TextRange(2, 0, 9, 5)),
              [new TextUtils.TextRange.TextRange(1, 0, 2 ** 31 - 1, 2 ** 31 - 1)]);
        });

        it('ends the combined range where the mapping after the overlapped regular mapping starts', () => {
          const sourceMap = createSourceMap(encodeSourceMap([
            '0:4 => example.js:1:2 (range)',
            '2:6 => example.js:9:0',
            '4:0 => example.js:12:0',
          ]));

          // The regular mapping for 9:0 spans 2:6 up to 4:0, and the mapping for 12:0 is not
          // part of the queried range.
          assert.deepEqual(
              sourceMap.reverseMapTextRanges(sourceUrlExample, new TextUtils.TextRange.TextRange(2, 0, 9, 5)),
              [new TextUtils.TextRange.TextRange(1, 0, 4, 0)]);
        });

        it('ignores a range mapping ending before the queried range', () => {
          // Range mappings covering 0:0 up to 0:7 and 0:15 up to 0:19.
          const sourceMap = createSourceMap(encodeSourceMap([
            '0:0 => example.js:0:0 (range)',
            '0:7 => example.js:0:15 (range)',
            '0:11 => example.js:5:0',
          ]));

          assert.deepEqual(
              sourceMap.reverseMapTextRanges(sourceUrlExample, new TextUtils.TextRange.TextRange(0, 8, 0, 14)), []);
        });

        it('ignores a range mapping starting after the queried range', () => {
          // A range mapping covering 0:5 up to 0:9.
          const sourceMap = createSourceMap(encodeSourceMap([
            '0:0 => example.js:0:5 (range)',
            '0:4 => example.js:5:0',
          ]));

          assert.deepEqual(
              sourceMap.reverseMapTextRanges(sourceUrlExample, new TextUtils.TextRange.TextRange(0, 0, 0, 3)), []);
        });

        it('maps an empty queried range inside a range mapping to an empty range', () => {
          const sourceMap = createSourceMapWithRangeOverLines();

          assert.deepEqual(
              sourceMap.reverseMapTextRanges(sourceUrlExample, new TextUtils.TextRange.TextRange(2, 3, 2, 3)),
              [new TextUtils.TextRange.TextRange(1, 3, 1, 3)]);
        });

        it('maps an empty queried range outside every range mapping to nothing', () => {
          // Range mappings covering 0:0 up to 0:7 and 0:15 up to 0:19.
          const sourceMap = createSourceMap(encodeSourceMap([
            '0:0 => example.js:0:0 (range)',
            '0:7 => example.js:0:15 (range)',
            '0:11 => example.js:5:0',
          ]));

          assert.deepEqual(
              sourceMap.reverseMapTextRanges(sourceUrlExample, new TextUtils.TextRange.TextRange(0, 10, 0, 10)), []);
        });

        it('finds a range mapping that a later, shorter one overlaps', () => {
          // A range mapping covering 1:0 up to 3:0, and one starting later that only covers
          // 1:5 up to 1:7.
          const sourceMap = createSourceMap(encodeSourceMap([
            '0:0 => example.js:1:0 (range)',
            '2:0 => example.js:9:0',
            '3:0 => example.js:1:5 (range)',
            '3:2 => example.js:9:5',
          ]));

          assert.deepEqual(
              sourceMap.reverseMapTextRanges(sourceUrlExample, new TextUtils.TextRange.TextRange(2, 0, 2, 4)),
              [new TextUtils.TextRange.TextRange(1, 0, 1, 4)]);
        });

        it('does not include a regular mapping that ends where a later-line range mapping starts', () => {
          // The regular mapping covers 0:0 up to 1:2, and the range mapping covers 1:2 onwards.
          const sourceMap = createSourceMap(encodeSourceMap([
            '0:0 => example.js:0:0',
            '0:4 => example.js:1:2 (range)',
          ]));

          assert.deepEqual(
              sourceMap.reverseMapTextRanges(sourceUrlExample, new TextUtils.TextRange.TextRange(2, 0, 2, 3)),
              [new TextUtils.TextRange.TextRange(1, 0, 1, 3)]);
        });

        it('keeps the end unbounded when an unbounded query meets the last range mapping', () => {
          // The last entry is a range mapping, so it covers 1:2 up to the end of the source.
          const sourceMap = createSourceMap(encodeSourceMap([
            '0:4 => example.js:1:2 (range)',
          ]));

          assert.deepEqual(sourceMap.reverseMapTextRanges(
                               sourceUrlExample, TextUtils.TextRange.TextRange.createUnboundedFromLocation(1, 5)),
                           [new TextUtils.TextRange.TextRange(0, 7, 2 ** 31 - 1, 2 ** 31 - 1)]);
        });
      });
    });

    describe('malformed input', () => {
      /**
       * A malformed field never takes the source map with it, so this parses the
       * {@link payload} and asserts that it didn't fail.
       *
       * @returns which of the parsed entries are marked as range mappings.
       */
      function rangeMappingsOfValidSourceMap(payload: SDK.SourceMap.SourceMapV3Object): boolean[] {
        const error = sinon.stub(console, 'error');

        const sourceMap = createSourceMap(payload);

        sinon.assert.notCalled(error);
        return sourceMap.mappings().map(entry => entry.isRangeMapping);
      }

      it('skips an index that is past the end of its line', () => {
        const payload = encodeSourceMap(['0:0 => example.js:0:0', '1:0 => example.js:1:0']);

        assert.deepEqual(rangeMappingsOfValidSourceMap({...payload, rangeMappings: 'B;A'}), [false, true]);
      });

      it('keeps the valid indices of a line with more range mappings than mappings', () => {
        const payload = encodeSourceMap(['0:0 => example.js:0:0', '0:5 => example.js:0:5']);

        assert.deepEqual(rangeMappingsOfValidSourceMap({...payload, rangeMappings: 'BB'}), [false, true]);
      });

      it('skips indices on lines without any mappings', () => {
        const payload = encodeSourceMap(['0:0 => example.js:0:0']);

        assert.deepEqual(rangeMappingsOfValidSourceMap({...payload, rangeMappings: 'A;A;A'}), [true]);
      });

      it('skips an index that points at a mapping without an original position', () => {
        const payload = encodeSourceMap(['0:0', '0:5 => example.js:0:5']);

        assert.deepEqual(rangeMappingsOfValidSourceMap({...payload, rangeMappings: 'AB'}), [false, true]);
      });

      it('tolerates a relative index of zero', () => {
        const payload = encodeSourceMap(['0:0 => example.js:0:0', '0:5 => example.js:0:5']);

        assert.deepEqual(rangeMappingsOfValidSourceMap({...payload, rangeMappings: 'AAB'}), [true, true]);
      });

      it('ignores the field when an index does not fit into 32 bits', () => {
        const payload = encodeSourceMap(['0:0 => example.js:0:0']);

        assert.deepEqual(rangeMappingsOfValidSourceMap({...payload, rangeMappings: 'gggggggB'}), [false]);
      });

      it('ignores the field when it is not a string', () => {
        const payload = encodeSourceMap(['0:0 => example.js:0:0']);

        assert.deepEqual(rangeMappingsOfValidSourceMap({...payload, rangeMappings: {x: 'foo'} as unknown as string}),
                         [false]);
      });

      it('accepts trailing empty lines beyond the mappings', () => {
        const error = sinon.stub(console, 'error');
        const payload = encodeSourceMap(['1:0 => example.js:0:0']);

        const sourceMap = createSourceMap({...payload, rangeMappings: ';A;;;'});

        assert.deepEqual(sourceMap.mappings().map(entry => entry.isRangeMapping), [true]);
        sinon.assert.notCalled(error);
      });
    });
  });
});
