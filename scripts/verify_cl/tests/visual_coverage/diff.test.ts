// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {parseUnifiedDiff, synthesizeNewFileDiff} from '../../checks/visual_coverage/diff.ts';

describe('visual-coverage', () => {
  describe('parseUnifiedDiff', () => {
    it('parses git -U0 hunks into removed/added blocks with base and head line numbers', () => {
      const [file] = parseUnifiedDiff([
        'diff --git a/front_end/ui/x/x.css b/front_end/ui/x/x.css',
        'index 1..2 100644',
        '--- a/front_end/ui/x/x.css',
        '+++ b/front_end/ui/x/x.css',
        '@@ -3,2 +3 @@ .a {',
        '-  color: red;',
        '-  margin: 0;',
        '+  color: blue;',
        '@@ -10,0 +10,1 @@',
        '+  padding: 0;',
        '',
      ].join('\n'));
      assert.strictEqual(file.path, 'front_end/ui/x/x.css');
      assert.isFalse(file.isNew);
      assert.lengthOf(file.blocks, 2);
      assert.deepEqual(file.blocks[0].removed, [{line: 3, text: '  color: red;'}, {line: 4, text: '  margin: 0;'}]);
      assert.deepEqual(file.blocks[0].added, [{line: 3, text: '  color: blue;'}]);
      assert.deepEqual(file.blocks[1].added, [{line: 10, text: '  padding: 0;'}]);
    });

    it('splits context-separated runs into separate blocks and handles difflib headers', () => {
      const files = parseUnifiedDiff([
        '--- a/front_end/panels/p/P.ts',
        '+++ b/front_end/panels/p/P.ts',
        '@@ -1,5 +1,5 @@',
        ' a',
        '-b',
        '+B',
        ' c',
        '-d',
        '+D',
        ' e',
        '--- /dev/null',
        '+++ b/front_end/panels/p/new.css',
        '@@ -0,0 +1,2 @@',
        '+.x {',
        '+}',
      ].join('\n'));
      assert.lengthOf(files, 2);
      assert.lengthOf(files[0].blocks, 2);
      assert.deepEqual(files[0].blocks[1].added, [{line: 4, text: 'D'}]);
      assert.isTrue(files[1].isNew);
      assert.deepEqual(files[1].blocks[0].added.map(entry => entry.line), [1, 2]);
    });

    it('does not treat removed lines that start with "--" as file headers', () => {
      const [file] = parseUnifiedDiff([
        '--- a/front_end/ui/x/x.css',
        '+++ b/front_end/ui/x/x.css',
        '@@ -1,1 +0,0 @@',
        '---custom: 1px;',
      ].join('\n'));
      assert.deepEqual(file.blocks[0].removed, [{line: 1, text: '--custom: 1px;'}]);
      assert.strictEqual(file.blocks[0].newAnchor, 1);
    });

    it('marks deleted files', () => {
      const [file] = parseUnifiedDiff([
        '--- a/front_end/ui/x/x.css',
        '+++ /dev/null',
        '@@ -1 +0,0 @@',
        '-.a {}',
      ].join('\n'));
      assert.isTrue(file.isDeleted);
      assert.strictEqual(file.path, 'front_end/ui/x/x.css');
    });

    it('does not count "\\ No newline at end of file" markers as diff lines', () => {
      const [file] = parseUnifiedDiff([
        '--- a/front_end/ui/x/x.css',
        '+++ b/front_end/ui/x/x.css',
        '@@ -1,2 +1,3 @@',
        ' .a {}',
        '-.b {}',
        '\\ No newline at end of file',
        '+.c {}',
        '+.d {}',
        '\\ No newline at end of file',
      ].join('\n'));
      assert.lengthOf(file.blocks, 1);
      assert.deepEqual(file.blocks[0].removed, [{line: 2, text: '.b {}'}]);
      assert.deepEqual(file.blocks[0].added, [{line: 2, text: '.c {}'}, {line: 3, text: '.d {}'}]);
    });

    it('strips trailing carriage returns from CRLF diffs', () => {
      const [file] = parseUnifiedDiff([
        '--- a/front_end/ui/x/x.css',
        '+++ b/front_end/ui/x/x.css',
        '@@ -1 +1 @@',
        '-.a {}',
        '+.b {}',
        '',
      ].join('\r\n'));
      assert.strictEqual(file.path, 'front_end/ui/x/x.css');
      assert.deepEqual(file.blocks[0].removed, [{line: 1, text: '.a {}'}]);
      assert.deepEqual(file.blocks[0].added, [{line: 1, text: '.b {}'}]);
    });
  });

  describe('synthesizeNewFileDiff', () => {
    it('adds every line of a new file in one block', () => {
      const diff = synthesizeNewFileDiff('front_end/ui/x/x.css', '.a {\n}\n');
      assert.isTrue(diff.isNew);
      assert.deepEqual(diff.blocks[0].added, [{line: 1, text: '.a {'}, {line: 2, text: '}'}]);
      assert.isEmpty(synthesizeNewFileDiff('front_end/ui/x/empty.css', '').blocks);
    });

    it('strips carriage returns and normalizes the path like parsed diffs', () => {
      const diff = synthesizeNewFileDiff('./front_end\\ui\\x\\x.css', '.a {\r\n}\r\n');
      assert.strictEqual(diff.path, 'front_end/ui/x/x.css');
      assert.deepEqual(diff.blocks[0].added, [{line: 1, text: '.a {'}, {line: 2, text: '}'}]);
    });
  });
});
