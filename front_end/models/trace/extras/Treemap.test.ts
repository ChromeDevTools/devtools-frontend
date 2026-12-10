// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {TraceLoader} from '../../../testing/TraceLoader.js';
import * as Trace from '../trace.js';

describe('Treemap', () => {
  describe('makeScriptNode', () => {
    const src = 'main.js';

    it('uses node data when available', () => {
      const node = Trace.Extras.Treemap.makeScriptNode(src, '', {
        'a.js': {resourceBytes: 100},
        'b.js': {resourceBytes: 100, duplicatedNormalizedModuleName: 'blah'},
        'c.js': {resourceBytes: 100},
      });
      assert.deepEqual(node, {
        name: src,
        resourceBytes: 300,

        children: [
          {
            name: 'a.js',
            resourceBytes: 100,

          },
          {
            duplicatedNormalizedModuleName: 'blah',
            name: 'b.js',
            resourceBytes: 100,

          },
          {
            name: 'c.js',
            resourceBytes: 100,

          },
        ],
      });
    });

    it('creates directory node when multiple leaf nodes', () => {
      const node = Trace.Extras.Treemap.makeScriptNode(src, '', {
        'folder/a.js': {resourceBytes: 100},
        'folder/b.js': {resourceBytes: 100},
      });
      assert.deepEqual(node, {
        name: src,
        children: [
          {
            children: [
              {
                name: 'a.js',
                resourceBytes: 100,

              },
              {
                name: 'b.js',
                resourceBytes: 100,

              },
            ],
            name: '/folder',
            resourceBytes: 200,
          },
        ],
        resourceBytes: 200,
      });
    });

    it('flattens directory node when single leaf nodes', () => {
      const node = Trace.Extras.Treemap.makeScriptNode(src, '', {
        'root/folder1/a.js': {resourceBytes: 100},
        'root/folder2/b.js': {resourceBytes: 100},
      });
      assert.deepEqual(node, {
        name: src,
        children: [
          {
            children: [
              {
                children: undefined,
                name: 'folder1/a.js',
                resourceBytes: 100,

              },
              {
                children: undefined,
                name: 'folder2/b.js',
                resourceBytes: 100,

              },
            ],
            name: '/root',
            resourceBytes: 200,

          },
        ],
        resourceBytes: 200,

      });
    });

    it('ignores leading slashes', () => {
      const node = Trace.Extras.Treemap.makeScriptNode(src, '', {
        '/a.js': {resourceBytes: 100},
        '/b.js': {resourceBytes: 100},
      });
      assert.deepEqual(node, {
        name: src,
        resourceBytes: 200,

        children: [
          {
            name: 'a.js',
            resourceBytes: 100,

          },
          {
            name: 'b.js',
            resourceBytes: 100,

          },
        ],
      });
    });

    it('ignores repeated slashes', () => {
      const node = Trace.Extras.Treemap.makeScriptNode(src, '', {
        'root//a.js': {resourceBytes: 100},
        'root//b.js': {resourceBytes: 100},
      });
      assert.deepEqual(node, {
        name: src,
        children: [
          {
            name: '/root',
            children: [
              {
                name: 'a.js',
                resourceBytes: 100,

              },
              {
                name: 'b.js',
                resourceBytes: 100,

              },
            ],
            resourceBytes: 200,

          },
        ],
        resourceBytes: 200,

      });
    });

    it('source root replaces matching prefixes', () => {
      const sourcesData = {
        'some/prefix/main.js': {resourceBytes: 100},
        'not/some/prefix/a.js': {resourceBytes: 101},
      };
      let node = Trace.Extras.Treemap.makeScriptNode(src, 'some/prefix', sourcesData);
      assert.deepEqual(node, {
        name: src,
        children: [
          {
            name: 'some/prefix',
            resourceBytes: 201,

            children: [
              {
                name: 'main.js',
                resourceBytes: 100,

              },
              {
                name: 'not/a.js',
                resourceBytes: 101,

                children: undefined,
              },
            ],
          },
        ],
        resourceBytes: 201,

      });

      assert.strictEqual(node.name, src);
      assert.strictEqual(node.resourceBytes, 201);

      node = node.children![0];
      assert.strictEqual(node.name, 'some/prefix');
      assert.strictEqual(node.resourceBytes, 201);
      assert.strictEqual(node.children?.[0].name, 'main.js');
      assert.strictEqual(node.children?.[1].name, 'not/a.js');
    });

    it('nodes have unusedBytes data', () => {
      const sourcesData = {
        'lib/folder/a.js': {resourceBytes: 100, unusedBytes: 50},
        'lib/folder/b.js': {resourceBytes: 101},
        'lib/c.js': {resourceBytes: 100, unusedBytes: 25},
      };
      const node = Trace.Extras.Treemap.makeScriptNode(src, '', sourcesData);
      assert.deepEqual(node, {
        name: src,
        resourceBytes: 301,
        unusedBytes: 75,
        children: [
          {
            children: [
              {
                children: [
                  {
                    name: 'a.js',
                    resourceBytes: 100,
                    unusedBytes: 50,
                  },
                  {
                    name: 'b.js',
                    resourceBytes: 101,
                  },
                ],
                name: 'folder',
                resourceBytes: 201,
                unusedBytes: 50,
              },
              {
                name: 'c.js',
                resourceBytes: 100,
                unusedBytes: 25,
              },
            ],
            name: '/lib',
            resourceBytes: 301,
            unusedBytes: 75,
          },
        ],
      });
    });

    it('preserves 0 unusedBytes in makeScriptNode', () => {
      const node = Trace.Extras.Treemap.makeScriptNode(src, '', {
        'lib/a.js': {resourceBytes: 100, unusedBytes: 0},
        'lib/b.js': {resourceBytes: 50},
      });
      assert.strictEqual(node.unusedBytes, 0);
      assert.strictEqual(node.children?.[0].unusedBytes, 0);
      assert.strictEqual(node.children?.[0].children?.[0].unusedBytes, 0);
      assert.isUndefined(node.children?.[0].children?.[1].unusedBytes);
    });

    it('nodes have duplicates data', () => {
      const sourcesData = {
        'lib/folder/a.js': {resourceBytes: 100},
        'lib/node_modules/dep/a.js': {resourceBytes: 101, duplicatedNormalizedModuleName: 'dep/a.js'},
        'node_modules/dep/a.js': {resourceBytes: 100, duplicatedNormalizedModuleName: 'dep/a.js'},
        'lib/node_modules/dep/b.js': {resourceBytes: 101, duplicatedNormalizedModuleName: 'dep/b.js'},
        'node_modules/dep/b.js': {resourceBytes: 100, duplicatedNormalizedModuleName: 'dep/b.js'},
      };
      const node = Trace.Extras.Treemap.makeScriptNode(src, '', sourcesData);
      assert.deepEqual(node, {
        name: src,
        resourceBytes: 502,

        children: [
          {
            children: [
              {
                children: undefined,
                name: 'folder/a.js',
                resourceBytes: 100,

              },
              {
                children: [
                  {
                    duplicatedNormalizedModuleName: 'dep/a.js',
                    name: 'a.js',
                    resourceBytes: 101,

                  },
                  {
                    duplicatedNormalizedModuleName: 'dep/b.js',
                    name: 'b.js',
                    resourceBytes: 101,

                  },
                ],
                name: 'node_modules/dep',
                resourceBytes: 202,

              },
            ],
            name: 'lib',
            resourceBytes: 302,

          },
          {
            children: [
              {
                duplicatedNormalizedModuleName: 'dep/a.js',
                name: 'a.js',
                resourceBytes: 100,

              },
              {
                duplicatedNormalizedModuleName: 'dep/b.js',
                name: 'b.js',
                resourceBytes: 100,

              },
            ],
            name: 'node_modules/dep',
            resourceBytes: 200,

          },
        ],
      });
    });
  });

  describe('createTreemapData', () => {
    setupLocaleHooks();
    it('works (source maps)', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'dupe-js.json.gz');
      const data = Trace.Extras.Treemap.createTreemapData(parsedTrace.data.Scripts, new Map())
                       .map(d => [d.name, d.resourceBytes, d.encodedBytes, !!d.children?.length]);
      assert.deepEqual(data, [
        ['extensions::SafeBuiltins', 3204, 3204, false],
        ['v8/LoadTimes', 198, 198, false],
        ['https://dupe-modules-lh-2.surge.sh/bundle.js?v1', 921607, 250570, true],
        ['https://dupe-modules-lh-2.surge.sh/bundle.js?v2', 921607, 250570, true],
        ['https://dupe-modules-lh-2.surge.sh/bundle.js?v3', 921607, 250570, true],
        ['https://dupe-modules-lh-2.surge.sh/bundle.js?v4', 921607, 250570, true],
        ['chrome-extension://cgaocdmhkmfnkdkbnckgmpopcbpaaejo/library/libraries.js', 67717, 67717, false],
        ['chrome-extension://cgaocdmhkmfnkdkbnckgmpopcbpaaejo/content_scripts/detect.js', 1426, 1426, false],
        ['chrome-extension://cgaocdmhkmfnkdkbnckgmpopcbpaaejo/content_scripts/run.js', 259, 259, false],
        ['chrome-extension://pmhkaepabdniocnppdkfgifgonahhpdi/polyfills/webcomponents-ce.js', 19548, 19548, false],
        ['chrome-extension://pmhkaepabdniocnppdkfgifgonahhpdi/incognito_content_script.js', 991691, 991691, false],
      ]);
    });

    it('works (no source maps; inline scripts)', async function() {
      if (this.timeout() > 0) {
        this.timeout(45_000);
      }
      const parsedTrace = await TraceLoader.traceEngine(this, 'yahoo-news.json.gz');
      const data = Trace.Extras.Treemap.createTreemapData(parsedTrace.data.Scripts, new Map())
                       .filter(d => d.children?.[0].name.includes('inline'))
                       .map(d => [d.name.substring(0, 70), d.resourceBytes, d.encodedBytes, !!d.children?.length]);
      assert.deepEqual(data, [
        ['https://news.yahoo.com/', 264860, 52316, true],
        ['https://cdn.taboola.com/libtrc/static/topics/taboola-browsing-topics.h', 492, 483, true],
        ['https://cdn.taboola.com/scripts/prebid_iframe_sync.html?gdpr=0&gdpr_co', 25665, 25665, true],
        ['https://securepubads.g.doubleclick.net/static/topics/topics_frame.html', 411400, 114919, true],
        ['https://opus.analytics.yahoo.com/tag/opus-frame.html?referrer=https%3A', 5537, 2862, true],
        ['https://onetag-sys.com/usync/?gdpr=0&gdpr_consent=&pubId=69f48c2160c81', 2356, 942, true],
        ['https://sync.go.sonobi.com/uc.html?gdpr=0&gdpr_consent=&us_privacy=1YN', 3511, 4100, true],
        ['https://c841865208bc99b5e2ae14cac96331fd.safeframe.googlesyndication.c', 31008, 31008, true],
        ['https://tpc.googlesyndication.com/sodar/sodar2/232/runner.html', 77881, 77881, true],
        ['https://c841865208bc99b5e2ae14cac96331fd.safeframe.googlesyndication.c', 20056, 20056, true],
        ['https://c841865208bc99b5e2ae14cac96331fd.safeframe.googlesyndication.c', 41584, 41584, true],
        ['https://us-u.openx.net/w/1.0/pd?cc=1&plm=6&ph=208e6dab-f554-4b1c-b023-', 113, 113, true],
        ['https://tpc.googlesyndication.com/sodar/62bHydCX.html', 38984, 38984, true],
        ['https://u.openx.net/w/1.0/cm?cc=1&id=4241c706-9fd2-4ae4-b2d7-c9f8d34e7', 113, 113, true],
        ['https://c841865208bc99b5e2ae14cac96331fd.safeframe.googlesyndication.c', 696, 696, true],
        ['https://s0.2mdn.net/sadbundle/16824365171377590673/index.html?ev=01_25', 8181, 2683, true],
        ['https://onetag-sys.com/usync/?pubId=765b4e6bb9c8438', 2356, 942, true],
      ]);
    });

    it('deduplicates non-inline scripts that share the same network request', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'dupe-js.json.gz');
      const bundleScript =
          parsedTrace.data.Scripts.scripts.find(s => s.url === 'https://dupe-modules-lh-2.surge.sh/bundle.js?v1');
      assert.isOk(bundleScript?.request);

      const scripts = {
        scripts: [
          bundleScript,
          {...bundleScript, scriptId: '999' as typeof bundleScript.scriptId},
        ],
      };
      const data = Trace.Extras.Treemap.createTreemapData(scripts, new Map());
      assert.lengthOf(data, 1);
      assert.strictEqual(data[0].name, 'https://dupe-modules-lh-2.surge.sh/bundle.js?v1');
    });

    it('propagates optional unusedDataByScript', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'dupe-js.json.gz');
      const bundleScript =
          parsedTrace.data.Scripts.scripts.find(s => s.url === 'https://dupe-modules-lh-2.surge.sh/bundle.js?v1');
      const noMapScript = parsedTrace.data.Scripts.scripts.find(s => s.url === 'extensions::SafeBuiltins');
      assert.isOk(bundleScript);
      assert.isOk(noMapScript);

      const sizes = Trace.Handlers.ModelHandlers.Scripts.getScriptGeneratedSizes(bundleScript);
      assert.isOk(sizes && !('errorMessage' in sizes));
      const firstSource = Object.keys(sizes.files)[0];

      const unusedDataByScript = new Map([
        [
          bundleScript,
          {
            sourcesUnusedBytes: {
              [firstSource]: 123,
              '(unmapped)': 45,
            },
          },
        ],
        [
          noMapScript,
          {
            unusedBytes: 200,
            totalBytes: 4000,
          },
        ],
      ]);

      const data = Trace.Extras.Treemap.createTreemapData({scripts: [bundleScript, noMapScript]}, new Map(),
                                                          {unusedDataByScript});
      assert.strictEqual(data[0].unusedBytes, 168);
      assert.strictEqual(data[1].unusedBytes, 200);
      assert.strictEqual(data[1].resourceBytes, 4000);
    });

    it('preserves 0 unusedBytes for inline scripts', () => {
      const inlineScript = {
        isolate: '1',
        scriptId: '1' as Trace.Handlers.ModelHandlers.Scripts.Script['scriptId'],
        frame: 'MAIN_FRAME',
        ts: 0 as Trace.Types.Timing.Micro,
        url: 'https://example.com/',
        content: 'console.log(1);',
        inline: true,
      };
      const unusedDataByScript = new Map([
        [inlineScript, {unusedBytes: 0}],
      ]);
      const data = Trace.Extras.Treemap.createTreemapData({scripts: [inlineScript]}, new Map(), {unusedDataByScript});
      assert.lengthOf(data, 1);
      assert.strictEqual(data[0].unusedBytes, 0);
      assert.strictEqual(data[0].children?.[0].unusedBytes, 0);
    });
  });
});
