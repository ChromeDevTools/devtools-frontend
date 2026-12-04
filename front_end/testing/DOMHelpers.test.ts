// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import {assertScreenshot, extractImageUrls, renderElementIntoDOM, waitForImages} from './DOMHelpers.js';
import {checkForPendingActivity} from './TrackAsyncOperations.js';

describe('DOMHelpers', () => {
  describe('extractImageUrls', () => {
    it('extracts and deduplicates URLs across Light DOM, open Shadow DOM, and pseudo-elements', () => {
      const root = document.createElement('div');
      const style = document.createElement('style');
      style.textContent = `
        .pseudo-mask::before {
          content: "";
          mask-image: url("/Images/clear.svg?test=pseudo-before");
        }
        .pseudo-content::after {
          content: url("/Images/bin.svg?test=pseudo-after");
          background-image: linear-gradient(#000, #fff), url("/Images/clear.svg?test=pseudo-before");
        }
      `;
      root.appendChild(style);

      const lightChild = document.createElement('div');
      lightChild.className = 'pseudo-mask';
      lightChild.style.maskImage = 'url("/Images/clear.svg?test=light")';
      lightChild.style.backgroundImage = [
        'linear-gradient(to right, red, blue)',
        'url("/Images/plus.svg?test=bg1")',
        'radial-gradient(circle, white, black)',
        'url("/Images/cross.svg?test=bg2")',
      ].join(', ');
      root.appendChild(lightChild);

      const pseudoContentEl = document.createElement('div');
      pseudoContentEl.className = 'pseudo-content';
      root.appendChild(pseudoContentEl);

      const shadowHost = document.createElement('div');
      const shadowRoot = shadowHost.attachShadow({mode: 'open'});
      const shadowChild = document.createElement('span');
      shadowChild.style.maskImage = 'url("/Images/clear.svg?test=shadow")';
      shadowRoot.appendChild(shadowChild);
      root.appendChild(shadowHost);

      renderElementIntoDOM(root);

      const urls = extractImageUrls(root);
      assert.deepEqual(
          Array.from(urls).sort(),
          [
            `${window.location.origin}/Images/bin.svg?test=pseudo-after`,
            `${window.location.origin}/Images/clear.svg?test=light`,
            `${window.location.origin}/Images/clear.svg?test=pseudo-before`,
            `${window.location.origin}/Images/clear.svg?test=shadow`,
            `${window.location.origin}/Images/cross.svg?test=bg2`,
            `${window.location.origin}/Images/plus.svg?test=bg1`,
          ],
      );
    });

    it('skips none, gradients, empty strings, and #fragment SVG references', () => {
      const root = document.createElement('div');
      const style = document.createElement('style');
      style.textContent = `
        .none-el {
          mask-image: none;
          background-image: linear-gradient(red, blue);
        }
        .fragment-el {
          mask-image: url("#clip");
          background-image: url('');
        }
        .empty-pseudo::before {
          content: none;
          background-image: url("/Images/clear.svg?test=should-skip");
        }
      `;
      root.appendChild(style);

      const noneEl = document.createElement('div');
      noneEl.className = 'none-el';
      const fragmentEl = document.createElement('div');
      fragmentEl.className = 'fragment-el';
      const emptyPseudo = document.createElement('div');
      emptyPseudo.className = 'empty-pseudo';
      root.append(noneEl, fragmentEl, emptyPseudo);

      renderElementIntoDOM(root);

      const urls = extractImageUrls(root);
      assert.isEmpty(urls);
    });
  });

  describe('waitForImages', () => {
    it('resolves cleanly when img elements and CSS URLs return 404', async () => {
      const root = document.createElement('div');
      const cssEl = document.createElement('div');
      cssEl.style.maskImage = `url("${window.location.origin}/Images/does-not-exist-404.svg?t=${performance.now()}")`;
      const img = document.createElement('img');
      img.src = `${window.location.origin}/Images/does-not-exist-404-img.png?t=${performance.now()}`;
      const emptyImg = document.createElement('img');
      root.append(cssEl, img, emptyImg);
      renderElementIntoDOM(root);

      await waitForImages(root);
      await checkForPendingActivity('waitForImages 404 test');
    });
  });

  describe('assertScreenshot', () => {
    beforeEach(() => {
      // Chromium's default PerformanceResourceTiming buffer holds 250 entries;
      // clear it so earlier tests in a full shard cannot crowd out entries here.
      performance.clearResourceTimings();
    });

    it('waits for uncached CSS mask-image in Light DOM before calling window.assertScreenshot', async () => {
      const iconUrl = `${window.location.origin}/Images/clear.svg?repro-light=${performance.now()}-${Math.random()}`;
      const div = document.createElement('div');
      div.style.width = '24px';
      div.style.height = '24px';
      div.style.backgroundColor = 'black';
      div.style.maskImage = `url("${iconUrl}")`;
      renderElementIntoDOM(div);

      let resourceLoadedAtScreenshot = false;
      let entryCountAtScreenshot = 0;
      sinon.stub(window, 'assertScreenshot').callsFake(async () => {
        const entries = performance.getEntriesByName(iconUrl) as PerformanceResourceTiming[];
        entryCountAtScreenshot = entries.length;
        resourceLoadedAtScreenshot = entries.some(entry => entry.responseEnd > 0);
        return undefined;
      });

      await assertScreenshot('test/repro-light.png');

      assert.isTrue(resourceLoadedAtScreenshot,
                    `Expected ${iconUrl} to load before window.assertScreenshot (entries=${entryCountAtScreenshot})`);
    });

    it('waits for uncached CSS mask-image in open Shadow DOM before calling window.assertScreenshot', async () => {
      const iconUrl = `${window.location.origin}/Images/clear.svg?repro-shadow=${performance.now()}-${Math.random()}`;
      const host = document.createElement('div');
      const shadowRoot = host.attachShadow({mode: 'open'});
      const span = document.createElement('span');
      span.style.display = 'block';
      span.style.width = '24px';
      span.style.height = '24px';
      span.style.backgroundColor = 'black';
      span.style.maskImage = `url("${iconUrl}")`;
      shadowRoot.appendChild(span);
      renderElementIntoDOM(host);

      let resourceLoadedAtScreenshot = false;
      let entryCountAtScreenshot = 0;
      sinon.stub(window, 'assertScreenshot').callsFake(async () => {
        const entries = performance.getEntriesByName(iconUrl) as PerformanceResourceTiming[];
        entryCountAtScreenshot = entries.length;
        resourceLoadedAtScreenshot = entries.some(entry => entry.responseEnd > 0);
        return undefined;
      });

      await assertScreenshot('test/repro-shadow.png');

      assert.isTrue(resourceLoadedAtScreenshot,
                    `Expected ${iconUrl} to load before window.assertScreenshot (entries=${entryCountAtScreenshot})`);
    });

    it('waits for uncached CSS mask-image in [data-devtools-glass-pane] on document.body', async () => {
      const iconUrl =
          `${window.location.origin}/Images/clear.svg?repro-glass-pane=${performance.now()}-${Math.random()}`;
      const glassPane = document.createElement('div');
      glassPane.setAttribute('data-devtools-glass-pane', '');
      const shadowRoot = glassPane.attachShadow({mode: 'open'});
      const span = document.createElement('span');
      span.style.display = 'block';
      span.style.width = '24px';
      span.style.height = '24px';
      span.style.backgroundColor = 'black';
      span.style.maskImage = `url("${iconUrl}")`;
      shadowRoot.appendChild(span);
      renderElementIntoDOM(document.createElement('div'));
      // eslint-disable-next-line @devtools/no-document-body-mutation
      document.body.appendChild(glassPane);

      try {
        let resourceLoadedAtScreenshot = false;
        let entryCountAtScreenshot = 0;
        sinon.stub(window, 'assertScreenshot').callsFake(async () => {
          const entries = performance.getEntriesByName(iconUrl) as PerformanceResourceTiming[];
          entryCountAtScreenshot = entries.length;
          resourceLoadedAtScreenshot = entries.some(entry => entry.responseEnd > 0);
          return undefined;
        });

        await assertScreenshot('test/repro-glass-pane.png');

        assert.isTrue(resourceLoadedAtScreenshot,
                      `Expected ${iconUrl} to load before window.assertScreenshot (entries=${entryCountAtScreenshot})`);
      } finally {
        glassPane.remove();
      }
    });

    it('waits for uncached img elements before calling window.assertScreenshot', async () => {
      const imgUrl = `${window.location.origin}/Images/clear.svg?repro-img=${performance.now()}-${Math.random()}`;
      const img = document.createElement('img');
      img.src = imgUrl;
      renderElementIntoDOM(img);

      let completeAtScreenshot = false;
      sinon.stub(window, 'assertScreenshot').callsFake(async () => {
        completeAtScreenshot = img.complete && img.naturalWidth > 0;
        return undefined;
      });

      await assertScreenshot('test/repro-img.png');

      assert.isTrue(completeAtScreenshot);
    });

    it('resolves cleanly without hanging when a CSS mask-image URL fails to load (404)', async () => {
      const missingUrl = `${window.location.origin}/Images/missing-404-${performance.now()}-${Math.random()}.svg`;
      const div = document.createElement('div');
      div.style.maskImage = `url("${missingUrl}")`;
      renderElementIntoDOM(div);

      const assertScreenshotStub = sinon.stub(window, 'assertScreenshot').resolves(undefined);

      await assertScreenshot('test/repro-404.png');

      sinon.assert.calledOnce(assertScreenshotStub);
    });
  });
});
