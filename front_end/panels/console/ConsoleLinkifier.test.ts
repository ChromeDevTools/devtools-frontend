// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import type * as Protocol from '../../generated/protocol.js';
import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import {render} from '../../ui/lit/lit.js';

import * as Console from './console.js';

const {urlString} = Platform.DevToolsPath;

describe('ConsoleLinkifier', () => {
  setupLocaleHooks();

  describe('tokenizeMessageText', () => {
    it('tokenizes time, event, milestone, and autofill patterns', () => {
      assert.deepEqual(Console.ConsoleLinkifier.tokenizeMessageText('Layout took 42ms'), [
        {text: 'Layout ', type: undefined},
        {text: 'took 42ms', type: 'time'},
      ]);
      assert.deepEqual(Console.ConsoleLinkifier.tokenizeMessageText('Dispatched \'click\' event'), [
        {text: 'Dispatched ', type: undefined},
        {text: '\'click\' event', type: 'event'},
      ]);
      assert.deepEqual(Console.ConsoleLinkifier.tokenizeMessageText('Removed in M75'), [
        {text: 'Removed in', type: undefined},
        {text: ' M75', type: 'milestone'},
      ]);
      assert.deepEqual(Console.ConsoleLinkifier.tokenizeMessageText('field (suggested: "given-name")'), [
        {text: 'field ', type: undefined},
        {text: '(suggested: "given-name")', type: 'autofill'},
      ]);
    });

    it('short-circuits strings exceeding max tokenizable length', () => {
      const longText = 'http://example.com '.padEnd(
          Console.ConsoleLinkifier.getMaxTokenizableStringLength() + 1,
          'a',
      );
      assert.deepEqual(Console.ConsoleLinkifier.tokenizeMessageText(longText), [
        {text: longText, type: undefined},
      ]);
    });
  });

  describe('tokenizeAndLinkify', () => {
    it('linkifies links correctly', () => {
      const cases = [
        {text: 'www.chromium.org', expectedUrl: 'http://www.chromium.org'},
        {
          text: 'http://www.chromium.org/',
          expectedUrl: 'http://www.chromium.org/',
        },
        {
          text: 'follow http://www.chromium.org/',
          expectedUrl: 'http://www.chromium.org/',
        },
        {
          text: 'string http://www.chromium.org/',
          expectedUrl: 'http://www.chromium.org/',
        },
        {
          text: '123 \'http://www.chromium.org/\'',
          expectedUrl: 'http://www.chromium.org/',
        },
        {
          text: 'http://www.chromium.org/some?v=114:56:57',
          expectedUrl: 'http://www.chromium.org/some?v=114',
          lineNumber: 55,
          columnNumber: 56,
        },
        {
          text: 'http://www.example.com/düsseldorf?neighbourhood=Lörick',
          expectedUrl: 'http://www.example.com/düsseldorf?neighbourhood=Lörick',
        },
        {text: 'http://👓.ws', expectedUrl: 'http://👓.ws'},
        {
          text: 'http:/www.example.com/молодец',
          expectedUrl: 'http://www.example.com/молодец',
        },
        {
          text: 'http://ar.wikipedia.org/wiki/نجيب_محفوظ/',
          expectedUrl: 'http://ar.wikipedia.org/wiki/نجيب_محفوظ/',
        },
        {
          text: 'http://example.com/スター・ウォーズ/',
          expectedUrl: 'http://example.com/スター・ウォーズ/',
        },
        {text: 'data:text/plain;a', expectedUrl: 'data:text/plain;a'},
        {text: '\'www.chromium.org\'', expectedUrl: 'http://www.chromium.org'},
        {text: '(www.chromium.org)', expectedUrl: 'http://www.chromium.org'},
        {text: '"www.chromium.org"', expectedUrl: 'http://www.chromium.org'},
        {text: '{www.chromium.org}', expectedUrl: 'http://www.chromium.org'},
        {text: '[www.chromium.org]', expectedUrl: 'http://www.chromium.org'},
        {
          text: 'www.chromium.org\u00a0',
          expectedUrl: 'http://www.chromium.org',
        },
        {text: 'www.chromium.org~', expectedUrl: 'http://www.chromium.org~'},
        {text: 'www.chromium.org,', expectedUrl: 'http://www.chromium.org'},
        {text: 'www.chromium.org:', expectedUrl: 'http://www.chromium.org'},
        {text: 'www.chromium.org;', expectedUrl: 'http://www.chromium.org'},
        {text: 'www.chromium.org.', expectedUrl: 'http://www.chromium.org'},
        {text: 'www.chromium.org...', expectedUrl: 'http://www.chromium.org'},
        {text: 'www.chromium.org!', expectedUrl: 'http://www.chromium.org'},
        {text: 'www.chromium.org?', expectedUrl: 'http://www.chromium.org'},
        {
          text: 'at triggerError (http://localhost/show/:22:11)',
          expectedUrl: 'http://localhost/show/',
          lineNumber: 21,
          columnNumber: 10,
        },
      ];

      for (const {text, expectedUrl, lineNumber, columnNumber} of cases) {
        let firstExtractedUrl: string|undefined;
        let firstExtractedLineNumber: number|undefined;
        let firstExtractedColumnNumber: number|undefined;

        Console.ConsoleLinkifier.tokenizeAndLinkify(
            text,
            (text, url, line, column) => {
              if (firstExtractedUrl === undefined) {
                firstExtractedUrl = url;
                firstExtractedLineNumber = line;
                firstExtractedColumnNumber = column;
              }
              return text;
            },
        );

        assert.strictEqual(
            firstExtractedUrl,
            expectedUrl,
            `Failed for text: ${text}`,
        );
        assert.strictEqual(
            firstExtractedLineNumber,
            lineNumber,
            `Failed for line number in text: ${text}`,
        );
        assert.strictEqual(
            firstExtractedColumnNumber,
            columnNumber,
            `Failed for column number in text: ${text}`,
        );
      }
    });

    it('preserves leading quoted blob URLs', () => {
      const calls: Array<{text: string, url: Platform.DevToolsPath.UrlString}> = [];
      const nodes = Console.ConsoleLinkifier.tokenizeAndLinkify(
          '\'blob:https://example.com/1234-5678\'',
          (text, url) => {
            calls.push({text, url});
            return `<link:${text}>`;
          },
      );
      assert.deepEqual(calls, [{
                         text: 'blob:https://example.com/1234-5678',
                         url: urlString`blob:https://example.com/1234-5678`,
                       }]);
      assert.deepEqual(nodes, ['\'', '<link:blob:https://example.com/1234-5678>', '\'']);
    });

    it('does not bog down the regex with multiple slashes', () => {
      const linkifier = (text: string) => text;
      Console.ConsoleLinkifier.tokenizeAndLinkify('/'.repeat(1000), linkifier);
      Console.ConsoleLinkifier.tokenizeAndLinkify('/a/'.repeat(1000), linkifier);
    });
  });

  describe('linkifyText', () => {
    it('falls back to ExpandableTextPropertyValue for strings exceeding max tokenizable length', async () => {
      const longText = 'a'.repeat(Console.ConsoleLinkifier.getMaxTokenizableStringLength() + 1);
      const container = document.createElement('div');
      renderElementIntoDOM(container);
      render(Console.ConsoleLinkifier.linkifyText(longText), container);
      await UI.Widget.Widget.allUpdatesComplete;

      assert.exists(container.querySelector('.expandable-text-property-value'));
      assert.exists(container.querySelector('.expandable-inline-button'));
      assert.isNull(container.querySelector('.devtools-link'));
    });

    it('forwards initiatorId and onRef to rendered links', async () => {
      const openInNewTabStub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'openInNewTab');
      const onRef = sinon.spy();
      const initiatorId = 'FRAME_1' as Protocol.Page.FrameId;
      const container = document.createElement('div');
      render(
          Console.ConsoleLinkifier.linkifyText('See https://example.com/docs', {initiatorId, onRef}),
          container,
      );

      const link = container.querySelector<HTMLElement>('.devtools-link');
      assert.exists(link);
      assert.strictEqual(link.textContent, 'https://example.com/docs');
      sinon.assert.calledOnceWithExactly(onRef, link);

      const info = Components.Linkifier.Linkifier.linkInfo(link);
      assert.exists(info);
      const action =
          Components.Linkifier.Linkifier.linkActions(info).find(action => action.jslogContext === 'open-in-new-tab');
      assert.exists(action);
      await action.handler();
      sinon.assert.calledOnceWithExactly(openInNewTabStub, urlString`https://example.com/docs`, 'FRAME_1');
    });
  });
});
