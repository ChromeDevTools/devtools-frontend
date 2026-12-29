// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import {assertNoAxeViolations} from '../../testing/AxeHelpers.js';
import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {spyCall} from '../../testing/ExpectStubCall.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {mockResourceTree} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {createViewFunctionStub, type ViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Application from './application.js';

const {urlString} = Platform.DevToolsPath;

describe('AppManifestView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks({
    pageResourceLoaderOptions: {
      loadOverride: async url => {
        const res = await fetch(url);
        return {
          content: await res.bytes(),
          success: true,
          errorDescription: {message: '', statusCode: 0, netError: 0, netErrorName: '', urlValid: true},
        };
      },
      maxConcurrentLoads: 1,
    },
  });
  setupRuntimeHooks();
  const FIXTURES_96X96_URL = `${new URL('./fixtures/96x96.png', import.meta.url)}`;
  const FIXTURES_320X320_URL = `${new URL('./fixtures/320x320.png', import.meta.url)}`;
  const FIXTURES_640X320_URL = `${new URL('./fixtures/640x320.png', import.meta.url)}`;

  let target: SDK.Target.Target;
  let view: Application.AppManifestView.AppManifestView;
  let viewFunction: ViewFunctionStub<typeof Application.AppManifestView.AppManifestView>;

  beforeEach(() => {
    const connection = new MockCDPConnection([]);
    mockResourceTree(connection);
    const tabTarget = createTarget({type: SDK.Target.Type.TAB, connection});
    createTarget({parentTarget: tabTarget, subtype: 'prerender'});
    target = createTarget({parentTarget: tabTarget});
    viewFunction = createViewFunctionStub(Application.AppManifestView.AppManifestView);
  });

  afterEach(() => {
    if (view) {
      SDK.TargetManager.TargetManager.instance().unobserveTargets(view);
      view.detach();
    }
  });

  it('shows report view once manifest available', async () => {
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);

    const URL = urlString`http://example.com`;
    const fetchAppManifest = sinon.stub(resourceTreeModel, 'fetchAppManifest');
    fetchAppManifest.onCall(0).resolves({url: URL, data: null, errors: []});
    fetchAppManifest.onCall(1).resolves({url: URL, data: '{}', errors: []});
    fetchAppManifest.onCall(2).resolves({url: URL, data: '{"short_name": "example.com"}', errors: []});
    sinon.stub(resourceTreeModel, 'getInstallabilityErrors').resolves([]);
    sinon.stub(resourceTreeModel, 'getAppId').resolves({} as Protocol.Page.GetAppIdResponse);

    view = new Application.AppManifestView.AppManifestView(viewFunction);
    renderElementIntoDOM(view);

    await viewFunction.nextInput;
    assert.isTrue(viewFunction.input.isEmpty);

    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.DOMContentLoaded, 42);
    await viewFunction.nextInput;
    assert.isTrue(viewFunction.input.isEmpty);

    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.DOMContentLoaded, 42);
    await viewFunction.nextInput;
    assert.isNotOk(viewFunction.input.isEmpty);
  });

  it('shows pwa wco if available', async () => {
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);

    const URL = urlString`https://www.example.com`;
    const fetchAppManifest = sinon.stub(resourceTreeModel, 'fetchAppManifest');
    fetchAppManifest.resolves({url: URL, data: '{"display_override": ["window-controls-overlay"]}', errors: []});

    sinon.stub(resourceTreeModel, 'getInstallabilityErrors').resolves([]);
    sinon.stub(resourceTreeModel, 'getAppId').resolves({} as Protocol.Page.GetAppIdResponse);

    view = new Application.AppManifestView.AppManifestView(viewFunction);
    renderElementIntoDOM(view);

    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.DOMContentLoaded, 42);
    const {windowControlsData} = await viewFunction.nextInput;

    assert.isTrue(windowControlsData?.hasWco);
  });

  it('can parse ‘sizes’-field', async () => {
    view = new Application.AppManifestView.AppManifestView(viewFunction);
    const parsed =
        view.parseSizes('512x512', 'Icon' as Platform.UIString.LocalizedString, 'https://web.dev/image.html', []);
    const expected = [{
      width: 512,
      height: 512,
      formatted: '512×512px',
    } as Application.AppManifestView.ParsedSize];
    assert.deepEqual(parsed, expected);
  });

  it('can handle missing ‘sizes’-field', async () => {
    view = new Application.AppManifestView.AppManifestView(viewFunction);
    const parsed = view.parseSizes(
        undefined as unknown as string, 'Icon' as Platform.UIString.LocalizedString, 'https://web.dev/image.html', []);
    assert.deepEqual(parsed, []);
  });

  async function renderWithWarnings(manifest: string): Promise<string[]> {
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);

    const URL = urlString`${window.location.origin}`;
    const fetchAppManifest = sinon.stub(resourceTreeModel, 'fetchAppManifest');
    fetchAppManifest.resolves({url: URL, data: manifest, errors: []});

    sinon.stub(resourceTreeModel, 'getInstallabilityErrors').resolves([]);
    sinon.stub(resourceTreeModel, 'getAppId').resolves({} as Protocol.Page.GetAppIdResponse);

    view = new Application.AppManifestView.AppManifestView(viewFunction);
    renderElementIntoDOM(view);

    const {warnings, errors, imageErrors} = await viewFunction.nextInput;

    return [...warnings ?? [], ...errors?.map(error => error.message) ?? [], ...imageErrors ?? []];
  }

  it('displays warnings for too many shortcuts and not enough screenshots', async () => {
    const actual = await renderWithWarnings(`{
        "shortcuts" : [
          {
            "name": "Today's agenda",
            "url": "/today",
            "description": "List of events planned for today",
            "icons": [{ "src": "${FIXTURES_96X96_URL}", "sizes": "96x96" }]
          },
          {
            "name": "New event",
            "url": "/create/event",
            "icons": [{ "src": "${FIXTURES_96X96_URL}", "sizes": "96x96" }]
          },
          {
            "name": "New reminder",
            "url": "/create/reminder",
            "icons": [{ "src": "${FIXTURES_96X96_URL}", "sizes": "96x96" }]
          },
          {
            "name": "Delete event",
            "url": "/delete/reminder",
            "icons": [{ "src": "${FIXTURES_96X96_URL}", "sizes": "96x96" }]
          },
          {
            "name": "Delete reminder",
            "url": "/delete/reminder",
            "icons": [{ "src": "${FIXTURES_96X96_URL}", "sizes": "96x96" }]
          }
        ]
      }`);
    const expected = [
      'The maximum number of shortcuts is platform dependent. Some shortcuts may not be available.',
      'Richer PWA install UI won’t be available on desktop. Add at least one screenshot with the form_factor set to wide.',
      'Richer PWA install UI won’t be available on mobile. Add at least one screenshot for which form_factor isn’t set or set to a value other than wide.',
      'Most operating systems require square icons. Include at least one square icon in the array.',
    ];
    assert.deepEqual(actual, expected);
  });

  it('ignores invalid entries in icons, shortcuts, screenshots, and protocol_handlers arrays', async () => {
    const actual = await renderWithWarnings(`{
        "name": "Demo",
        "icons": [null, {"src": 123}, {"src": "${FIXTURES_96X96_URL}", "sizes": 456}],
        "shortcuts": [
          null,
          {},
          {
            "name": "Home",
            "url": "/home",
            "icons": [null, {}]
          }
        ],
        "screenshots": [null],
        "protocol_handlers": [null]
      }`);
    assert.strictEqual(viewFunction.input.identityData?.name, 'Demo');
    assert.lengthOf(viewFunction.input.shortcutsData?.shortcuts ?? [], 2);
    assert.deepEqual(viewFunction.input.protocolHandlersData?.protocolHandlers, []);
    assert.include(actual, 'Icon \'src\' isn’t set');
  });

  it('displays warnings for too many mobile screenshots', async () => {
    const actual = await renderWithWarnings(`{
        "screenshots": [
          {
            "src": "${FIXTURES_320X320_URL}",
            "type": "image/png",
            "sizes": "320x320"
          },
          {
            "src": "${FIXTURES_320X320_URL}",
            "type": "image/png",
            "sizes": "320x320"
          },
          {
            "src": "${FIXTURES_320X320_URL}",
            "type": "image/png",
            "sizes": "320x320"
          },
          {
            "src": "${FIXTURES_320X320_URL}",
            "type": "image/png",
            "sizes": "320x320"
          },
          {
            "src": "${FIXTURES_320X320_URL}",
            "type": "image/png",
            "sizes": "320x320"
          },
          {
            "src": "${FIXTURES_320X320_URL}",
            "type": "image/png",
            "sizes": "320x320"
          }
        ]
      }`);
    const expected = [
      'Richer PWA install UI won’t be available on desktop. Add at least one screenshot with the form_factor set to wide.',
      'No more than 5 screenshots will be displayed on mobile. The rest will be ignored.',
      'Most operating systems require square icons. Include at least one square icon in the array.',
    ];
    assert.deepEqual(actual, expected);
  });

  it('displays warnings for too many desktop screenshots and wrong aspect ratio', async () => {
    const actual = await renderWithWarnings(`{
        "screenshots": [
          {
            "src": "${FIXTURES_320X320_URL}",
            "type": "image/png",
            "sizes": "320x320",
            "form_factor": "wide"
          },
          {
            "src": "${FIXTURES_640X320_URL}",
            "type": "image/png",
            "sizes": "640x320",
            "form_factor": "wide"
          },
          {
            "src": "${FIXTURES_320X320_URL}",
            "type": "image/png",
            "sizes": "320x320",
            "form_factor": "wide"
          },
          {
            "src": "${FIXTURES_320X320_URL}",
            "type": "image/png",
            "sizes": "320x320",
            "form_factor": "wide"
          },
          {
            "src": "${FIXTURES_320X320_URL}",
            "type": "image/png",
            "sizes": "320x320",
            "form_factor": "wide"
          },
          {
            "src": "${FIXTURES_320X320_URL}",
            "type": "image/png",
            "sizes": "320x320",
            "form_factor": "wide"
          },
          {
            "src": "${FIXTURES_320X320_URL}",
            "type": "image/png",
            "sizes": "320x320",
            "form_factor": "wide"
          },
          {
            "src": "${FIXTURES_320X320_URL}",
            "type": "image/png",
            "sizes": "320x320",
            "form_factor": "wide"
          },
          {
            "src": "${FIXTURES_320X320_URL}",
            "type": "image/png",
            "sizes": "320x320",
            "form_factor": "wide"
          }
        ]
      }`);
    const expected = [
      'All screenshots with the same form_factor must have the same aspect ratio as the first screenshot with that form_factor. Some screenshots will be ignored.',
      'Richer PWA install UI won’t be available on mobile. Add at least one screenshot for which form_factor isn’t set or set to a value other than wide.',
      'No more than 8 screenshots will be displayed on desktop. The rest will be ignored.',
      'Most operating systems require square icons. Include at least one square icon in the array.',
    ];
    assert.deepEqual(actual, expected);
  });

  it('displays "form-factor", "platform" and "label" properties for screenshots', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    const viewInput = {
      screenshotsSections: [],
      screenshotsData: {
        screenshots: [{
          screenshot: {
            src: FIXTURES_320X320_URL,
            type: 'image/png',
            sizes: '320x320',
            form_factor: 'wide',
            label: 'Dummy Screenshot',
            platform: 'windows',
          },
          processedImage: {
            imageResourceErrors: [],
            squareSizedIconAvailable: true,
            naturalWidth: 320,
            naturalHeight: 320,
            title: '320×320px\nimage/png',
            imageSrc:
                'data:application/octet-stream;base64,iVBORw0KGgoAAAANSUhEUgAAAUAAAAFABAMAAAA/vriZAAAAG1BMVEUAAAD///+fn59fX19/f3/f39+/v78/Pz8fHx82YA2fAAAACXBIWXMAAA7EAAAOxAGVKw4bAAADR0lEQVR4nO3Yy1PaUBTHcQSRLHvABJbio3YJ04fbMsW2S9OnS2JH6hJqHV3GqpU/u3lCwJuQEByczvezgOTknvCbQJIbCgUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAJbv0l51gmQVebvqCMkImNckYLOh2KwsqqQemNWTD6i9HCR9xOoDzvkIAmZAwLyeVMCRnfIjZoujuL3kCLjdChbWd5yX0q5z7dsT+RRcXbTt9JcZ7b2Ivh+uvTGdtd3E7nRkK1goG87Lhl7QLHEYtlcMLtTdbtfa7LoinTNFren2yU9/42tvRfRWXPfiAduyM7rvyHEkoCYhfdI4W7yQL1fajSXeQVuX6oE9Ot9z25XdiwcsecdAs6qRgIV+v28azkv/JNI5XSzJZ6/BrLtvbd32xty04roXDjj0k5XFjgQszP8NDoNId95hMo9jB+YMKKa/XvKTpQ9o1QtBY8tta8UOzBvQCOu9TAEr4/2YPfcnaD9awHBP1lGmgEUJryidxuMGDAN1GpkClsdn6HXN/Z4HcQNzBwz33M4W8Lo6jlqNfuHLDxjW2/VMAdu1cGnD3Y9Vixu4qoCderhUdL/sobx47IDDbAEjp4sbsGLKD/tpBdS/BkxvF3+cG9uOrRi4soAy4RVunTmH0Xo4cGUBa5djQem3Jfryp1uLBuwoNmuHUnswcGUB64rNhU54WV1GwLVcAds1xWbnjtLLHdBcTsDJnWSK1cgfsBcmyhWwbCg2Tw5sjoD+rMXdR66Axdn5S7CX/AGbz/z3iiQHVJ2mkeKD6cF0QGV3OuGXcDcnYFt1mkaKlvo0rid0p3Pt/3g0cy854HBT0Rwphs8kUzTzKKE7naIf4UKfcx1cUz0zRorr8j0I5QStfPSX/4bPJsrudDQxnIvpLzmbE7AoZ87r1XRztNjxn9lvmt5DkzeXuTWrSd0pXYh+cirVeXcSzZRvz2d/aNGiM8MyTrZPxT1oTl367vJWUndK3l8W1YE/E44P6E6gRGY/Ilosef+Z+P/OVA69ec2+cmBm590Pdoph993uQXLxPLJy/6r7bhA3EAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACA/9E/taiqMl6Q6aMAAAAASUVORK5CYII=',
            imageUrl: FIXTURES_320X320_URL,
          },
        }],
        imageResourceErrors: [],
        warnings: [],
      },
    };
    const viewOutput = {scrollToSection: new Map(), focusOnSection: new Map()};
    Application.AppManifestView.DEFAULT_VIEW(viewInput, viewOutput, container);
    await assertScreenshot('application/app_manifest_view_screenshots.png');
  });

  it('renders icons section even when maskedIcons is false', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    const viewInput = {
      iconsData: {
        icons: new Map([[
          '320x320\nimage/png',
          [{
            imageResourceErrors: [],
            squareSizedIconAvailable: true,
            naturalWidth: 320,
            naturalHeight: 320,
            title: '320x320\nimage/png',
            imageSrc:
                'data:application/octet-stream;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
            imageUrl: 'http://example.com/icon.png',
          }],
        ]]),
        imageResourceErrors: [],
      },
      maskedIcons: false,
      onToggleIconMasked: () => {},
    };
    const viewOutput = {scrollToSection: new Map(), focusOnSection: new Map()};
    Application.AppManifestView.DEFAULT_VIEW(viewInput, viewOutput, container);

    const report = container.querySelector('devtools-report');
    assert.exists(report);
    assert.isTrue(report.shadowRoot?.innerHTML.includes('Icons') || report.innerHTML.includes('Icons'));
  });

  it('renders Bundle ID and Parent app name in identity section when present', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    const viewInput = {
      identityData: {
        name: 'Isolated Sub App',
        shortName: 'SubApp',
        description: 'Test Sub App',
        appId: 'https://example.com/app',
        recommendedId: 'https://example.com/app',
        bundleId: 'aerugq32fjawef78932',
        parentAppName: 'Parent Enterprise App',
        hasId: true,
        warnings: [],
      },
      onCopyId: () => {},
    };
    const viewOutput = {scrollToSection: new Map(), focusOnSection: new Map()};
    Application.AppManifestView.DEFAULT_VIEW(viewInput, viewOutput, container);

    const report = container.querySelector('devtools-report');
    assert.exists(report);
    const textContent = report.textContent || '';
    assert.include(textContent, 'Bundle ID');
    assert.include(textContent, 'aerugq32fjawef78932');
    assert.include(textContent, 'Parent app name');
    assert.include(textContent, 'Parent Enterprise App');

    await assertScreenshot('application/app_manifest_view_identity_bundle_parent.png');
  });

  it('omits Bundle ID and Parent app name when not present for standard apps', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    const viewInput = {
      identityData: {
        name: 'Standard PWA',
        shortName: 'PWA',
        description: 'Standard App',
        appId: 'https://example.com/',
        recommendedId: 'https://example.com/',
        hasId: true,
        warnings: [],
      },
      onCopyId: () => {},
    };
    const viewOutput = {scrollToSection: new Map(), focusOnSection: new Map()};
    Application.AppManifestView.DEFAULT_VIEW(viewInput, viewOutput, container);

    const report = container.querySelector('devtools-report');
    assert.exists(report);
    const textContent = report.textContent || '';
    assert.notInclude(textContent, 'Bundle ID');
    assert.notInclude(textContent, 'Parent app name');
  });

  async function renderManifestView(
      manifestResponse: Awaited<ReturnType<SDK.ResourceTreeModel.ResourceTreeModel['fetchAppManifest']>>,
      appIdResponse: Protocol.Page.GetAppIdResponse = {} as Protocol.Page.GetAppIdResponse,
      installabilityErrors: Protocol.Page.InstallabilityError[] = [],
      ): Promise<Application.AppManifestView.AppManifestView> {
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);

    sinon.stub(resourceTreeModel, 'fetchAppManifest').resolves(manifestResponse);
    sinon.stub(resourceTreeModel, 'getInstallabilityErrors').resolves(installabilityErrors);
    sinon.stub(resourceTreeModel, 'getAppId').resolves(appIdResponse);

    const performUpdateCall = spyCall(Application.AppManifestView.AppManifestView.prototype, 'performUpdate');
    view = new Application.AppManifestView.AppManifestView();
    renderElementIntoDOM(view, {includeCommonStyles: true, width: 800, height: 600});

    await (await performUpdateCall).result;
    await UI.Widget.Widget.allUpdatesComplete;

    assert.isTrue(view.contentElement.isConnected);
    const rect = view.element.getBoundingClientRect();
    assert.isAbove(rect.width, 0);
    assert.isAbove(rect.height, 0);
    return view;
  }

  it('is accessible when no manifest is detected', async () => {
    const manifestView = await renderManifestView({
      url: Platform.DevToolsPath.EmptyUrlString,
      data: null,
      errors: [],
    });

    const emptyWidgetElement = manifestView.contentElement.querySelector('devtools-widget');
    assert.exists(emptyWidgetElement);
    const emptyWidget = UI.Widget.Widget.get<UI.EmptyWidget.EmptyWidget>(emptyWidgetElement);
    assert.exists(emptyWidget);
    assert.strictEqual(emptyWidget.header, 'No manifest detected');
    await assertNoAxeViolations(manifestView.contentElement);
  });

  it('is accessible when rendering manifest details', async () => {
    const manifest = {
      name: 'TestManifest',
      short_name: 'TestManifest',
      display: 'standalone',
      start_url: '.',
      background_color: '#fff123',
      theme_color: '#123fff',
      description: 'A test manifest.',
      icons: [{src: 'icon.png', sizes: '256x256', type: 'image/png'}],
    };
    const manifestView = await renderManifestView({
      url: urlString`test_manifest`,
      data: JSON.stringify(manifest),
      errors: [],
    },
                                                  {
                                                    appId: 'http://example.com/',
                                                    recommendedId: 'http://example.com/',
                                                  } as Protocol.Page.GetAppIdResponse);

    const report = manifestView.contentElement.querySelector('devtools-report');
    assert.exists(report);
    const reportRect = report.getBoundingClientRect();
    assert.isAbove(reportRect.width, 0);
    assert.isAbove(reportRect.height, 0);

    const reportText = report.textContent || '';
    assert.include(reportText, 'TestManifest');
    assert.include(reportText, 'A test manifest.');
    assert.include(reportText, 'standalone');
    assert.include(reportText, 'Icon URL "icon.png" failed to parse');
    assert.include(reportText, 'Define protocol handlers in the manifest');
    assert.lengthOf(report.querySelectorAll('devtools-color-swatch'), 2);
    assert.deepEqual(
        Array.from(report.querySelectorAll('devtools-report-section-header'), el => el.textContent?.trim()),
        [
          'Errors and warnings',
          'Identity',
          'Presentation',
          'Protocol handlers',
          'Icons',
          'Window Controls Overlay',
        ],
    );

    await assertNoAxeViolations(manifestView.contentElement);
  });

  it('is accessible when rendering icons, warnings, and installability errors', async () => {
    const manifest = {
      name: 'TestManifest',
      short_name: 'TestManifest',
      display: 'standalone',
      start_url: '.',
      background_color: '#fff123',
      theme_color: '#123fff',
      description: 'A test manifest.',
      icons: [{src: FIXTURES_96X96_URL, sizes: '96x96', type: 'image/png'}],
    };
    const manifestView = await renderManifestView({
      url: urlString`https://example.com/manifest.json`,
      data: JSON.stringify(manifest),
      errors: [{message: 'Manifest warning', critical: 0, line: 1, column: 1}],
    },
                                                  {
                                                    appId: 'https://example.com/',
                                                    recommendedId: 'https://example.com/',
                                                  } as Protocol.Page.GetAppIdResponse,
                                                  [{errorId: 'not-offline-capable', errorArguments: []}]);

    const report = manifestView.contentElement.querySelector('devtools-report');
    assert.exists(report);
    const reportRect = report.getBoundingClientRect();
    assert.isAbove(reportRect.width, 0);
    assert.isAbove(reportRect.height, 0);

    const reportText = report.textContent || '';
    assert.include(reportText, 'Manifest warning');
    assert.include(reportText, 'Page doesn’t work offline');
    const iconImage = report.querySelector('img');
    assert.exists(iconImage);
    assert.include(iconImage.alt, 'Image from');

    await assertNoAxeViolations(manifestView.contentElement);
  });
});
