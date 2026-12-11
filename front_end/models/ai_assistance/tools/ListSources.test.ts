// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../core/common/common.js';
import * as Platform from '../../../core/platform/platform.js';
import * as SDK from '../../../core/sdk/sdk.js';
import {
  assertIsError,
  assertIsResult,
} from '../../../testing/AiAssistanceHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../../testing/TestUniverse.js';
import {createContentProviderUISourceCodes} from '../../../testing/UISourceCodeHelpers.js';
import * as Workspace from '../../workspace/workspace.js';
import * as AiAssistance from '../ai_assistance.js';

const {urlString} = Platform.DevToolsPath;

describe('ListSourcesTool', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let tool: AiAssistance.ListSources.ListSourcesTool;
  let universe: TestUniverse;

  beforeEach(() => {
    tool = new AiAssistance.ListSources.ListSourcesTool();
    AiAssistance.ListSources.ListSourcesTool.reset();

    universe = new TestUniverse();
    const {workspace, ignoreListManager} = universe;

    sinon.stub(Workspace.Workspace.WorkspaceImpl, 'instance').returns(workspace);
    sinon.stub(Workspace.IgnoreListManager.IgnoreListManager, 'instance').returns(ignoreListManager);
  });

  afterEach(() => {
    AiAssistance.ListSources.ListSourcesTool.reset();
  });

  it('lists network files matching the origin lock and assigns unique IDs', async () => {
    createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/script1.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
        {
          url: urlString`https://another.com/script2.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'id;name',
      '1;/script1.js',
    ].join('\n'));
  });

  it('filters out ignore-listed files', async () => {
    const {uiSourceCodes} = createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/script1.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
        {
          url: urlString`https://example.com/ignored.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    sinon.stub(uiSourceCodes[1], 'isIgnoreListed').returns(true);

    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'id;name',
      '1;/script1.js',
    ].join('\n'));
  });

  it('filters out files with opaque origins', async () => {
    createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/script1.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
        {
          url: urlString`data:text/javascript,console.log(1)`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'id;name',
      '1;/script1.js',
    ].join('\n'));
  });

  it('prioritizes source-mapped files over non-source-mapped ones with identical URLs', async () => {
    createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/script.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      projectId: 'project1',
      universe,
    });
    createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/script.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.SourceMapScript,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      projectId: 'project2',
      universe,
    });

    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'id;name',
      '2;/script.js',
    ].join('\n'));

    const {files: sourceCodes} = AiAssistance.ListSources.ListSourcesTool.getUISourceCodes(
        {status: 'ESTABLISHED_ORIGIN', origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')},
        universe.workspace);
    assert.lengthOf(sourceCodes, 1);
    assert.isTrue(sourceCodes[0].contentType().isFromSourceMap());
  });

  it('returns error for opaque origins', async () => {
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState =>
          ({status: 'ESTABLISHED_ORIGIN', origin: SDK.SecurityOrigin.SecurityOrigin.create('about:blank')}),
    };

    const response = await tool.handler({}, context);
    assertIsError(response, 'No origin available or not allowed.');
  });

  it('returns error when origin lock is not established', async () => {
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({status: 'UNINITIALIZED'}),
    };

    const response = await tool.handler({}, context);
    assertIsError(response, 'No origin established for this conversation.');
  });

  it('returns error when cross-origin navigation occurred during run', async () => {
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({status: 'BLOCKED_BY_NAVIGATION'}),
    };

    const response = await tool.handler({}, context);
    assertIsError(response, 'Cross-origin access blocked due to navigation.');
  });

  it('returns a message when no matching files are found', async () => {
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };
    const response = await tool.handler({}, context);
    assertIsResult(response);
    assert.strictEqual(response.result, 'No source files found for the current origin.');
  });

  it('strips host from same-origin HTTP(S) files and handles root /(index)', async () => {
    createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/`,
          mimeType: 'text/html',
          resourceType: Common.ResourceType.resourceTypes.Document,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'id;name',
      '1;/(index)',
    ].join('\n'));
  });

  it('handles non-default port and mixed-case URL host correctly', async () => {
    createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://ExAmPlE.cOm:8080/script.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com:8080'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'id;name',
      '1;/script.js',
    ].join('\n'));
  });

  it('does not strip host for local file:// origin', async () => {
    createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`file:///var/www/html/script.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('file:///var/www/html/script.js'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'id;name',
      '1;/var/www/html/script.js',
    ].join('\n'));
  });

  it('escapes newlines and carriage returns in filenames', async () => {
    createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/bad%0D%0A2;injected.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'id;name',
      '1;/bad%0D%0A2;injected.js',
    ].join('\n'));
  });

  it('excludes non-SVG binary files without allocating IDs and appends an omitted-count footer', async () => {
    const {uiSourceCodes} = createContentProviderUISourceCodes({
      items: [
        {url: urlString`https://example.com/logo.png`, mimeType: 'image/png'},
        {url: urlString`https://example.com/icon.svg`, mimeType: 'image/svg+xml'},
        {url: urlString`https://example.com/module.wasm`, mimeType: 'application/wasm'},
        {url: urlString`https://example.com/app.js`, mimeType: 'application/javascript'},
      ],
      projectId: 'project1',
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });
    createContentProviderUISourceCodes({
      items: [
        {url: urlString`https://example.com/logo.png`, mimeType: 'image/png'},
        {url: urlString`https://example.com/app.js`, mimeType: 'application/octet-stream'},
      ],
      projectId: 'project2',
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const response = await tool.handler({}, {getOriginLock: () => ({status: 'ESTABLISHED_ORIGIN', origin})});
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'id;name',
      '1;/icon.svg',
      '2;/app.js',
      '(Omitted 2 binary image/font/media/wasm files; load the network skill and call listNetworkRequests to inspect binary asset URLs.)',
    ].join('\n'));
    assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.lastSourceId, 2);
    assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.get(uiSourceCodes[1]), 1);
    assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.get(uiSourceCodes[3]), 2);
  });

  it('appends the omitted-count footer to the empty-state message when only binary files match the origin', async () => {
    createContentProviderUISourceCodes({
      items: [
        {url: urlString`https://example.com/logo.png`, mimeType: 'image/png'},
        {url: urlString`https://example.com/font.woff2`, mimeType: 'font/woff2'},
        {url: urlString`https://another.com/other.png`, mimeType: 'image/png'},
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const response = await tool.handler({}, {getOriginLock: () => ({status: 'ESTABLISHED_ORIGIN', origin})});
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'No source files found for the current origin.',
      '(Omitted 2 binary image/font/media/wasm files; load the network skill and call listNetworkRequests to inspect binary asset URLs.)',
    ].join('\n'));
  });

  it('falls back to contentType().isTextType() when mimeType is empty', async () => {
    const {uiSourceCodes} = createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/banner`,
          mimeType: '',
          resourceType: Common.ResourceType.resourceTypes.Image,
        },
        {
          url: urlString`https://example.com/bundle`,
          mimeType: '',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const response = await tool.handler({}, {getOriginLock: () => ({status: 'ESTABLISHED_ORIGIN', origin})});
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'id;name',
      '1;/bundle',
      '(Omitted 1 binary image/font/media/wasm files; load the network skill and call listNetworkRequests to inspect binary asset URLs.)',
    ].join('\n'));
    assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.lastSourceId, 1);
    assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.get(uiSourceCodes[1]), 1);
  });

  it('excludes Fetch and XHR files without allocating IDs', async () => {
    const {uiSourceCodes} = createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/api/data.json`,
          mimeType: 'application/json',
          resourceType: Common.ResourceType.resourceTypes.Fetch,
        },
        {
          url: urlString`https://example.com/api/status.txt`,
          mimeType: 'text/plain',
          resourceType: Common.ResourceType.resourceTypes.XHR,
        },
        {
          url: urlString`https://example.com/app.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const response = await tool.handler({}, {getOriginLock: () => ({status: 'ESTABLISHED_ORIGIN', origin})});
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'id;name',
      '1;/app.js',
    ].join('\n'));
    assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.lastSourceId, 1);
    assert.isFalse(AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.has(uiSourceCodes[0]));
    assert.isFalse(AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.has(uiSourceCodes[1]));
    assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.get(uiSourceCodes[2]), 1);
  });

  it('does not count binary Fetch or XHR files in the omitted-binary footer', async () => {
    createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/api/blob`,
          mimeType: 'application/octet-stream',
          resourceType: Common.ResourceType.resourceTypes.Fetch,
        },
        {
          url: urlString`https://example.com/api/preview.png`,
          mimeType: 'image/png',
          resourceType: Common.ResourceType.resourceTypes.XHR,
        },
        {
          url: urlString`https://example.com/app.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const response = await tool.handler({}, {getOriginLock: () => ({status: 'ESTABLISHED_ORIGIN', origin})});
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'id;name',
      '1;/app.js',
    ].join('\n'));
  });

  function expectSingleWidget<K extends AiAssistance.AiAgent.AiWidget['name']>(
      widgets: AiAssistance.AiAgent.AiWidget[]|undefined,
      name: K,
      ): Extract<AiAssistance.AiAgent.AiWidget, {name: K}> {
    assert.exists(widgets);
    assert.lengthOf(widgets, 1);
    const widget = widgets.find((w): w is Extract<AiAssistance.AiAgent.AiWidget, {name: K}> => w.name === name);
    assert.exists(widget, `Expected a ${name} widget`);
    return widget;
  }

  it('emits SOURCE_FILE widget when a single source file is listed', async () => {
    const {uiSourceCodes} = createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/script1.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const response = await tool.handler({}, {getOriginLock: () => ({status: 'ESTABLISHED_ORIGIN', origin})});
    assertIsResult(response);
    const widget = expectSingleWidget(response.widgets, 'SOURCE_FILE');
    assert.strictEqual(widget.data.uiSourceCode, uiSourceCodes[0]);
  });

  it('emits SOURCE_FILES_LIST widget in listing order when multiple source files are listed', async () => {
    const {uiSourceCodes} = createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/first.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
        {
          url: urlString`https://example.com/second.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
        {
          url: urlString`https://another.com/other.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const response = await tool.handler({}, {getOriginLock: () => ({status: 'ESTABLISHED_ORIGIN', origin})});
    assertIsResult(response);
    const widget = expectSingleWidget(response.widgets, 'SOURCE_FILES_LIST');
    assert.sameOrderedMembers(widget.data.uiSourceCodes, [uiSourceCodes[0], uiSourceCodes[1]]);
  });

  it('omits widgets when no source files match the origin', async () => {
    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const response = await tool.handler({}, {getOriginLock: () => ({status: 'ESTABLISHED_ORIGIN', origin})});
    assertIsResult(response);
    assert.isUndefined(response.widgets);
  });

  it('omits widgets when only binary files match the origin', async () => {
    createContentProviderUISourceCodes({
      items: [
        {url: urlString`https://example.com/logo.png`, mimeType: 'image/png'},
        {url: urlString`https://example.com/font.woff2`, mimeType: 'font/woff2'},
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const response = await tool.handler({}, {getOriginLock: () => ({status: 'ESTABLISHED_ORIGIN', origin})});
    assertIsResult(response);
    assert.isUndefined(response.widgets);
  });

  it('places vendor paths after first-party sources while preserving relative order', async () => {
    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const {project, uiSourceCodes} = createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`node_modules/pkg/a.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.SourceMapScript,
        },
        {
          url: urlString`https://example.com/app.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
        {
          url: urlString`webpack:///~/core-js/b.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.SourceMapScript,
        },
        {
          url: urlString`https://example.com/.vite/deps/c.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
        {
          url: urlString`https://example.com/utils.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });
    sinon.stub(project, 'securityOrigin').returns(origin);

    const response = await tool.handler({}, {getOriginLock: () => ({status: 'ESTABLISHED_ORIGIN', origin})});
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'id;name',
      '2;/app.js',
      '5;/utils.js',
      '1;/node_modules/pkg/a.js',
      '3;webpack:///~/core-js/b.js',
      '4;/.vite/deps/c.js',
    ].join('\n'));
    const widget = expectSingleWidget(response.widgets, 'SOURCE_FILES_LIST');
    assert.sameOrderedMembers(widget.data.uiSourceCodes, [
      uiSourceCodes[1],
      uiSourceCodes[4],
      uiSourceCodes[0],
      uiSourceCodes[2],
      uiSourceCodes[3],
    ]);
  });

  it('does not classify a first-party URL as vendor when node_modules appears only in the query string', async () => {
    universe.ignoreListManager.enableIgnoreListing = false;
    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const {uiSourceCodes} = createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/app.js?from=/node_modules/pkg/a.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
        {
          url: urlString`https://example.com/.vite/deps/c.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
        {
          url: urlString`https://example.com/utils.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });

    const response = await tool.handler({}, {getOriginLock: () => ({status: 'ESTABLISHED_ORIGIN', origin})});
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'id;name',
      '1;/app.js?from=/node_modules/pkg/a.js',
      '3;/utils.js',
      '2;/.vite/deps/c.js',
    ].join('\n'));
    const widget = expectSingleWidget(response.widgets, 'SOURCE_FILES_LIST');
    assert.sameOrderedMembers(widget.data.uiSourceCodes, [
      uiSourceCodes[0],
      uiSourceCodes[2],
      uiSourceCodes[1],
    ]);
  });

  it('places sources marked as known third-party after first-party sources', async () => {
    universe.ignoreListManager.unIgnoreListThirdParty();
    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const {uiSourceCodes} = createContentProviderUISourceCodes({
      items: [
        {
          url: urlString`https://example.com/lib.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
        {
          url: urlString`https://example.com/app.js`,
          mimeType: 'application/javascript',
          resourceType: Common.ResourceType.resourceTypes.Script,
        },
      ],
      projectType: Workspace.Workspace.projectTypes.Network,
      universe,
    });
    uiSourceCodes[0].markKnownThirdParty();

    const response = await tool.handler({}, {getOriginLock: () => ({status: 'ESTABLISHED_ORIGIN', origin})});
    assertIsResult(response);
    assert.strictEqual(response.result, [
      'id;name',
      '2;/app.js',
      '1;/lib.js',
    ].join('\n'));
    const widget = expectSingleWidget(response.widgets, 'SOURCE_FILES_LIST');
    assert.sameOrderedMembers(widget.data.uiSourceCodes, [
      uiSourceCodes[1],
      uiSourceCodes[0],
    ]);
  });

  describe('getUISourceCodes and getSourceById', () => {
    it('filters sources by established origin in getUISourceCodes', () => {
      createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`https://example.com/script1.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          },
          {
            url: urlString`https://another.com/script2.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        universe,
      });

      const originLock: AiAssistance.Tool.OriginLockState = {
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      };
      const {files: filtered} =
          AiAssistance.ListSources.ListSourcesTool.getUISourceCodes(originLock, universe.workspace);
      assert.lengthOf(filtered, 1);
      assert.strictEqual(filtered[0].url(), 'https://example.com/script1.js');
    });

    it('returns empty array from getUISourceCodes when origin is opaque or not established', () => {
      createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`https://example.com/script1.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        universe,
      });

      const opaqueLock: AiAssistance.Tool.OriginLockState = {
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('about:blank'),
      };
      assert.lengthOf(AiAssistance.ListSources.ListSourcesTool.getUISourceCodes(opaqueLock, universe.workspace).files,
                      0);

      const uninitializedLock: AiAssistance.Tool.OriginLockState = {status: 'UNINITIALIZED'};
      assert.lengthOf(
          AiAssistance.ListSources.ListSourcesTool.getUISourceCodes(uninitializedLock, universe.workspace).files, 0);

      const blockedLock: AiAssistance.Tool.OriginLockState = {status: 'BLOCKED_BY_NAVIGATION'};
      assert.lengthOf(AiAssistance.ListSources.ListSourcesTool.getUISourceCodes(blockedLock, universe.workspace).files,
                      0);
    });

    it('retrieves source by ID when matching established origin in getSourceById', () => {
      const {uiSourceCodes} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`https://example.com/script1.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        universe,
      });

      const originLock: AiAssistance.Tool.OriginLockState = {
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      };
      AiAssistance.ListSources.ListSourcesTool.getUISourceCodes(originLock, universe.workspace);
      const id = AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.get(uiSourceCodes[0])!;
      assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.idToUiSourceCode.get(id), uiSourceCodes[0]);

      const found = AiAssistance.ListSources.ListSourcesTool.getSourceById(id, originLock);
      assert.strictEqual(found, uiSourceCodes[0]);

      AiAssistance.ListSources.ListSourcesTool.reset();
      assert.isUndefined(AiAssistance.ListSources.ListSourcesTool.idToUiSourceCode.get(id));
    });

    it('returns undefined from getSourceById when origin does not match or is not established', () => {
      const {uiSourceCodes} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`https://example.com/script1.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        universe,
      });

      const originLock: AiAssistance.Tool.OriginLockState = {
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      };
      AiAssistance.ListSources.ListSourcesTool.getUISourceCodes(originLock, universe.workspace);
      const id = AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.get(uiSourceCodes[0])!;

      const crossOriginLock: AiAssistance.Tool.OriginLockState = {
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://attacker.com'),
      };
      assert.isUndefined(AiAssistance.ListSources.ListSourcesTool.getSourceById(id, crossOriginLock));

      const opaqueLock: AiAssistance.Tool.OriginLockState = {
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('about:blank'),
      };
      assert.isUndefined(AiAssistance.ListSources.ListSourcesTool.getSourceById(id, opaqueLock));

      const uninitializedLock: AiAssistance.Tool.OriginLockState = {status: 'UNINITIALIZED'};
      assert.isUndefined(AiAssistance.ListSources.ListSourcesTool.getSourceById(id, uninitializedLock));

      const blockedLock: AiAssistance.Tool.OriginLockState = {status: 'BLOCKED_BY_NAVIGATION'};
      assert.isUndefined(AiAssistance.ListSources.ListSourcesTool.getSourceById(id, blockedLock));
    });

    it('returns undefined from getSourceById when id is not a positive integer', () => {
      const originLock: AiAssistance.Tool.OriginLockState = {
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      };
      assert.isUndefined(AiAssistance.ListSources.ListSourcesTool.getSourceById(0, originLock));
      assert.isUndefined(AiAssistance.ListSources.ListSourcesTool.getSourceById(-1, originLock));
      assert.isUndefined(AiAssistance.ListSources.ListSourcesTool.getSourceById(1.5, originLock));
      assert.isUndefined(AiAssistance.ListSources.ListSourcesTool.getSourceById(NaN, originLock));
    });

    it('does not assign numeric IDs to cross-origin files', () => {
      const {uiSourceCodes} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`https://example.com/script1.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          },
          {
            url: urlString`https://cross-origin.com/script2.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        universe,
      });

      const originLock: AiAssistance.Tool.OriginLockState = {
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      };
      AiAssistance.ListSources.ListSourcesTool.getUISourceCodes(originLock, universe.workspace);

      assert.isTrue(AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.has(uiSourceCodes[0]));
      assert.isFalse(AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.has(uiSourceCodes[1]));
    });

    it('skips projects whose security origin does not match the lock', () => {
      const {project, uiSourceCodes} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`https://example.com/script1.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          },
        ],
        projectId: 'cross-origin-project',
        projectType: Workspace.Workspace.projectTypes.Network,
        universe,
      });

      sinon.stub(project, 'securityOrigin').returns(SDK.SecurityOrigin.SecurityOrigin.create('https://other.com'));

      const originLock: AiAssistance.Tool.OriginLockState = {
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      };
      const {files: filtered} =
          AiAssistance.ListSources.ListSourcesTool.getUISourceCodes(originLock, universe.workspace);

      assert.notInclude(filtered, uiSourceCodes[0]);
      assert.isFalse(AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.has(uiSourceCodes[0]));
    });

    it('excludes cross-origin fetchable source-mapped files inside a same-origin project while keeping non-fetchable ones',
       async () => {
         const attackerOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://attacker.com');
         const {project, uiSourceCodes} = createContentProviderUISourceCodes({
           items: [
             {
               url: urlString`https://victim.example/api/account`,
               mimeType: 'application/javascript',
               resourceType: Common.ResourceType.resourceTypes.SourceMapScript,
             },
             {
               url: urlString`webpack:///./src/index.ts`,
               mimeType: 'text/typescript',
               resourceType: Common.ResourceType.resourceTypes.SourceMapScript,
             },
             {
               url: urlString`https://attacker.com/src/helper.ts`,
               mimeType: 'text/typescript',
               resourceType: Common.ResourceType.resourceTypes.SourceMapScript,
             },
           ],
           projectId: 'jsSourceMaps::target:https://attacker.com',
           projectType: Workspace.Workspace.projectTypes.Network,
           universe,
         });
         sinon.stub(project, 'securityOrigin').returns(attackerOrigin);

         const originLock: AiAssistance.Tool.OriginLockState = {
           status: 'ESTABLISHED_ORIGIN',
           origin: attackerOrigin,
         };
         const response = await tool.handler({}, {getOriginLock: () => originLock});
         assertIsResult(response);
         assert.strictEqual(response.result, [
           'id;name',
           '1;webpack:///./src/index.ts',
           '2;/src/helper.ts',
         ].join('\n'));
         assert.isFalse(AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.has(uiSourceCodes[0]));
         assert.isTrue(AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.has(uiSourceCodes[1]));
         assert.isTrue(AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.has(uiSourceCodes[2]));
       });
  });

  describe('registerSource', () => {
    it('assigns a positive ID to a readable non-opaque source and reuses it', () => {
      const {uiSourceCodes} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`https://example.com/script.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        universe,
      });

      const firstId = AiAssistance.ListSources.ListSourcesTool.registerSource(uiSourceCodes[0]);
      const secondId = AiAssistance.ListSources.ListSourcesTool.registerSource(uiSourceCodes[0]);
      assert.strictEqual(firstId, 1);
      assert.strictEqual(secondId, 1);

      const originLock: AiAssistance.Tool.OriginLockState = {
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      };
      assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.getSourceById(1, originLock), uiSourceCodes[0]);
    });

    it('returns null without assigning an ID for binary sources', () => {
      const {uiSourceCodes} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`https://example.com/logo.png`,
            mimeType: 'image/png',
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        universe,
      });

      assert.isNull(AiAssistance.ListSources.ListSourcesTool.registerSource(uiSourceCodes[0]));
      assert.isFalse(AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.has(uiSourceCodes[0]));
      assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.idToUiSourceCode.size, 0);
    });

    it('returns null without assigning an ID for opaque-origin sources', () => {
      const attackerOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://attacker.com');
      const {project, uiSourceCodes} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`https://victim.example/api/account`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.SourceMapScript,
          },
        ],
        projectId: 'jsSourceMaps::target:https://attacker.com',
        projectType: Workspace.Workspace.projectTypes.Network,
        universe,
      });
      sinon.stub(project, 'securityOrigin').returns(attackerOrigin);
      assert.isTrue(uiSourceCodes[0].securityOrigin().isOpaque());

      assert.isNull(AiAssistance.ListSources.ListSourcesTool.registerSource(uiSourceCodes[0]));
      assert.isFalse(AiAssistance.ListSources.ListSourcesTool.uiSourceCodeId.has(uiSourceCodes[0]));
      assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.idToUiSourceCode.size, 0);
    });

    it('shares the ID namespace with listSources without collision', async () => {
      const {uiSourceCodes} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`https://example.com/a.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          },
          {
            url: urlString`https://example.com/b.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        universe,
      });

      assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.registerSource(uiSourceCodes[0]), 1);

      const context = {
        getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
          status: 'ESTABLISHED_ORIGIN',
          origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
        }),
      };
      const response = await tool.handler({}, context);
      assertIsResult(response);
      assert.strictEqual(response.result, [
        'id;name',
        '1;/a.js',
        '2;/b.js',
      ].join('\n'));
      assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.registerSource(uiSourceCodes[1]), 2);
    });

    it('assigns an ID to an ignore-listed readable source', () => {
      const {uiSourceCodes} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`https://example.com/vendor.js`,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        universe,
      });
      sinon.stub(uiSourceCodes[0], 'isIgnoreListed').returns(true);

      assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.registerSource(uiSourceCodes[0]), 1);

      const originLock: AiAssistance.Tool.OriginLockState = {
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      };
      assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.getSourceById(1, originLock), uiSourceCodes[0]);
    });

    it('assigns an ID to a readable Fetch source', () => {
      const {uiSourceCodes} = createContentProviderUISourceCodes({
        items: [
          {
            url: urlString`https://example.com/api/data.json`,
            mimeType: 'application/json',
            resourceType: Common.ResourceType.resourceTypes.Fetch,
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        universe,
      });

      assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.registerSource(uiSourceCodes[0]), 1);

      const originLock: AiAssistance.Tool.OriginLockState = {
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      };
      assert.strictEqual(AiAssistance.ListSources.ListSourcesTool.getSourceById(1, originLock), uiSourceCodes[0]);
    });
  });

  describe('formatSourceName', () => {
    function createSource(url: Platform.DevToolsPath.UrlString): Workspace.UISourceCode.UISourceCode {
      const {uiSourceCodes} = createContentProviderUISourceCodes({
        items: [
          {
            url,
            mimeType: 'application/javascript',
            resourceType: Common.ResourceType.resourceTypes.Script,
          },
        ],
        projectType: Workspace.Workspace.projectTypes.Network,
        universe,
      });
      return uiSourceCodes[0];
    }

    it('leaves paths and queries at the length caps unchanged', () => {
      const path = `/${'a'.repeat(299)}`;
      const query = `?${'q'.repeat(99)}`;
      const file = createSource(urlString`https://example.com${path}${query}`);
      const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');

      const formatted = AiAssistance.ListSources.formatSourceName(file, origin);
      assert.strictEqual(formatted, `${path}${query}`);
      assert.lengthOf(formatted, 400);
      assert.notInclude(formatted, '…');
    });

    it('middle-truncates paths exceeding the path cap while preserving prefix and tail', () => {
      const prefix = '/_/boq/static/js/';
      const tail = '/m=Eaeprc';
      const path = `${prefix}${'x'.repeat(350 - prefix.length - tail.length)}${tail}`;
      const file = createSource(urlString`https://example.com${path}`);
      const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');

      const formatted = AiAssistance.ListSources.formatSourceName(file, origin);
      assert.lengthOf(formatted, 300);
      assert.isTrue(formatted.startsWith(prefix));
      assert.include(formatted, '…');
      assert.isTrue(formatted.endsWith(tail));
    });

    it('tail-truncates query suffixes exceeding the query cap', () => {
      const path = '/cdn-cgi/zaraz/s.js';
      const query = `?z=${'v'.repeat(147)}`;
      const file = createSource(urlString`https://example.com${path}${query}`);
      const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');

      const formatted = AiAssistance.ListSources.formatSourceName(file, origin);
      assert.strictEqual(formatted, `${path}${query.slice(0, 99)}…`);
    });

    it('truncates both path and query independently when both exceed their caps', () => {
      const prefix = '/_/boq/static/js/';
      const tail = '/m=foo';
      const path = `${prefix}${'x'.repeat(350 - prefix.length - tail.length)}${tail}`;
      const query = `?ver=${'1'.repeat(145)}`;
      const file = createSource(urlString`https://example.com${path}${query}`);
      const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');

      const formatted = AiAssistance.ListSources.formatSourceName(file, origin);
      const queryIndex = formatted.indexOf('?');
      assert.strictEqual(queryIndex, 300);
      assert.lengthOf(formatted, 400);
      const formattedPath = formatted.slice(0, queryIndex);
      const formattedQuery = formatted.slice(queryIndex);
      assert.isTrue(formattedPath.startsWith(prefix));
      assert.include(formattedPath, '…');
      assert.isTrue(formattedPath.endsWith(tail));
      assert.strictEqual(formattedQuery, `${query.slice(0, 99)}…`);
    });
  });
});
