// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type * as puppeteer from 'puppeteer-core';

import type {Chrome} from '../../../extension-api/ExtensionAPI.js';
import {GEN_DIR} from '../../conductor/paths.js';
import {describe, it} from '../conductor/mocha-interface.js';
import {loadExtension} from '../helpers/extension-helpers.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

interface HarEntry extends Chrome.DevTools.Request {
  request: {url: string};
}

interface HarLog {
  entries: HarEntry[];
}

declare global {
  interface Window {
    finishedRequestUrls?: string[];
  }
}

describe('The Extension API network', () => {
  async function recordFinishedRequests(extension: puppeteer.Frame): Promise<void> {
    await extension.evaluate(() => new Promise<void>(resolve => {
                               window.finishedRequestUrls = [];
                               window.chrome.devtools.network.onRequestFinished.addListener(request => {
                                 const harRequest = request as unknown as HarEntry;
                                 window.finishedRequestUrls?.push(harRequest.request.url);
                               });
                               // Flush the FIFO MessagePort Subscribe command before triggering page network activity.
                               window.chrome.devtools.network.getHAR(() => resolve());
                             }));
  }

  async function getRequestContent(extension: puppeteer.Frame, urlSuffix: string): Promise<[string, string]|null> {
    return await extension.evaluate((suffix: string) => {
      return new Promise<[string, string]|null>(resolve => {
        window.chrome.devtools.network.getHAR(harLog => {
          const entry = (harLog as HarLog).entries.find(item => item.request.url.endsWith(suffix));
          if (!entry) {
            resolve(null);
            return;
          }
          entry.getContent((content, encoding) => resolve([content, encoding]));
        });
      });
    }, urlSuffix);
  }

  async function loadPageResources(inspectedPage: InspectedPage): Promise<void> {
    await inspectedPage.evaluate(async () => {
      const style = document.createElement('style');
      style.textContent = `
        @font-face {
          font-family: 'test';
          src: url('missing-font.ttf');
        }
        p { font-family: 'test'; }
      `;
      document.head.appendChild(style);

      const paragraph = document.createElement('p');
      paragraph.textContent = 'some text.';
      // eslint-disable-next-line @devtools/no-document-body-mutation
      document.body.appendChild(paragraph);

      const loadImage = (src: string) => new Promise<void>(resolve => {
        const img = document.createElement('img');
        img.onload = () => resolve();
        img.onerror = () => resolve();
        img.src = src;
        // eslint-disable-next-line @devtools/no-document-body-mutation
        document.body.appendChild(img);
      });

      const loadStylesheet = (href: string) => new Promise<void>(resolve => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.onload = () => resolve();
        link.onerror = () => resolve();
        link.href = href;
        document.head.appendChild(link);
      });

      await Promise.all([
        loadImage('memory-cached-resource/abe.png'),
        loadImage('missing-image.png'),
        loadStylesheet('style.css'),
        document.fonts.ready,
      ]);
      await fetch('hello.html').then(r => r.text());
    });
  }

  it('returns HAR entries and request content for document, stylesheet, font, image, missing image, and XHR requests',
     async ({devToolsPage, inspectedPage}) => {
       await inspectedPage.goToResource('empty.html');
       const extension = await loadExtension(devToolsPage, inspectedPage, 'TestExtension', undefined, undefined);
       await recordFinishedRequests(extension);

       await inspectedPage.goToResource('network/hello.html');
       await loadPageResources(inspectedPage);

       await devToolsPage.waitForFunction(() => {
         return extension.evaluate(() => {
           const urls = (window.finishedRequestUrls ?? []).filter(url => !url.endsWith('/favicon.ico'));
           return urls.length >= 6;
         });
       });

       const sortedUrls = await extension.evaluate(() => {
         return new Promise<string[]>(resolve => {
           window.chrome.devtools.network.getHAR(harLog => {
             const entries = (harLog as HarLog).entries.filter(entry => !entry.request.url.endsWith('/favicon.ico'));
             entries.sort((a, b) => a.request.url.toLowerCase().localeCompare(b.request.url.toLowerCase()));
             resolve(entries.map(entry => entry.request.url));
           });
         });
       });

       const baseUrl = `${inspectedPage.getResourcesPath()}/network`;
       assert.deepEqual(sortedUrls, [
         `${baseUrl}/hello.html`,
         `${baseUrl}/hello.html`,
         `${baseUrl}/memory-cached-resource/abe.png`,
         `${baseUrl}/missing-font.ttf`,
         `${baseUrl}/missing-image.png`,
         `${baseUrl}/style.css`,
       ]);

       const expectedCss = fs.readFileSync(path.join(GEN_DIR, 'test/e2e/resources/network/style.css'), 'utf8');
       const expectedPng =
           fs.readFileSync(path.join(GEN_DIR, 'test/e2e/resources/network/memory-cached-resource/abe.png'), 'base64');

       assert.deepEqual(await getRequestContent(extension, '/style.css'), [expectedCss, '']);
       assert.deepEqual(await getRequestContent(extension, '/abe.png'), [expectedPng, 'base64']);
     });

  it('notifies onRequestFinished when an XHR completes', async ({devToolsPage, inspectedPage}) => {
    await inspectedPage.goToResource('empty.html');
    const extension = await loadExtension(devToolsPage, inspectedPage, 'TestExtension', undefined, undefined);
    await inspectedPage.goToResource('network/hello.html');

    await recordFinishedRequests(extension);

    await inspectedPage.evaluate(() => fetch('hello.html?xhr=1').then(r => r.text()));

    const finishedUrls = await devToolsPage.waitForFunction(() => {
      return extension.evaluate(() => {
        const urls = (window.finishedRequestUrls ?? []).filter(url => url.endsWith('/hello.html?xhr=1'));
        return urls.length > 0 ? urls : undefined;
      });
    });

    assert.deepEqual(finishedUrls, [`${inspectedPage.getResourcesPath()}/network/hello.html?xhr=1`]);
  });
});
