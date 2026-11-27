// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';

import * as TextUtils from './text_utils.js';

const {urlString} = Platform.DevToolsPath;

describe('StaticContentProvider', () => {
  const jsonResource = Common.ResourceType.ResourceType.fromMimeType('application/json');
  const testUrl = urlString`www.testurl.com`;

  it('can be created from a string source', () => {
    const provider =
        TextUtils.StaticContentProvider.StaticContentProvider.fromString(testUrl, jsonResource, '{ "hello": "world" }');

    assert.instanceOf(provider, TextUtils.StaticContentProvider.StaticContentProvider);
    assert.strictEqual(provider.contentURL(), testUrl);
    assert.strictEqual(provider.contentType(), jsonResource);
  });

  it('lazily fetches its contents when requestContentData is called', async () => {
    const jsonContent = '{ "hello": "world" }';
    const provider =
        TextUtils.StaticContentProvider.StaticContentProvider.fromString(testUrl, jsonResource, jsonContent);

    const contents = await provider.requestContentData();

    assert.instanceOf(contents, TextUtils.ContentData.ContentData);
    assert.strictEqual(contents.text, jsonContent);
    assert.isFalse(contents.createdFromBase64);
  });

  describe('searchInContent', () => {
    const searchContent = [
      'function searchTestUniqueString()',
      '{',
      '    var variable = 0;',
      '    // searchTestUniqueString two occurrences on the same line searchTestUniqueString',
      '    // searchTestUniqueString on the next line.',
      '    var variable2 = 0;',
      '}',
      '',
      'function doSomething()',
      '{',
      '    searchTestUniqueString();',
      '    // SEARCHTestUniqueString();',
      '}',
      '',
      '// searchTestUnique space String',
      '// AAAAAAAAAAA 11xA here',
      '',
      '// replaceMe1',
      '// replaceMe2 replaceMe2',
      '',
      '// REPLACEME1',
      '// REPLACEME2 REPLACEME2',
      '',
      '',
      '// replaceMe3',
      '// replaceMe4 replaceMe4',
      '// REPLACEME3',
      '// REPLACEME4 REPLACEME4',
      '',
    ].join('\n');

    const expectedCaseSensitiveMatches = [
      new TextUtils.ContentProvider.SearchMatch(0, 'function searchTestUniqueString()', 9, 22),
      new TextUtils.ContentProvider.SearchMatch(
          3, '    // searchTestUniqueString two occurrences on the same line searchTestUniqueString', 7, 22),
      new TextUtils.ContentProvider.SearchMatch(
          3, '    // searchTestUniqueString two occurrences on the same line searchTestUniqueString', 63, 22),
      new TextUtils.ContentProvider.SearchMatch(4, '    // searchTestUniqueString on the next line.', 7, 22),
      new TextUtils.ContentProvider.SearchMatch(10, '    searchTestUniqueString();', 4, 22),
    ];

    function createScriptProvider(): TextUtils.StaticContentProvider.StaticContentProvider {
      return TextUtils.StaticContentProvider.StaticContentProvider.fromString(
          urlString``, Common.ResourceType.resourceTypes.Script, searchContent);
    }

    it('returns identical matches across repeated case-sensitive plain-text searches', async () => {
      const provider = createScriptProvider();

      assert.deepEqual(await provider.searchInContent('searchTestUniqueString', true, false),
                       expectedCaseSensitiveMatches);
      assert.deepEqual(await provider.searchInContent('searchTestUniqueString', true, false),
                       expectedCaseSensitiveMatches);
    });

    it('matches regular expressions case-insensitively', async () => {
      const provider = createScriptProvider();

      assert.deepEqual(await provider.searchInContent('[a-z]earchTestUniqueString', false, true), [
        new TextUtils.ContentProvider.SearchMatch(0, 'function searchTestUniqueString()', 9, 22),
        new TextUtils.ContentProvider.SearchMatch(
            3, '    // searchTestUniqueString two occurrences on the same line searchTestUniqueString', 7, 22),
        new TextUtils.ContentProvider.SearchMatch(
            3, '    // searchTestUniqueString two occurrences on the same line searchTestUniqueString', 63, 22),
        new TextUtils.ContentProvider.SearchMatch(4, '    // searchTestUniqueString on the next line.', 7, 22),
        new TextUtils.ContentProvider.SearchMatch(10, '    searchTestUniqueString();', 4, 22),
        new TextUtils.ContentProvider.SearchMatch(11, '    // SEARCHTestUniqueString();', 7, 22),
      ]);
    });

    it('matches regular expressions case-sensitively', async () => {
      const provider = createScriptProvider();

      assert.deepEqual(await provider.searchInContent('[a-z]earchTestUniqueString', true, true),
                       expectedCaseSensitiveMatches);
    });
  });
});
