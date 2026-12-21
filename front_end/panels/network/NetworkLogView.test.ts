// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as HAR from '../../models/har/har.js';
import * as Logs from '../../models/logs/logs.js';
import {
  findMenuItemWithLabel,
  getContextMenuForElement,
  getMenu,
  getMenuItemLabels,
} from '../../testing/ContextMenuHelpers.js';
import {assertScreenshot, dispatchClickEvent, doubleRaf, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {
  createTarget,
} from '../../testing/EnvironmentHelpers.js';
import {expectCalled} from '../../testing/ExpectStubCall.js';
import {stubFileManager} from '../../testing/FileManagerHelpers.js';
import {
  registerActions,
  registerNoopActions,
  setupActionRegistry,
  setupGlobalTestUniverseHooks,
} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {dispatchEvent} from '../../testing/MockConnection.js';
import {createNetworkRequest} from '../../testing/NetworkRequestHelpers.js';
import {activate} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Settings from '../../ui/settings/settings.js';

import * as Network from './network.js';

const {urlString} = Platform.DevToolsPath;

describe('NetworkLogView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let target: SDK.Target.Target;
  let tabTarget: SDK.Target.Target;
  let connection: MockCDPConnection;
  let networkLogView: Network.NetworkLogView.NetworkLogView;
  let networkLog: Logs.NetworkLog.NetworkLog;

  beforeEach(() => {
    connection = new MockCDPConnection();
    connection.setSuccessHandler('Debugger.enable', () => ({} as Protocol.Debugger.EnableResponse));
    connection.setSuccessHandler('Storage.getStorageKey', () => ({} as Protocol.Storage.GetStorageKeyResponse));
    registerNoopActions(['network.toggle-recording', 'inspector-main.reload']);

    sinon.stub(UI.ShortcutRegistry.ShortcutRegistry, 'instance').returns({
      shortcutTitleForAction: () => {},
      shortcutsForAction: () => [],
    } as unknown as UI.ShortcutRegistry.ShortcutRegistry);
    networkLog = Logs.NetworkLog.NetworkLog.instance();
    tabTarget = createTarget({type: SDK.Target.Type.TAB, connection});
    createTarget({parentTarget: tabTarget, subtype: 'prerender'});
    target = createTarget({parentTarget: tabTarget});
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
  });

  afterEach(async () => {
    if (networkLogView) {
      networkLogView.detach();
    }
    for (const target of SDK.TargetManager.TargetManager.instance().targets()) {
      target.dispose('afterEach');
    }
    await raf();
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();
  });

  let nextId = 0;
  function createNetworkRequest(url: string, options: {
    requestHeaders?: SDK.NetworkRequest.NameValue[],
    finished?: boolean,
    target?: SDK.Target.Target,
  }): SDK.NetworkRequest.NetworkRequest {
    const effectiveTarget = options.target || target;
    const networkManager = effectiveTarget.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);
    let request: SDK.NetworkRequest.NetworkRequest|undefined;
    const onRequestStarted = (event: Common.EventTarget.EventTargetEvent<SDK.NetworkManager.RequestStartedEvent>) => {
      request = event.data.request;
    };
    networkManager.addEventListener(SDK.NetworkManager.Events.RequestStarted, onRequestStarted);
    dispatchEvent(
        effectiveTarget, 'Network.requestWillBeSent',
        {requestId: `request${++nextId}`, loaderId: 'loaderId', request: {url}} as unknown as
            Protocol.Network.RequestWillBeSentEvent);
    networkManager.removeEventListener(SDK.NetworkManager.Events.RequestStarted, onRequestStarted);
    assert.exists(request);
    request.requestMethod = 'GET';
    if (options.requestHeaders) {
      request.setRequestHeaders(options.requestHeaders);
    }
    if (options.finished) {
      request.finished = true;
    }
    return request;
  }

  function createWebSocketRequest(url: string, options: {
    target?: SDK.Target.Target,
  } = {}): SDK.NetworkRequest.NetworkRequest {
    const effectiveTarget = options.target || target;
    const networkManager = effectiveTarget.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);
    let request: SDK.NetworkRequest.NetworkRequest|undefined;
    const onRequestStarted = (event: Common.EventTarget.EventTargetEvent<SDK.NetworkManager.RequestStartedEvent>) => {
      request = event.data.request;
    };
    networkManager.addEventListener(SDK.NetworkManager.Events.RequestStarted, onRequestStarted);
    dispatchEvent(effectiveTarget, 'Network.webSocketCreated',
                  {requestId: `request${++nextId}`, url} as unknown as Protocol.Network.WebSocketCreatedEvent);
    networkManager.removeEventListener(SDK.NetworkManager.Events.RequestStarted, onRequestStarted);
    assert.exists(request);
    return request;
  }

  function createEnvironment() {
    const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    networkLogView = createNetworkLogView(filterBar);
    renderElementIntoDOM(networkLogView);
    const rootNode = networkLogView.columns().dataGrid().rootNode();

    return {rootNode, filterBar, networkLogView};
  }

  it('does not write the text filter setting after dispose', () => {
    networkLogView = createNetworkLogView();
    networkLogView.setTextFilterValue('stale');
    const textFilterSetting = Common.Settings.Settings.instance().createSetting('network-text-filter', '');
    textFilterSetting.set('fresh');
    networkLogView.dispose();
    Common.Settings.Settings.instance().createSetting('network-hide-data-url', false).set(true);
    assert.strictEqual(textFilterSetting.get(), 'fresh');
  });

  it('places the request-number column first when it is visible', () => {
    Common.Settings.Settings.instance().createSetting('network-log-columns', {}).set({
      'request-number': {visible: true},
    });
    networkLogView = createNetworkLogView();
    networkLogView.columns().switchViewMode(true);
    const visibleColumns = networkLogView.columns().dataGrid().visibleColumnsArray;
    assert.strictEqual(visibleColumns[0].id, 'request-number');
  });

  it('keeps the request icon on the name cell when request-number is pinned first', () => {
    Common.Settings.Settings.instance().createSetting('network-log-columns', {}).set({
      'request-number': {visible: true},
    });
    createNetworkRequest('http://localhost/foo.js', {});
    networkLogView = createNetworkLogView();
    networkLogView.columns().switchViewMode(true);
    renderElementIntoDOM(networkLogView);
    const node =
        networkLogView.columns().dataGrid().rootNode().children[0] as Network.NetworkDataGridNode.NetworkRequestNode;
    assert.exists(node.createCell('name').querySelector('devtools-icon'));
    assert.isNull(node.createCell('request-number').querySelector('devtools-icon'));
  });

  it('generates a valid curl command when some headers don\'t have values', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [
        {name: 'header-with-value', value: 'some value'},
        {name: 'no-value-header', value: ''},
      ],
    });
    const actual = await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix');
    const expected =
        'curl --url \'http://localhost\' \\\n  -H \'header-with-value: some value\' \\\n  -H \'no-value-header;\'';
    assert.strictEqual(actual, expected);
  });

  // Note this isn't an ideal test as the internal headers are generated rather than explicitly added,
  // are only added on HTTP/2 and HTTP/3, have a preceding colon like `:authority` but it still tests
  // the stripping function.
  it('generates a valid curl command while stripping internal headers', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [
        {name: 'authority', value: 'www.example.com'},
      ],
    });
    const actual = await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix');
    const expected = 'curl --url \'http://localhost\'';
    assert.strictEqual(actual, expected);
  });

  it('generates a valid curl command when header values contain double quotes', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [{name: 'cookie', value: 'eva="Sg4="'}],
    });
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' -b \'eva=\"Sg4=\"\'',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^"http://localhost^" -b ^"eva=^"^"Sg4=^"^"^"',
    );
  });

  it('generates a valid curl command when header values contain quotes followed by command separators', async () => {
    // A quote in the value must not be able to end the quoted argument when
    // the cmd.exe command is pasted into PowerShell, where neither ^ nor \
    // is an escape character. crbug.com/581185930
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [
        {name: 'x-header', value: 'alpha"; Write-Output pwned; "omega'},
        {name: 'x-backslash', value: 'a\\"b | Write-Output pwned & c'},
      ],
    });
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' \\\n  -H \'x-header: alpha"; Write-Output pwned; "omega\' \\\n  -H \'x-backslash: a\\"b | Write-Output pwned & c\'',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^"http://localhost^" ^\n  -H ^"x-header: alpha^"^"; Write-Output pwned; ^"^"omega^" ^\n  -H ^"x-backslash: a^\\^\\^"^"b ^| Write-Output pwned ^& c^"',
    );
  });

  it('generates a valid curl command for nameless cookies without an equal sign', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [{name: 'cookie', value: 'namelesscookie'}],
    });
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' -H \'cookie: namelesscookie\'',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^"http://localhost^" -H ^"cookie: namelesscookie^"',
    );
  });

  it('generates a valid curl command using -b for cookies with an equal sign', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [{name: 'cookie', value: 'name=value'}],
    });
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' -b \'name=value\'',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^"http://localhost^" -b ^"name=value^"',
    );
  });

  it('generates a valid curl command using -b for nameless cookies containing an equal sign', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [{name: 'cookie', value: '\\\\attacker.com\\share\\leak=foo'}],
    });
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' -b \'\\\\attacker.com\\share\\leak=foo\'',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^"http://localhost^" -b ^"^\\^\\^\\^\\attacker.com^\\^\\share^\\^\\leak=foo^"',
    );
  });

  it('generates a valid curl command when header values contain percentages', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [{name: 'cookie', value: 'eva=%22Sg4%3D%22'}],
    });
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' -b \'eva=%22Sg4%3D%22\'',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^"http://localhost^" -b ^"eva=^%^22Sg4^%^3D^%^22^"',
    );
  });

  it('generates a valid curl command when header values contain newline and ampersand', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [{name: 'cookie', value: 'query=evil\n\n & cmd /c calc.exe \n\n'}],
    });
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' -b $\'query=evil\\n\\n & cmd /c calc.exe \\n\\n\'',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^\"http://localhost^\" -b ^\"query=evil^\n\n^\n\n ^& cmd /c calc.exe ^\n\n^\n\n^\"',
    );
  });

  it('generates a valid curl command when header values contain CRLF', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [{name: 'cookie', value: 'query=evil\r\n & cmd /c calc.exe \n\n'}],
    });
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' -b $\'query=evil\\r\\n & cmd /c calc.exe \\n\\n\'',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^\"http://localhost^\" -b ^\"query=evil^\n\n ^& cmd /c calc.exe ^\n\n^\n\n^\"',
    );
  });

  it('generates a valid curl command when header values contain tabs or form feed', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [{name: 'cookie', value: 'query=evil\t\v\f\r\n & cmd /c calc.exe \n\n'}],
    });
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' -b $\'query=evil\\u0009\\u000b\\u000c\\r\\n & cmd /c calc.exe \\n\\n\'',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^\"http://localhost^\" -b ^\"query=evil   ^\n\n ^& cmd /c calc.exe ^\n\n^\n\n^\"',
    );
  });

  it('generates a valid curl command when header values contain CR only', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [{name: 'cookie', value: 'query=evil\r & cmd /c calc.exe'}],
    });
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' -b $\'query=evil\\r & cmd /c calc.exe\'',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^\"http://localhost^\" -b ^\"query=evil^\n\n ^& cmd /c calc.exe^\"',
    );
  });

  it('generates a valid curl command when header values contain dollar, parentheses and backtick', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [{name: 'cookie', value: 'query=$(calc)`whoami`'}],
    });
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' -b \'query=$(calc)`whoami`\'',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^"http://localhost^" -b ^"query=^$^(calc^)^`whoami^`^"',
    );
  });

  it('generates a valid curl command for a POST request with data', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {});
    request.requestMethod = 'POST';
    request.setRequestFormData(true, '123');
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' --data-raw \'123\'',
    );
    assert.strictEqual(await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
                       'curl --url ^"http://localhost^" --data-raw ^"123^"');
  });

  it('generates a valid curl command for a POST request with urlencoded data', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [{name: 'Content-Type', value: 'application/x-www-form-urlencoded'}],
    });
    request.requestMethod = 'POST';
    request.setRequestFormData(true, '1&b');
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' \\\n  -H \'Content-Type: application/x-www-form-urlencoded\' \\\n  --data-raw \'1&b\'',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^"http://localhost^" ^\n  -H ^"Content-Type: application/x-www-form-urlencoded^" ^\n  --data-raw ^"1^&b^"');
  });

  it('generates a valid curl command for a POST request with JSON data', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [{name: 'Content-Type', value: 'application/json'}],
    });
    request.requestMethod = 'POST';
    request.setRequestFormData(true, '{"a":1}');
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' \\\n  -H \'Content-Type: application/json\' \\\n  --data-raw \'{"a":1}\'',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^"http://localhost^" ^\n  -H ^"Content-Type: application/json^" ^\n  --data-raw ^"^{^"^"a^"^":1^}^"');
  });

  it('generates a valid curl command for a POST request with binary data', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [{name: 'Content-Type', value: 'application/binary'}],
    });
    request.requestMethod = 'POST';
    request.setRequestFormData(true, '1234\r\n00\x02\x03\x04\x05\'"!');
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' \\\n  -H \'Content-Type: application/binary\' \\\n  --data-raw $\'1234\\r\\n00\\u0002\\u0003\\u0004\\u0005\\\'"\\u0021\'',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^"http://localhost^" ^\n  -H ^"Content-Type: application/binary^" ^\n  --data-raw ^"1234^\n\n00^ ^ ^ ^ \'^"^"^!^"');
  });

  it('generates a valid curl command for a POST request with binary data containing %', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [{name: 'Content-Type', value: 'application/binary'}],
    });
    request.requestMethod = 'POST';
    request.setRequestFormData(true, '%OS%\\r\\n%%OS%%\\r\\n"\\\\"\'$&!');
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' \\\n  -H \'Content-Type: application/binary\' \\\n  --data-raw $\'%OS%\\\\r\\\\n%%OS%%\\\\r\\\\n"\\\\\\\\"\\\'$&\\u0021\'');
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^"http://localhost^" ^\n  -H ^"Content-Type: application/binary^" ^\n  --data-raw ^"^%^OS^%^\\^\\r^\\^\\n^%^%^OS^%^%^\\^\\r^\\^\\n^"^"^\\^\\^\\^\\^"^"\'^$^&^!^"');
  });

  it('generates a valid curl command for a URL with special characters', async () => {
    const request = createNetworkRequest(urlString`http://example.com/?a=[]{}`, {});
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://example.com/?a=\\[\\]\\{\\}\'',
    );
    assert.strictEqual(await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
                       'curl --url ^"http://example.com/?a=^\\[^\\]^\\{^\\}^"');
  });

  it('returns unsupported URL scheme for a URL starting with a dash', async () => {
    const request = createNetworkRequest(urlString`-http://example.com/`, {});
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        '# Unsupported URL scheme',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        '# Unsupported URL scheme',
    );
  });

  it('generates a valid curl command stripping pseudo-headers', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [
        {name: ':host', value: 'h'},
        {name: 'version', value: 'v'},
      ],
    });
    const actual = await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix');
    const expected = 'curl --url \'http://localhost\'';
    assert.strictEqual(actual, expected);
  });

  it('generates a curl command with an unescaped method', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {});
    request.requestMethod = '|evilcommand|';
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' -X \'|evilcommand|\'',
    );
    assert.strictEqual(await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
                       'curl --url ^"http://localhost^" -X ^"^|evilcommand^|^"');
  });

  it('generates a valid curl command for urlencoded data starting with @', async () => {
    const request = createNetworkRequest(urlString`http://localhost`, {
      requestHeaders: [{name: 'Content-Type', value: 'application/x-www-form-urlencoded'}],
    });
    request.requestMethod = 'POST';
    request.setRequestFormData(true, '@/etc/passwd');
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'unix'),
        'curl --url \'http://localhost\' \\\n  -H \'Content-Type: application/x-www-form-urlencoded\' \\\n  --data-raw \'@/etc/passwd\'',
    );
    assert.strictEqual(
        await Network.NetworkLogView.NetworkLogView.generateCurlCommand(request, 'win'),
        'curl --url ^\"http://localhost^\" ^\n  -H ^\"Content-Type: application/x-www-form-urlencoded^\" ^\n  --data-raw ^\"^@/etc/passwd^\"',
    );
  });

  const tests = (inScope: boolean) => () => {
    beforeEach(() => {
      networkLogView = createNetworkLogView();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(inScope ? target : null);
    });

    it('adds dividers on main frame load events', async () => {
      const addEventDividers = sinon.spy(networkLogView.columns(), 'addEventDividers');

      networkLogView.setRecording(true);

      const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(resourceTreeModel);
      resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.Load, {resourceTreeModel, loadTime: 5});
      resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.DOMContentLoaded, 6);
      if (inScope) {
        sinon.assert.calledTwice(addEventDividers);
        sinon.assert.calledWith(addEventDividers.getCall(0), [5], 'network-load-divider');
        sinon.assert.calledWith(addEventDividers.getCall(1), [6], 'network-dcl-divider');
      } else {
        sinon.assert.notCalled(addEventDividers);
      }
    });

    it('can export all as HAR', async () => {
      SDK.TargetManager.TargetManager.instance().setScopeTarget(inScope ? target : null);
      const harWriterWrite = sinon.stub(HAR.Writer.Writer, 'write').resolves();
      const URL_HOST = 'example.com';
      target.setInspectedURL(urlString`${`http://${URL_HOST}/foo`}`);
      const fileManager = stubFileManager();

      const FINISHED_REQUEST_1 = createNetworkRequest('http://example.com/', {finished: true});
      const FINISHED_REQUEST_2 = createNetworkRequest('http://example.com/favicon.ico', {finished: true});
      const UNFINISHED_REQUEST = createNetworkRequest('http://example.com/background.bmp', {finished: false});
      sinon.stub(Logs.NetworkLog.NetworkLog.instance(), 'requests').returns([
        FINISHED_REQUEST_1,
        FINISHED_REQUEST_2,
        UNFINISHED_REQUEST,
      ]);
      await networkLogView.exportAll({sanitize: false});

      if (inScope) {
        assert.isTrue(
            harWriterWrite.calledOnceWith(sinon.match.any, [FINISHED_REQUEST_1, FINISHED_REQUEST_2], sinon.match.any));
        sinon.assert.calledOnce(fileManager.save);
        sinon.assert.calledOnce(fileManager.close);
      } else {
        sinon.assert.notCalled(harWriterWrite);
        sinon.assert.notCalled(fileManager.save);
        sinon.assert.notCalled(fileManager.close);
      }
    });

    it('can import and filter from HAR', async () => {
      const URL_1 = urlString`http://example.com/`;
      const URL_2 = urlString`http://example.com/favicon.ico`;
      function makeHarEntry(url: Platform.DevToolsPath.UrlString) {
        return {
          request: {method: 'GET', url, headersSize: -1, bodySize: 0},
          response: {status: 0, content: {size: 0, mimeType: 'x-unknown'}, headersSize: -1, bodySize: -1},
          startedDateTime: null,
          time: null,
          timings: {blocked: null, dns: -1, ssl: -1, connect: -1, send: 0, wait: 0, receive: 0},
        };
      }
      const har = {
        log: {
          version: '1.2',
          creator: {name: 'WebInspector', version: '537.36'},
          entries: [makeHarEntry(URL_1), makeHarEntry(URL_2)],
        },
      };
      renderElementIntoDOM(networkLogView);
      const blob = new Blob([JSON.stringify(har)], {type: 'text/plain'});
      const file = new File([blob], 'log.har');
      await networkLogView.onLoadFromFile(file);
      await doubleRaf();

      const rootNode = networkLogView.columns().dataGrid().rootNode();
      assert.deepEqual(
          rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url()), [URL_1, URL_2]);

      networkLogView.setTextFilterValue('favicon');
      assert.deepEqual(
          rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url()), [URL_2]);
    });

    it('shows summary toolbar with content', async () => {
      target.setInspectedURL(urlString`http://example.com/`);
      const request = createNetworkRequest('http://example.com/', {finished: true});
      request.endTime = 0.669414;
      request.setIssueTime(0.435136, 0.435136);
      request.setResourceType(Common.ResourceType.resourceTypes.Document);

      networkLogView.setRecording(true);
      const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(resourceTreeModel);
      resourceTreeModel.dispatchEventToListeners(
          SDK.ResourceTreeModel.Events.Load, {resourceTreeModel, loadTime: 0.686191});
      resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.DOMContentLoaded, 0.683709);
      renderElementIntoDOM(networkLogView);
      await networkLogView.updateComplete;

      const toolbar = networkLogView.element.querySelector('.network-summary-bar');
      assert.exists(toolbar);
      const textElements = toolbar.querySelectorAll('.toolbar-text');
      assert.exists(textElements);
      const textContents = [...textElements].map(item => item.textContent);
      if (inScope) {
        assert.deepEqual(textContents, [
          '1 requests',
          '0\u00a0B transferred',
          '0\u00a0B resources',
          'Finish: 234\u00a0ms',
          'DOMContentLoaded: 249\u00a0ms',
          'Load: 251\u00a0ms',
        ]);
      } else {
        assert.lengthOf(textElements, 0);
      }
    });

    it('shows summary toolbar with filtered counts when filter is active', async () => {
      target.setInspectedURL(urlString`http://example.com/`);
      const request1 = createNetworkRequest('http://example.com/index.html', {finished: true});
      request1.setTransferSize(1024);
      request1.resourceSize = 2048;
      const request2 = createNetworkRequest('http://example.com/script.js', {finished: true});
      request2.setTransferSize(3072);
      request2.resourceSize = 4096;

      networkLogView.setTextFilterValue('script.js');
      renderElementIntoDOM(networkLogView);
      await networkLogView.updateComplete;

      const toolbar = networkLogView.element.querySelector('.network-summary-bar');
      assert.exists(toolbar);
      const textElements = toolbar.querySelectorAll('.toolbar-text');
      const textContents = [...textElements].map(item => item.textContent);
      if (inScope) {
        assert.deepEqual(textContents, [
          '1 / 2 requests',
          '3.1\u00a0kB / 4.1\u00a0kB transferred',
          '4.1\u00a0kB / 6.1\u00a0kB resources',
        ]);
      } else {
        assert.lengthOf(textElements, 0);
      }
    });
  };
  describe('in scope', tests(true));
  describe('out of scope', tests(false));

  const handlesSwitchingScope = (preserveLog: boolean) => async () => {
    Common.Settings.Settings.instance().resolve(SDK.SDKSettings.preserveNetworkLogSettingDescriptor).set(preserveLog);
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const anotherTarget = createTarget();
    const networkManager = target.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);
    const request1 = createNetworkRequest('url1', {target});
    const request2 = createNetworkRequest('url2', {target});
    const request3 = createNetworkRequest('url3', {target: anotherTarget});
    networkLogView = createNetworkLogView();
    renderElementIntoDOM(networkLogView);
    await doubleRaf();

    const rootNode = networkLogView.columns().dataGrid().rootNode();
    assert.deepEqual(
        rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()), [request1, request2]);

    SDK.TargetManager.TargetManager.instance().setScopeTarget(anotherTarget);
    await doubleRaf();
    assert.deepEqual(
        rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()),
        preserveLog ? [request1, request2, request3] : [request3]);
  };

  it('replaces requests when switching scope with keep log off', handlesSwitchingScope(false));
  it('appends requests when switching scope with keep log on', handlesSwitchingScope(true));

  it('appends requests on prerender activation with keep log on', async () => {
    Common.Settings.Settings.instance().resolve(SDK.SDKSettings.preserveNetworkLogSettingDescriptor).set(true);
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const anotherTarget = createTarget();
    const networkManager = target.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);
    const request1 = createNetworkRequest('url1', {target});
    const request2 = createNetworkRequest('url2', {target});
    const request3 = createNetworkRequest('url3', {target: anotherTarget});
    networkLogView = createNetworkLogView();
    renderElementIntoDOM(networkLogView);
    await doubleRaf();

    const rootNode = networkLogView.columns().dataGrid().rootNode();
    assert.deepEqual(
        rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()), [request1, request2]);

    activate(target);
    await doubleRaf();
    assert.deepEqual(
        rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()),
        [request1, request2, request3]);
  });

  it('can hide Chrome extension requests', async () => {
    createNetworkRequest('chrome-extension://url1', {target});
    createNetworkRequest('url2', {target});
    let rootNode;
    let filterBar;
    ({rootNode, filterBar, networkLogView} = createEnvironment());

    assert.deepEqual(
        rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url()),
        [urlString`chrome-extension://url1`, urlString`url2`]);

    const dropdown = await getMoreTypesDropdown(filterBar);
    if (!dropdown) {
      return;
    }
    let softMenu = getMenu(() => dropdown.click());
    let hideExtensionURL = getDropdownItem(softMenu, 'Hide extension URLs');
    assert.isFalse(hideExtensionURL.buildDescriptor().checked);
    softMenu.invokeHandler(hideExtensionURL.id());
    softMenu.discard();

    softMenu = getMenu(() => dropdown.click());
    hideExtensionURL = getDropdownItem(softMenu, 'Hide extension URLs');
    assert.isTrue(hideExtensionURL.buildDescriptor().checked);

    assert.deepEqual(
        rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url()), [urlString`url2`]);

    softMenu.discard();
  });

  it('displays correct count for more filters', async () => {
    let filterBar;
    ({filterBar, networkLogView} = createEnvironment());
    const dropdown = await getMoreTypesDropdown(filterBar);
    if (!dropdown) {
      return;
    }

    assert.strictEqual(getMoreFiltersActiveCount(filterBar), '0');
    assert.isTrue(getCountAdorner(filterBar)?.hidden);

    const softMenu = getMenu(() => dropdown.click());
    await selectMoreFiltersOption(softMenu, 'Hide extension URLs');

    assert.strictEqual(getMoreFiltersActiveCount(filterBar), '1');
    assert.isFalse(getCountAdorner(filterBar)?.hidden);

    softMenu.discard();
  });

  it('can filter requests with blocked response cookies', async () => {
    const request1 = createNetworkRequest('url1', {target});
    request1.blockedResponseCookies = () => [{
      blockedReasons: [Protocol.Network.SetCookieBlockedReason.SameSiteNoneInsecure],
      cookie: null,
      cookieLine: 'foo=bar; SameSite=None',
    }];
    createNetworkRequest('url2', {target});
    let rootNode;
    let filterBar;
    ({rootNode, filterBar, networkLogView} = createEnvironment());

    assert.deepEqual(
        rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url()),
        [urlString`url1`, urlString`url2`]);

    const dropdown = await getMoreTypesDropdown(filterBar);
    if (!dropdown) {
      return;
    }
    let softMenu = getMenu(() => dropdown.click());
    let blockedResponseCookies = getDropdownItem(softMenu, 'Blocked response cookies');
    assert.isFalse(blockedResponseCookies.buildDescriptor().checked);
    softMenu.invokeHandler(blockedResponseCookies.id());
    softMenu.discard();

    softMenu = getMenu(() => dropdown.click());
    blockedResponseCookies = getDropdownItem(softMenu, 'Blocked response cookies');
    assert.isTrue(blockedResponseCookies.buildDescriptor().checked);

    assert.deepEqual(rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url()), [
      urlString`url1`,
    ]);

    softMenu.discard();
  });

  it('lists selected options in more filters tooltip', async () => {
    let filterBar;
    ({filterBar, networkLogView} = createEnvironment());

    const dropdown = await getMoreTypesDropdown(filterBar);
    assert.exists(dropdown);

    assert.strictEqual(dropdown.title, 'Show only/hide requests');

    const softMenu = getMenu(() => dropdown.click());
    await selectMoreFiltersOption(softMenu, 'Blocked response cookies');
    await selectMoreFiltersOption(softMenu, 'Hide extension URLs');

    assert.strictEqual(dropdown.title, 'Hide extension URLs, Blocked response cookies');

    softMenu.discard();
  });

  it('updates tooltip to default when more filters option deselected', async () => {
    let filterBar;
    ({filterBar, networkLogView} = createEnvironment());

    const dropdown = await getMoreTypesDropdown(filterBar);
    assert.exists(dropdown);

    assert.strictEqual(dropdown.title, 'Show only/hide requests');

    const softMenu = getMenu(() => dropdown.click());
    await selectMoreFiltersOption(softMenu, 'Blocked response cookies');

    assert.strictEqual(dropdown.title, 'Blocked response cookies');

    await selectMoreFiltersOption(softMenu, 'Blocked response cookies');

    assert.strictEqual(dropdown.title, 'Show only/hide requests');

    softMenu.discard();
  });

  it('can remove requests', async () => {
    networkLogView = createNetworkLogView();
    const request = createNetworkRequest('url1', {target});
    renderElementIntoDOM(networkLogView);

    const rootNode = networkLogView.columns().dataGrid().rootNode();
    assert.lengthOf(rootNode.children, 1);

    networkLog.dispatchEventToListeners(Logs.NetworkLog.Events.RequestRemoved, {request});
    assert.lengthOf(rootNode.children, 0);
  });

  it('correctly shows/hides "Copy all as HAR (with sensitive data)" menu item', async () => {
    const networkShowOptionsToGenerateHarWithSensitiveDataSetting = Common.Settings.Settings.instance().resolve(
        Settings.NetworkSettings.showOptionsToGenerateHarWithSensitiveDataSettingDescriptor);
    createNetworkRequest('url1', {target});
    networkLogView = createNetworkLogView(new UI.FilterBar.FilterBar('network-panel', true));
    renderElementIntoDOM(networkLogView);
    networkLogView.columns().dataGrid().rootNode().children[0].select();
    const {element} = networkLogView.columns().dataGrid();

    {
      // Setting is disabled (default), menu item must be hidden.
      networkShowOptionsToGenerateHarWithSensitiveDataSetting.set(false);
      const contextMenu = getContextMenuForElement(element);
      const clipboardSection = contextMenu.clipboardSection();
      const copyMenu = findMenuItemWithLabel(clipboardSection, 'Copy') as UI.ContextMenu.SubMenu;
      assert.isUndefined(findMenuItemWithLabel(copyMenu.footerSection(), 'Copy all as HAR (with sensitive data)'));
    }

    {
      // Setting is enabled, menu item must be shown.
      networkShowOptionsToGenerateHarWithSensitiveDataSetting.set(true);
      const contextMenu = getContextMenuForElement(element);
      const clipboardSection = contextMenu.clipboardSection();
      const copyMenu = findMenuItemWithLabel(clipboardSection, 'Copy') as UI.ContextMenu.SubMenu;
      assert.isDefined(findMenuItemWithLabel(copyMenu.footerSection(), 'Copy all as HAR (with sensitive data)'));
    }
  });

  it('correctly shows and hides waterfall column', async () => {
    const columnSettings = Common.Settings.Settings.instance().createSetting('network-log-columns', {});
    columnSettings.set({
      waterfall: {visible: false, title: 'waterfall'},
    });
    networkLogView = createNetworkLogView();
    await networkLogView.updateComplete;
    let columns = networkLogView.columns();
    let networkColumnWidget =
        UI.Widget.Widget.getOrCreateWidget(networkLogView.element.querySelector('devtools-split-view')!);
    assert.instanceOf(networkColumnWidget, UI.SplitWidget.SplitWidget);
    assert.strictEqual((networkColumnWidget).showMode(), UI.SplitWidget.ShowMode.ONLY_MAIN);

    columnSettings.set({
      waterfall: {visible: true, title: 'waterfall'},
    });
    networkLogView = createNetworkLogView();
    columns = networkLogView.columns();
    columns.switchViewMode(true);
    await networkLogView.updateComplete;
    networkColumnWidget =
        UI.Widget.Widget.getOrCreateWidget(networkLogView.element.querySelector('devtools-split-view')!);
    assert.instanceOf(networkColumnWidget, UI.SplitWidget.SplitWidget);
    assert.strictEqual((networkColumnWidget).showMode(), UI.SplitWidget.ShowMode.BOTH);
  });

  it('preserves scroll position when showing waterfall column', async () => {
    const columnSettings = Common.Settings.Settings.instance().createSetting('network-log-columns', {});
    columnSettings.set({
      waterfall: {visible: true, title: 'waterfall'},
    });
    for (let i = 0; i < 30; i++) {
      createNetworkRequest(`https://example.com/request-${i}`, {finished: true});
    }
    networkLogView = createNetworkLogView();
    renderElementIntoDOM(networkLogView, {includeCommonStyles: true, width: 600, height: 200});
    const columns = networkLogView.columns();
    const dataGrid = columns.dataGrid();

    columns.switchViewMode(true);
    await networkLogView.updateComplete;
    await doubleRaf();

    columns.switchViewMode(false);
    await networkLogView.updateComplete;
    await doubleRaf();

    dataGrid.keepScrollingToBottom = false;
    dataGrid.scrollContainer.scrollTop = 100;
    assert.strictEqual(dataGrid.scrollContainer.scrollTop, 100);

    columns.switchViewMode(true);
    await networkLogView.updateComplete;
    await doubleRaf();

    assert.isTrue(dataGrid.scrollContainer.classList.contains('network-waterfall-v-scroll'));
    assert.strictEqual(dataGrid.scrollContainer.scrollTop, 100);
  });

  it('persists waterfall and custom header column visibility across reloads', async () => {
    const columnSettings = Common.Settings.Settings.instance().createSetting<Record<string, {
      visible: boolean,
      title?: string,
    }>>('network-log-columns', {});
    columnSettings.set({
      'response-header-content-type': {visible: false, title: 'Content-Type'},
      waterfall: {visible: true, title: 'Waterfall'},
    });

    // First open of NetworkLogView loads custom columns and settings.
    networkLogView = createNetworkLogView();
    await networkLogView.updateComplete;
    let columns = networkLogView.columns();
    columns.switchViewMode(true);
    await networkLogView.updateComplete;
    let networkColumnWidget =
        UI.Widget.Widget.getOrCreateWidget(networkLogView.element.querySelector('devtools-split-view')!);
    assert.instanceOf(networkColumnWidget, UI.SplitWidget.SplitWidget);
    assert.strictEqual(networkColumnWidget.showMode(), UI.SplitWidget.ShowMode.BOTH);
    assert.isFalse(columns.dataGrid().visibleColumnsArray.some(c => c.id === 'response-header-content-type'));

    // Second open of NetworkLogView (simulating closing and reopening DevTools) should preserve visibility.
    networkLogView = createNetworkLogView();
    columns = networkLogView.columns();
    columns.switchViewMode(true);
    await networkLogView.updateComplete;
    networkColumnWidget =
        UI.Widget.Widget.getOrCreateWidget(networkLogView.element.querySelector('devtools-split-view')!);
    assert.instanceOf(networkColumnWidget, UI.SplitWidget.SplitWidget);
    assert.strictEqual(networkColumnWidget.showMode(), UI.SplitWidget.ShowMode.BOTH);
    assert.isFalse(columns.dataGrid().visibleColumnsArray.some(c => c.id === 'response-header-content-type'));
    assert.isTrue(columnSettings.get()['waterfall'].visible);
    assert.isFalse(columnSettings.get()['response-header-content-type'].visible);
  });

  function createOverrideRequests() {
    const urlNotOverridden = urlString`https://url-not-overridden`;
    const urlHeaderOverridden = urlString`https://url-header-overridden`;
    const urlContentOverridden = urlString`https://url-content-overridden`;
    const urlHeaderAndContentOverridden = urlString`https://url-header-and-content-overridden`;

    createNetworkRequest(urlNotOverridden, {target});
    const r2 = createNetworkRequest(urlHeaderOverridden, {target});
    const r3 = createNetworkRequest(urlContentOverridden, {target});
    const r4 = createNetworkRequest(urlHeaderAndContentOverridden, {target});

    // set up overrides
    r2.originalResponseHeaders = [{name: 'content-type', value: 'x'}];
    r2.responseHeaders = [{name: 'content-type', value: 'overridden'}];
    r3.hasOverriddenContent = true;
    r4.originalResponseHeaders = [{name: 'age', value: 'x'}];
    r4.responseHeaders = [{name: 'age', value: 'overridden'}];
    r4.hasOverriddenContent = true;

    return {urlNotOverridden, urlHeaderOverridden, urlContentOverridden, urlHeaderAndContentOverridden};
  }

  it('can apply filter - has-overrides:yes', async () => {
    const {urlHeaderOverridden, urlContentOverridden, urlHeaderAndContentOverridden} = createOverrideRequests();

    const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    networkLogView = createNetworkLogView(filterBar);
    networkLogView.setTextFilterValue('has-overrides:yes');
    renderElementIntoDOM(networkLogView);
    const rootNode = networkLogView.columns().dataGrid().rootNode();

    assert.deepEqual(rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url()), [
      urlHeaderOverridden,
      urlContentOverridden,
      urlHeaderAndContentOverridden,
    ]);
  });

  it('can apply filter - has-overrides:no', async () => {
    const {urlNotOverridden} = createOverrideRequests();

    const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    networkLogView = createNetworkLogView(filterBar);
    networkLogView.setTextFilterValue('has-overrides:no');

    renderElementIntoDOM(networkLogView);
    const rootNode = networkLogView.columns().dataGrid().rootNode();

    assert.deepEqual(rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url()), [
      urlNotOverridden,
    ]);
  });

  it('can apply filter - has-overrides:headers', async () => {
    const {urlHeaderOverridden, urlHeaderAndContentOverridden} = createOverrideRequests();

    const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    networkLogView = createNetworkLogView(filterBar);
    networkLogView.setTextFilterValue('has-overrides:headers');

    renderElementIntoDOM(networkLogView);
    const rootNode = networkLogView.columns().dataGrid().rootNode();

    assert.deepEqual(rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url()), [
      urlHeaderOverridden,
      urlHeaderAndContentOverridden,
    ]);
  });

  it('can apply filter - has-overrides:content', async () => {
    const {urlContentOverridden, urlHeaderAndContentOverridden} = createOverrideRequests();

    const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    networkLogView = createNetworkLogView(filterBar);
    networkLogView.setTextFilterValue('has-overrides:content');

    renderElementIntoDOM(networkLogView);
    const rootNode = networkLogView.columns().dataGrid().rootNode();

    assert.deepEqual(rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url()), [
      urlContentOverridden,
      urlHeaderAndContentOverridden,
    ]);
  });

  it('can apply filter - has-overrides:tent', async () => {
    const {urlHeaderAndContentOverridden, urlContentOverridden} = createOverrideRequests();

    const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    networkLogView = createNetworkLogView(filterBar);
    networkLogView.setTextFilterValue('has-overrides:tent');  // partial text

    renderElementIntoDOM(networkLogView);
    const rootNode = networkLogView.columns().dataGrid().rootNode();

    assert.deepEqual(rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url()), [
      urlContentOverridden,
      urlHeaderAndContentOverridden,
    ]);
  });

  it('excludes requests at the larger-than threshold', () => {
    for (const size of [99, 100, 101]) {
      createNetworkRequest(`https://example.com/${size}`, {target}).setTransferSize(size);
    }

    const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    networkLogView = createNetworkLogView(filterBar);
    networkLogView.setTextFilterValue('larger-than:100');
    renderElementIntoDOM(networkLogView);

    assert.deepEqual(networkLogView.flatNodesList().map(node => node.request()?.transferSize), [101]);
  });

  it('can apply filter - is:preloaded', async () => {
    const urlPreloaded = urlString`https://example.com/preloaded`;
    const urlNotPreloaded = urlString`https://example.com/not-preloaded`;

    const requestPreloaded = createNetworkRequest(urlPreloaded, {target});
    requestPreloaded.setIsLinkPreload(true);
    createNetworkRequest(urlNotPreloaded, {target});

    const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    networkLogView = createNetworkLogView(filterBar);
    networkLogView.setTextFilterValue('is:preloaded');

    renderElementIntoDOM(networkLogView);
    const rootNode = networkLogView.columns().dataGrid().rootNode();

    assert.deepEqual(rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url()), [
      urlPreloaded,
    ]);
  });

  it('can apply negated filter - -is:preloaded', async () => {
    const urlPreloaded = urlString`https://example.com/preloaded`;
    const urlNotPreloaded = urlString`https://example.com/not-preloaded`;

    const requestPreloaded = createNetworkRequest(urlPreloaded, {target});
    requestPreloaded.setIsLinkPreload(true);
    createNetworkRequest(urlNotPreloaded, {target});

    const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    networkLogView = createNetworkLogView(filterBar);
    networkLogView.setTextFilterValue('-is:preloaded');

    renderElementIntoDOM(networkLogView);
    const rootNode = networkLogView.columns().dataGrid().rootNode();

    assert.deepEqual(rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url()), [
      urlNotPreloaded,
    ]);
  });

  function createRequestsWithAndWithoutTestHeader() {
    const urlWithTestHeader = urlString`https://example.com/request-with-test-header`;
    const urlWithoutTestHeader = urlString`https://example.com/request-without-test-header`;

    const requestWithHeader = createNetworkRequest(urlWithTestHeader, {target});
    const requestWithoutHeader = createNetworkRequest(urlWithoutTestHeader, {target});

    requestWithHeader.requestHeaders = () => [{name: 'Accept-Language', value: 'US'}];
    requestWithoutHeader.requestHeaders = () => [{name: 'Cache-Control', value: 'public'}];

    return {
      urlWithTestHeader,
      urlWithoutTestHeader,
    };
  }

  it('filters requests with has-request-header', async () => {
    const {urlWithTestHeader} = createRequestsWithAndWithoutTestHeader();

    const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    networkLogView = createNetworkLogView(filterBar);
    networkLogView.setTextFilterValue('has-request-header:Accept-Language');

    renderElementIntoDOM(networkLogView);

    const rootNode = networkLogView.columns().dataGrid().rootNode();
    const visibleUrls = rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url());

    assert.deepEqual(visibleUrls, [urlWithTestHeader]);
  });

  it('does not match any request if header name is not present', async () => {
    createRequestsWithAndWithoutTestHeader();

    const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    networkLogView = createNetworkLogView(filterBar);
    networkLogView.setTextFilterValue('has-request-header:Nonexistent-Header');

    renderElementIntoDOM(networkLogView);

    const rootNode = networkLogView.columns().dataGrid().rootNode();
    const visibleUrls = rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url());

    assert.deepEqual(visibleUrls, []);
  });

  it('filters localized resource categories', async () => {
    // "simulate" other locale by stubbing out resource categories with a different text
    sinon.stub(Common.ResourceType.resourceCategories.Document, 'title')
        .returns(i18n.i18n.lockedString('<localized document>'));
    sinon.stub(Common.ResourceType.resourceCategories.XHR, 'title').returns(i18n.i18n.lockedString('<localized xhr>'));

    const documentRequest = createNetworkRequest('urlDocument', {finished: true});
    documentRequest.setResourceType(Common.ResourceType.resourceTypes.Document);
    const fetchRequest = createNetworkRequest('urlFetch', {finished: true});
    fetchRequest.setResourceType(Common.ResourceType.resourceTypes.Fetch);

    const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    networkLogView = createNetworkLogView(filterBar);

    renderElementIntoDOM(networkLogView);
    const rootNode = networkLogView.columns().dataGrid().rootNode();
    const shownRequestUrls = () => rootNode.children.map(
        n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url() as string | undefined);

    const setting = Common.Settings.Settings.instance().createSetting('network-resource-type-filters', {});
    setting.set({all: true});
    assert.deepEqual(shownRequestUrls(), ['urlDocument', 'urlFetch']);

    setting.set({[Common.ResourceType.resourceCategories.Document.name]: true});
    assert.deepEqual(shownRequestUrls(), ['urlDocument']);

    setting.set({[Common.ResourceType.resourceCategories.XHR.name]: true});
    assert.deepEqual(shownRequestUrls(), ['urlFetch']);
  });

  it('can apply substring filter on same-site domain', async () => {
    target.setInspectedURL(urlString`http://example.com`);
    const sameSiteRequest = createNetworkRequest(urlString`http://example.com/api/data`, {});
    const crossSiteRequest = createNetworkRequest(urlString`http://cross-site.com/api/data`, {});

    const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    networkLogView = createNetworkLogView(filterBar);
    networkLogView.setTextFilterValue('example.com');
    renderElementIntoDOM(networkLogView);
    const rootNode = networkLogView.columns().dataGrid().rootNode();

    const visibleUrls = rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url());
    assert.deepEqual(visibleUrls, [sameSiteRequest.url()]);
    assert.notInclude(visibleUrls, crossSiteRequest.url());
  });

  it('"Copy all" commands respects filters', async () => {
    createOverrideRequests();

    const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    networkLogView = createNetworkLogView(filterBar);
    renderElementIntoDOM(networkLogView);
    const copyText = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'copyText').resolves();

    // Set network filter
    networkLogView.setTextFilterValue('has-overrides:headers');

    // Get DataGrid
    const dataGrid = networkLogView.columns().dataGrid().element;
    assert.isDefined(dataGrid);
    // Select first element
    networkLogView.columns().dataGrid().rootNode().children[0].select();
    // Get context menu, clipboard section
    const contextMenu = getContextMenuForElement(dataGrid);
    const clipboardSection = contextMenu.clipboardSection();
    // Assert that there is only one entry (for 'Copy') in the clipboard section
    assert.deepEqual(['Copy'], getMenuItemLabels(clipboardSection));
    const copyItem = clipboardSection.items[0];
    // Use the 'Copy' sub-menu, get menu items from the footer section
    const footerSection = (copyItem as UI.ContextMenu.SubMenu).footerSection();

    const copyAllURLs = findMenuItemWithLabel(footerSection, 'Copy all listed URLs');
    assert.isDefined(copyAllURLs);
    contextMenu.invokeHandler(copyAllURLs.id());
    await expectCalled(copyText);
    sinon.assert.callCount(copyText, 1);
    assert.deepEqual(copyText.lastCall.args, [`https://url-header-overridden
https://url-header-and-content-overridden`]);
    copyText.resetHistory();

    const copyAllCurlCommands = findMenuItemWithLabel(
        footerSection, Host.Platform.isWin() ? 'Copy all listed as cURL (bash)' : 'Copy all listed as cURL');
    assert.isDefined(copyAllCurlCommands);
    contextMenu.invokeHandler(copyAllCurlCommands.id());
    await expectCalled(copyText);
    sinon.assert.callCount(copyText, 1);
    assert.deepEqual(copyText.lastCall.args, [`curl --url 'https://url-header-overridden' ;
curl --url 'https://url-header-and-content-overridden'`]);
    copyText.resetHistory();

    const copyAllFetchCall = findMenuItemWithLabel(footerSection, 'Copy all listed as fetch');
    assert.isDefined(copyAllFetchCall);
    contextMenu.invokeHandler(copyAllFetchCall.id());
    await expectCalled(copyText);
    sinon.assert.callCount(copyText, 1);
    assert.deepEqual(copyText.lastCall.args, [`fetch("https://url-header-overridden", {
  "body": null,
  "method": "GET",
  "mode": "cors",
  "credentials": "omit"
}); ;
fetch("https://url-header-and-content-overridden", {
  "body": null,
  "method": "GET",
  "mode": "cors",
  "credentials": "omit"
});`]);
    copyText.resetHistory();

    const copyAllPowerShell = findMenuItemWithLabel(footerSection, 'Copy all listed as PowerShell');
    assert.isDefined(copyAllPowerShell);
    contextMenu.invokeHandler(copyAllPowerShell.id());
    await expectCalled(copyText);
    sinon.assert.callCount(copyText, 1);
    assert.deepEqual(copyText.lastCall.args,
                     [`Invoke-WebRequest -UseBasicParsing -Uri "https://url-header-overridden";\r
Invoke-WebRequest -UseBasicParsing -Uri "https://url-header-and-content-overridden"`]);
    // Clear network filter
    networkLogView.setTextFilterValue('');
    copyText.resetHistory();

    contextMenu.invokeHandler(copyAllURLs.id());
    await expectCalled(copyText);
    sinon.assert.callCount(copyText, 1);
    assert.deepEqual(copyText.lastCall.args, [`https://url-not-overridden
https://url-header-overridden
https://url-content-overridden
https://url-header-and-content-overridden`]);
    copyText.resetHistory();

    contextMenu.invokeHandler(copyAllCurlCommands.id());
    await expectCalled(copyText);
    sinon.assert.callCount(copyText, 1);
    assert.deepEqual(copyText.lastCall.args, [`curl --url 'https://url-not-overridden' ;
curl --url 'https://url-header-overridden' ;
curl --url 'https://url-content-overridden' ;
curl --url 'https://url-header-and-content-overridden'`]);
    copyText.resetHistory();

    contextMenu.invokeHandler(copyAllFetchCall.id());
    await expectCalled(copyText);
    sinon.assert.callCount(copyText, 1);
    assert.deepEqual(copyText.lastCall.args, [`fetch("https://url-not-overridden", {
  "body": null,
  "method": "GET",
  "mode": "cors",
  "credentials": "omit"
}); ;
fetch("https://url-header-overridden", {
  "body": null,
  "method": "GET",
  "mode": "cors",
  "credentials": "omit"
}); ;
fetch("https://url-content-overridden", {
  "body": null,
  "method": "GET",
  "mode": "cors",
  "credentials": "omit"
}); ;
fetch("https://url-header-and-content-overridden", {
  "body": null,
  "method": "GET",
  "mode": "cors",
  "credentials": "omit"
});`]);
    copyText.resetHistory();

    contextMenu.invokeHandler(copyAllPowerShell.id());
    await expectCalled(copyText);
    sinon.assert.callCount(copyText, 1);
    assert.deepEqual(copyText.lastCall.args, [`Invoke-WebRequest -UseBasicParsing -Uri "https://url-not-overridden";\r
Invoke-WebRequest -UseBasicParsing -Uri "https://url-header-overridden";\r
Invoke-WebRequest -UseBasicParsing -Uri "https://url-content-overridden";\r
Invoke-WebRequest -UseBasicParsing -Uri "https://url-header-and-content-overridden"`]);
    copyText.resetHistory();
  });

  it('skips unknown columns without title in persistence setting', async () => {
    const columnSettings = Common.Settings.Settings.instance().createSetting('network-log-columns', {});
    columnSettings.set({
      '--this-does-not-exist-for-sure': {visible: false},
    });
    networkLogView = createNetworkLogView();
    const columns = networkLogView.columns().dataGrid().columns;
    assert.notExists(columns['--this-does-not-exist-for-sure']);
  });

  it('treats unknown columns with title and prefix in persistence setting as custom header', async () => {
    const columnSettings = Common.Settings.Settings.instance().createSetting('network-log-columns', {});
    // Custom request and response headers are prefixed with 'request-header-' and 'response-header-'
    // respectively, so this column should be treated as a custom header.
    const requestHeaderId = 'request-header-custom-request-header';
    const responseHeaderId = 'response-header-custom-response-header';
    const customRequestTitle = 'Custom-Request-Header';
    const customResponseTitle = 'Custom-Response-Header';
    columnSettings.set({
      [requestHeaderId]: {visible: false, title: customRequestTitle},
      [responseHeaderId]: {visible: false, title: customResponseTitle},
    });

    networkLogView = createNetworkLogView();
    const dataGrid = networkLogView.columns().dataGrid();
    const columns = dataGrid.columns;

    assert.exists(columns[requestHeaderId], 'Custom request header column should exist');
    assert.exists(columns[responseHeaderId], 'Custom response header column should exist');

    const contextMenuShow = sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
    const header = dataGrid.element.querySelector('thead');
    assert.exists(header);
    const event = new MouseEvent('contextmenu');
    sinon.stub(event, 'target').value(header);
    dataGrid.element.dispatchEvent(event);

    sinon.assert.calledOnce(contextMenuShow);
    const contextMenu = contextMenuShow.thisValues[0];

    const requestHeadersSubMenu = contextMenu.footerSection().items.find(
        (item: UI.ContextMenu.Item) => item.buildDescriptor().label === 'Request headers');
    assert.exists(requestHeadersSubMenu, '"Request headers" submenu should exist');
    assert.instanceOf(requestHeadersSubMenu, UI.ContextMenu.SubMenu);
    const customRequestHeaderItem = requestHeadersSubMenu.defaultSection().items.find(
        (item: UI.ContextMenu.Item) => item.buildDescriptor().label === customRequestTitle);
    assert.exists(customRequestHeaderItem, 'Custom request header item should be in the "Request headers" submenu');

    const responseHeadersSubMenu = contextMenu.footerSection().items.find(
        (item: UI.ContextMenu.Item) => item.buildDescriptor().label === 'Response headers');
    assert.exists(responseHeadersSubMenu, '"Response headers" submenu should exist');
    assert.instanceOf(responseHeadersSubMenu, UI.ContextMenu.SubMenu);
    const customResponseHeaderItem = responseHeadersSubMenu.defaultSection().items.find(
        (item: UI.ContextMenu.Item) => item.buildDescriptor().label === customResponseTitle);
    assert.exists(customResponseHeaderItem, 'Custom response header item should be in the "Response headers" submenu');
  });

  it('sorts requests by the value of a custom response header column', async () => {
    const columnSettings = Common.Settings.Settings.instance().createSetting('network-log-columns', {});
    columnSettings.set({
      'response-header-age': {visible: true, title: 'Age'},
    });

    const r1 = createNetworkRequest(urlString`https://a.com/`, {target});
    const r2 = createNetworkRequest(urlString`https://b.com/`, {target});
    const r3 = createNetworkRequest(urlString`https://c.com/`, {target});
    r1.responseHeaders = [{name: 'age', value: '30'}];
    r2.responseHeaders = [{name: 'age', value: '10'}];
    r3.responseHeaders = [{name: 'age', value: '20'}];

    networkLogView = createNetworkLogView();
    renderElementIntoDOM(networkLogView);
    const columns = networkLogView.columns();
    const dataGrid = columns.dataGrid();
    dataGrid.markColumnAsSortedBy('response-header-age', DataGrid.DataGrid.Order.Ascending);
    columns.sortByCurrentColumn();

    const rootNode = dataGrid.rootNode();
    assert.deepEqual(rootNode.children.map(n => (n as Network.NetworkDataGridNode.NetworkNode).request()?.url()),
                     [urlString`https://b.com/`, urlString`https://c.com/`, urlString`https://a.com/`]);
  });

  describe('Request blocking and throttling', () => {
    beforeEach(() => {
      Common.Settings.Settings.instance().createSetting('network-blocked-urls', []).set([]);
      SDK.NetworkManager.MultitargetNetworkManager.instance();
    });
    async function invokeMenuItem(menu: string, action: string): Promise<void> {
      const {networkLogView} = createEnvironment();
      createNetworkRequest('http://foo.com/bar', {target});
      await doubleRaf();
      networkLogView.columns().dataGrid().rootNode().children[0].select();
      const contextMenu = getContextMenuForElement(networkLogView.columns().dataGrid().element);
      const subMenu = findMenuItemWithLabel(contextMenu.debugSection(), menu);
      assert.instanceOf(subMenu, UI.ContextMenu.SubMenu);
      const item = findMenuItemWithLabel(subMenu.debugSection(), action);
      assert.exists(item);
      contextMenu.invokeHandler(item.id());
    }

    it('can block a request URL', async () => {
      const showView = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView');
      await invokeMenuItem('Block requests', 'Block request URL');
      assert.isTrue(SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions.conditionsEnabled);
      const conditions = SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions.conditions.toArray();
      assert.lengthOf(conditions, 1);
      assert.strictEqual(conditions[0].constructorString, '*://foo.com/bar');
      assert.strictEqual(conditions[0].conditions, SDK.NetworkManager.BlockingConditions);
      sinon.assert.calledOnceWithExactly(showView, 'network.blocked-urls');
    });

    it('can unblock a request URL', async () => {
      const showView = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView');
      const conditions = SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions;
      conditions.add(SDK.NetworkManager.RequestCondition.createFromSetting({url: '*://foo.com/bar', enabled: true},
                                                                           Common.Settings.Settings.instance()));
      await invokeMenuItem('Block requests', 'Unblock *://foo.com/bar');
      assert.strictEqual(conditions.count, 0);
      sinon.assert.calledOnceWithExactly(showView, 'network.blocked-urls');
    });

    it('can block a request domain', async () => {
      const showView = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView');
      await invokeMenuItem('Block requests', 'Block request domain');
      assert.isTrue(SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions.conditionsEnabled);
      const conditions = SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions.conditions.toArray();
      assert.lengthOf(conditions, 1);
      assert.strictEqual(conditions[0].constructorString, '*://foo.com');
      assert.strictEqual(conditions[0].conditions, SDK.NetworkManager.BlockingConditions);
      sinon.assert.calledOnceWithExactly(showView, 'network.blocked-urls');
    });

    it('can unblock a request domain', async () => {
      const showView = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView');
      const conditions = SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions;
      conditions.add(SDK.NetworkManager.RequestCondition.createFromSetting({url: '*://foo.com', enabled: true},
                                                                           Common.Settings.Settings.instance()));
      await invokeMenuItem('Block requests', 'Unblock *://foo.com');
      assert.strictEqual(conditions.count, 0);
      sinon.assert.calledOnceWithExactly(showView, 'network.blocked-urls');
    });

    it('can throttle a request URL', async () => {
      const showView = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView');
      await invokeMenuItem('Throttle requests', 'Throttle request URL');
      assert.isTrue(SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions.conditionsEnabled);
      const conditions = SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions.conditions.toArray();
      assert.lengthOf(conditions, 1);
      assert.strictEqual(conditions[0].constructorString, '*://foo.com/bar');
      assert.strictEqual(conditions[0].conditions, SDK.NetworkManager.Slow3GConditions);
      sinon.assert.calledOnceWithExactly(showView, 'network.blocked-urls');
    });

    it('can unthrottle a request URL', async () => {
      const showView = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView');
      const conditions = SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions;
      conditions.add(SDK.NetworkManager.RequestCondition.create(
          SDK.NetworkManager.RequestURLPattern.create(
              '*://foo.com/bar' as SDK.NetworkManager.URLPatternConstructorString) as
              SDK.NetworkManager.RequestURLPattern,
          SDK.NetworkManager.Slow3GConditions));
      await invokeMenuItem('Throttle requests', 'Stop throttling *://foo.com/bar');
      assert.strictEqual(conditions.count, 0);
      sinon.assert.calledOnceWithExactly(showView, 'network.blocked-urls');
    });

    it('can change from blocking to throttling', async () => {
      const showView = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView');
      SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions.add(
          SDK.NetworkManager.RequestCondition.createFromSetting({url: '*://foo.com/bar', enabled: true},
                                                                Common.Settings.Settings.instance()));
      await invokeMenuItem('Throttle requests', 'Throttle request URL');
      assert.isTrue(SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions.conditionsEnabled);
      const conditions = SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions.conditions.toArray();
      assert.lengthOf(conditions, 1);
      assert.strictEqual(conditions[0].constructorString, '*://foo.com/bar');
      assert.strictEqual(conditions[0].conditions, SDK.NetworkManager.Slow3GConditions);
      sinon.assert.calledOnceWithExactly(showView, 'network.blocked-urls');
    });

    it('can change from throttling to blocking', async () => {
      const showView = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView');
      SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions.add(
          SDK.NetworkManager.RequestCondition.create(
              SDK.NetworkManager.RequestURLPattern.create(
                  '*://foo.com/bar' as SDK.NetworkManager.URLPatternConstructorString) as
                  SDK.NetworkManager.RequestURLPattern,
              SDK.NetworkManager.Slow3GConditions));
      await invokeMenuItem('Block requests', 'Block request URL');
      assert.isTrue(SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions.conditionsEnabled);
      const conditions = SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions.conditions.toArray();
      assert.lengthOf(conditions, 1);
      assert.strictEqual(conditions[0].constructorString, '*://foo.com/bar');
      assert.strictEqual(conditions[0].conditions, SDK.NetworkManager.BlockingConditions);
      sinon.assert.calledOnceWithExactly(showView, 'network.blocked-urls');
    });
  });

  it('displays throttled requests correctly', async () => {
    connection.setSuccessHandler('Network.setBlockedURLs', () => ({}));
    connection.setSuccessHandler('Network.overrideNetworkState', () => ({}));
    connection.setSuccessHandler(
        'Network.emulateNetworkConditionsByRule',
        params => params.matchedNetworkConditions.length > 0 ? {ruleIds: [ruleId]} : {ruleIds: []});

    SDK.NetworkManager.MultitargetNetworkManager.instance();
    networkLogView = createNetworkLogView();
    renderElementIntoDOM(networkLogView, {includeCommonStyles: true, width: 400, height: 100});
    networkLogView.columns().switchViewMode(true);
    networkLogView.setRecording(true);
    const ruleId = 'rule-id';

    SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions.conditionsEnabled = true;
    SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions.add(
        SDK.NetworkManager.RequestCondition.create(
            SDK.NetworkManager.RequestURLPattern.create(
                'http://localhost:*' as SDK.NetworkManager.URLPatternConstructorString) as
                SDK.NetworkManager.RequestURLPattern,
            SDK.NetworkManager.Slow3GConditions));
    await SDK.NetworkManager.MultitargetNetworkManager.instance().requestConditions.conditionsAppliedForTest();

    const request = createNetworkRequest(urlString`http://localhost`, {finished: true});
    request.timing = {
      requestTime: 0,
      proxyStart: 0,
      proxyEnd: 0,
      dnsStart: 0,
      dnsEnd: 0,
      connectStart: 0,
      connectEnd: 0,
      sslStart: 0,
      sslEnd: 0,
      workerStart: 0,
      workerReady: 0,
      workerFetchStart: 0,
      workerRespondWithSettled: 0,
      sendStart: 0,
      sendEnd: 10,
      pushStart: 0,
      pushEnd: 0,
      receiveHeadersStart: 0,
      receiveHeadersEnd: 0,
    };
    request.endTime = 100;
    request.addExtraRequestInfo({
      blockedRequestCookies: [],
      includedRequestCookies: [],
      requestHeaders: [],
      connectTiming: {requestTime: 0},
      appliedNetworkConditionsId: ruleId,
    });
    const networkManager = SDK.NetworkManager.NetworkManager.forRequest(request);
    assert.exists(networkManager);
    networkLog.modelAdded(networkManager);
    networkManager.dispatchEventToListeners(SDK.NetworkManager.Events.LoadingFinished, request);
    networkLogView.columns().dataGrid().updateInstantly();

    await assertScreenshot('network-log/throttled-request.png');

    await doubleRaf();
    const icons = Array.from(networkLogView.element.querySelectorAll('devtools-icon'));
    assert.deepEqual(icons.map(e => e.title), ['Other (throttled to 3G)', 'Request was throttled (3G)']);

    const appliedConditions = SDK.NetworkManager.MultitargetNetworkManager.instance().appliedRequestConditions(request);
    assert.exists(appliedConditions);
    const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal');
    icons[1].click();
    sinon.assert.calledOnceWithExactly(revealStub, appliedConditions, false);
  });

  it('renders large request rows with subtitles, an error row and a pending row', async () => {
    Common.Settings.Settings.instance().createSetting('network-log-large-rows', false).set(true);
    networkLogView = createNetworkLogView();
    renderElementIntoDOM(networkLogView, {includeCommonStyles: true, width: 600, height: 200});
    networkLogView.columns().switchViewMode(true);
    networkLogView.setRecording(true);

    const finishedRequest = createNetworkRequest(urlString`http://localhost/path/index.html`, {finished: true});
    finishedRequest.setResourceType(Common.ResourceType.resourceTypes.Document);
    finishedRequest.mimeType = 'text/html';
    finishedRequest.statusCode = 200;
    finishedRequest.statusText = 'OK';
    finishedRequest.setIssueTime(1, 1);
    finishedRequest.responseReceivedTime = 2;
    finishedRequest.endTime = 3;
    finishedRequest.resourceSize = 5678;
    finishedRequest.setTransferSize(1234);

    const failedRequest = createNetworkRequest(urlString`http://localhost/path/missing.js`, {finished: true});
    failedRequest.setResourceType(Common.ResourceType.resourceTypes.Script);
    failedRequest.statusCode = 404;
    failedRequest.setIssueTime(1, 1);
    failedRequest.responseReceivedTime = 2;
    failedRequest.endTime = 3;

    const cachedRequest = createNetworkRequest(urlString`http://localhost/path/cached.css`, {finished: true});
    cachedRequest.setResourceType(Common.ResourceType.resourceTypes.Stylesheet);
    cachedRequest.statusCode = 200;
    cachedRequest.setFromMemoryCache();
    cachedRequest.resourceSize = 100;

    const pendingRequest = createNetworkRequest(urlString`http://localhost/path/pending.json`, {});

    const networkManager = SDK.NetworkManager.NetworkManager.forRequest(finishedRequest);
    assert.exists(networkManager);
    networkLog.modelAdded(networkManager);
    for (const request of [finishedRequest, failedRequest, cachedRequest]) {
      networkManager.dispatchEventToListeners(SDK.NetworkManager.Events.LoadingFinished, request);
    }
    networkManager.dispatchEventToListeners(SDK.NetworkManager.Events.RequestUpdated, pendingRequest);
    networkLogView.columns().dataGrid().updateInstantly();

    await doubleRaf();
    await raf();
    networkLogView.columns().dataGrid().updateInstantly();

    const rows = networkLogView.element.querySelectorAll('tr[data-network-request-id]');
    assert.lengthOf(rows, 4);
    assert.lengthOf(networkLogView.element.querySelectorAll('tr.network-error-row'), 1);

    await assertScreenshot('network-log/large-request-rows.png');
  });

  it('preserves selection when a WebSocket frame is received', async () => {
    const {rootNode, networkLogView} = createEnvironment();

    const request = createWebSocketRequest('ws://localhost:8880/echo');

    await doubleRaf();

    const dataGrid = networkLogView.columns().dataGrid();
    const node = rootNode.children.find(n => (n as Network.NetworkDataGridNode.NetworkNode).request() === request);
    assert.exists(node);

    node.select();
    assert.strictEqual(dataGrid.selectedNode, node);

    dispatchEvent(target, 'Network.webSocketFrameReceived', {
      requestId: request.requestId(),
      timestamp: 0,
      response: {
        opcode: 1,
        mask: false,
        payloadData: 'test',
      },
    } as unknown as Protocol.Network.WebSocketFrameReceivedEvent);

    await doubleRaf();

    assert.strictEqual(dataGrid.selectedNode, node);
  });

  it('reveals the linked request when pressing Enter or Space on a focused reveal link', async () => {
    const initiatorRequest = createNetworkRequest(urlString`https://example.com/api`, {target});
    const preflightRequest = createNetworkRequest(urlString`https://example.com/api`, {target});
    preflightRequest.setPreflightInitiatorRequest(initiatorRequest);
    sinon.stub(preflightRequest, 'initiator').returns({
      type: Protocol.Network.InitiatorType.Preflight,
    });

    networkLogView = createNetworkLogView();
    renderElementIntoDOM(networkLogView, {includeCommonStyles: true, width: 600, height: 200});
    networkLogView.columns().switchViewMode(true);
    await UI.Widget.Widget.allUpdatesComplete;
    const dataGrid = networkLogView.columns().dataGrid();
    dataGrid.updateInstantly();
    const rootNode = dataGrid.rootNode();

    const preflightNode =
        rootNode.children.find(n => (n as Network.NetworkDataGridNode.NetworkNode).request() === preflightRequest);
    assert.exists(preflightNode);
    preflightNode.select();

    dataGrid.element.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true}));
    const link = preflightNode.element().querySelector('button.devtools-link');
    assert.instanceOf(link, HTMLButtonElement);
    assert.strictEqual(document.activeElement, link);

    const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal');
    const requestActivatedSpy = sinon.spy();
    networkLogView.addEventListener(Network.NetworkDataGridNode.Events.RequestActivated, requestActivatedSpy);

    link.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true}));
    sinon.assert.calledOnceWithExactly(revealStub, initiatorRequest, false);
    sinon.assert.notCalled(requestActivatedSpy);

    revealStub.resetHistory();
    link.dispatchEvent(new KeyboardEvent('keydown', {key: ' ', bubbles: true, cancelable: true}));
    sinon.assert.calledOnceWithExactly(revealStub, initiatorRequest, false);
    sinon.assert.notCalled(requestActivatedSpy);
  });

  describe('domain filter', () => {
    async function domainSuggestions(domain: string): Promise<string[]> {
      const setSuggestionProviderSpy = sinon.spy(UI.FilterBar.TextFilterUI.prototype, 'setSuggestionProvider');
      const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
      networkLogView = createNetworkLogView(filterBar);
      sinon.assert.calledOnce(setSuggestionProviderSpy);
      const suggestionProvider = setSuggestionProviderSpy.firstCall.args[0];
      setSuggestionProviderSpy.restore();
      createNetworkRequest(`https://${domain}/`, {target});
      const suggestions = await suggestionProvider('', 'domain:');
      return suggestions.map(suggestion => suggestion.text);
    }

    function matchDomains(filterValue: string, domains: string[]): Array<{domain: string, matches: boolean}> {
      const requests = domains.map(domain => createNetworkRequest(`https://${domain}/`, {target}));
      const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
      networkLogView = createNetworkLogView(filterBar);
      networkLogView.setTextFilterValue(`domain:${filterValue}`);
      renderElementIntoDOM(networkLogView);
      const visibleRequests = new Set(networkLogView.flatNodesList().map(node => node.request()));
      return requests.map((request, index) => ({
                            domain: domains[index],
                            matches: visibleRequests.has(request),
                          }));
    }

    it('computes domain filter suggestions with wildcard subdomains', async () => {
      assert.deepEqual(await domainSuggestions('foo.bar.com'), [
        'domain:*.bar.com',
        'domain:*.com',
        'domain:foo.bar.com',
      ]);
    });

    it('computes domain filter suggestions for a single-label host', async () => {
      assert.deepEqual(await domainSuggestions('thumbnails'), [
        'domain:thumbnails',
      ]);
    });

    it('filters requests by exact domain without wildcards', () => {
      assert.deepEqual(matchDomains('bar.com', ['foo.bar.com', 'bar.com', 'com']), [
        {domain: 'foo.bar.com', matches: false},
        {domain: 'bar.com', matches: true},
        {domain: 'com', matches: false},
      ]);
    });

    it('filters requests by leading subdomain wildcard', () => {
      assert.deepEqual(matchDomains('*.bar.com', ['foo.bar.com', 'bar.com']), [
        {domain: 'foo.bar.com', matches: true},
        {domain: 'bar.com', matches: false},
      ]);
    });

    it('filters requests by multiple wildcards', () => {
      assert.deepEqual(matchDomains('*.bar.*', ['foo.bar.com', 'baz.bar.org', 'bar.foo.net']), [
        {domain: 'foo.bar.com', matches: true},
        {domain: 'baz.bar.org', matches: true},
        {domain: 'bar.foo.net', matches: false},
      ]);
    });
  });
});

describe('Edit and resend as fetch', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let target: SDK.Target.Target;
  let networkLogView: Network.NetworkLogView.NetworkLogView;
  let connection: MockCDPConnection;

  beforeEach(() => {
    connection = new MockCDPConnection();
    connection.setSuccessHandler('Debugger.enable', () => ({} as Protocol.Debugger.EnableResponse));
    connection.setSuccessHandler('Storage.getStorageKey', () => ({} as Protocol.Storage.GetStorageKeyResponse));
    registerNoopActions(['network.toggle-recording', 'inspector-main.reload']);

    sinon.stub(UI.ShortcutRegistry.ShortcutRegistry, 'instance').returns({
      shortcutTitleForAction: () => {},
      shortcutsForAction: () => [],
    } as unknown as UI.ShortcutRegistry.ShortcutRegistry);

    const tabTarget = createTarget({type: SDK.Target.Type.TAB, connection});
    createTarget({parentTarget: tabTarget, subtype: 'prerender'});
    target = createTarget({parentTarget: tabTarget});
  });

  afterEach(async () => {
    if (networkLogView) {
      networkLogView.detach();
    }
    for (const target of SDK.TargetManager.TargetManager.instance().targets()) {
      target.dispose('afterEach');
    }
    await raf();
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();
  });

  function createRequest(url: string): SDK.NetworkRequest.NetworkRequest {
    const networkManager = target.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);
    let request: SDK.NetworkRequest.NetworkRequest|undefined;
    const onRequestStarted = (event: Common.EventTarget.EventTargetEvent<SDK.NetworkManager.RequestStartedEvent>) => {
      request = event.data.request;
    };
    networkManager.addEventListener(SDK.NetworkManager.Events.RequestStarted, onRequestStarted);
    dispatchEvent(target, 'Network.requestWillBeSent',
                  {requestId: `resendTest${Date.now()}`, loaderId: 'loaderId', request: {url}} as unknown as
                      Protocol.Network.RequestWillBeSentEvent);
    networkManager.removeEventListener(SDK.NetworkManager.Events.RequestStarted, onRequestStarted);
    assert.exists(request);
    request.requestMethod = 'GET';
    request.setResourceType(Common.ResourceType.resourceTypes.Fetch);
    return request;
  }

  function createNetworkLogViewForTest(): Network.NetworkLogView.NetworkLogView {
    const filterBar = new UI.FilterBar.FilterBar('network-test');
    return new Network.NetworkLogView.NetworkLogView(
        filterBar, () => document.createElement('devtools-progress'),
        Common.Settings.Settings.instance().createSetting('network-log-large-rows', false));
  }

  it('context menu shows \'Edit and resend as fetch\' for eligible requests', () => {
    networkLogView = createNetworkLogViewForTest();
    const request = createRequest('https://example.com/api');

    const event = new Event('contextmenu');
    sinon.stub(event, 'target').value(document);
    const contextMenu = new UI.ContextMenu.ContextMenu(event);

    networkLogView.handleContextMenuForRequest(contextMenu, request);

    const item = findMenuItemWithLabel(contextMenu.debugSection(), 'Edit and resend as fetch');
    assert.exists(item);
  });

  it('Copy as fetch filters headers using the forbidden-header rules', async () => {
    networkLogView = createNetworkLogViewForTest();
    const request = createRequest('https://example.com/api');
    request.setRequestHeaders([
      {name: 'Sec-Fetch-Mode', value: 'cors'},
      {name: 'X-HTTP-Method', value: 'TRACE'},
      {name: 'X-HTTP-Method-Override', value: 'PATCH'},
      {name: 'X-Custom', value: 'value'},
      {name: 'User-Agent', value: 'custom'},
    ]);
    const copyText = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'copyText').resolves();

    const event = new Event('contextmenu');
    sinon.stub(event, 'target').value(document);
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    networkLogView.handleContextMenuForRequest(contextMenu, request);

    const copyMenu = contextMenu.clipboardSection().items[0] as UI.ContextMenu.SubMenu;
    const item = findMenuItemWithLabel(copyMenu.defaultSection(), 'Copy as fetch');
    assert.exists(item);
    contextMenu.invokeHandler(item.id());
    await expectCalled(copyText);

    const fetchCall = copyText.lastCall.args[0] as string;
    assert.notInclude(fetchCall, 'sec-fetch-mode');
    assert.notInclude(fetchCall, 'x-http-method": "TRACE');
    assert.notInclude(fetchCall, 'user-agent');
    assert.include(fetchCall, 'x-http-method-override": "PATCH');
    assert.include(fetchCall, 'x-custom": "value');
  });

  it('resendFromConsole generates fetch with await prefix', async () => {
    networkLogView = createNetworkLogViewForTest();
    const request = createRequest('https://example.com/data');
    request.setRequestHeaders([{name: 'Host', value: 'example.com'}]);

    // Stub InspectorView and ViewManager to avoid real UI interaction
    sinon.stub(UI.InspectorView.InspectorView.instance(), 'showDrawer');
    const fakeWidget = {insertIntoPrompt: sinon.stub()};
    const fakeView = {widget: sinon.stub().resolves(fakeWidget)};
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'view').returns(fakeView as unknown as UI.View.View);

    // Trigger via context menu
    const event = new Event('contextmenu');
    sinon.stub(event, 'target').value(document);
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    networkLogView.handleContextMenuForRequest(contextMenu, request);

    const item = findMenuItemWithLabel(contextMenu.debugSection(), 'Edit and resend as fetch');
    assert.exists(item);
    const insertedIntoPrompt = expectCalled(fakeWidget.insertIntoPrompt);
    contextMenu.invokeHandler(item.id());

    await insertedIntoPrompt;

    sinon.assert.calledOnce(fakeWidget.insertIntoPrompt);
    const injected = fakeWidget.insertIntoPrompt.firstCall.args[0] as string;
    assert.isTrue(injected.includes('await fetch('), 'should include await fetch(');
    assert.isFalse(injected.includes('await await'), 'should not contain double await');
    assert.include(injected, '// "host": "example.com"', 'should comment forbidden headers');
  });

  it('resendFromConsole logs console message with affectedResources', async () => {
    networkLogView = createNetworkLogViewForTest();
    const request = createRequest('https://example.com/api/data');

    // Stub InspectorView and ViewManager
    sinon.stub(UI.InspectorView.InspectorView.instance(), 'showDrawer');
    const fakeWidget = {insertIntoPrompt: sinon.stub()};
    const fakeView = {widget: sinon.stub().resolves(fakeWidget)};
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'view').returns(fakeView as unknown as UI.View.View);

    // Spy on console model
    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    const addMessageSpy = sinon.spy(consoleModel, 'addMessage');

    // Trigger via context menu
    const event = new Event('contextmenu');
    sinon.stub(event, 'target').value(document);
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    networkLogView.handleContextMenuForRequest(contextMenu, request);

    const item = findMenuItemWithLabel(contextMenu.debugSection(), 'Edit and resend as fetch');
    assert.exists(item);
    const insertedIntoPrompt = expectCalled(fakeWidget.insertIntoPrompt);
    contextMenu.invokeHandler(item.id());

    await insertedIntoPrompt;

    sinon.assert.calledOnce(addMessageSpy);
    const message = addMessageSpy.firstCall.args[0];
    assert.exists(message.getAffectedResources());
    assert.strictEqual(message.getAffectedResources()?.requestId, request.requestId());
    assert.include(message.messageText, 'GET');
  });

  it('resendFromConsole clears stackTrace/url from associated message', async () => {
    networkLogView = createNetworkLogViewForTest();
    const request = createRequest('https://example.com/api/data');

    // Stub InspectorView and ViewManager
    sinon.stub(UI.InspectorView.InspectorView.instance(), 'showDrawer');
    const fakeWidget = {insertIntoPrompt: sinon.stub()};
    const fakeView = {widget: sinon.stub().resolves(fakeWidget)};
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'view').returns(fakeView as unknown as UI.View.View);

    // Spy on console model
    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    const addMessageSpy = sinon.spy(consoleModel, 'addMessage');

    // Trigger via context menu
    const event = new Event('contextmenu');
    sinon.stub(event, 'target').value(document);
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    networkLogView.handleContextMenuForRequest(contextMenu, request);

    const item = findMenuItemWithLabel(contextMenu.debugSection(), 'Edit and resend as fetch');
    assert.exists(item);
    const insertedIntoPrompt = expectCalled(fakeWidget.insertIntoPrompt);
    contextMenu.invokeHandler(item.id());

    await insertedIntoPrompt;

    sinon.assert.calledOnce(addMessageSpy);
    const message = addMessageSpy.firstCall.args[0];
    assert.isUndefined(message.url);
    assert.strictEqual(message.line, 0);
    assert.strictEqual(message.column, 0);
    assert.isUndefined(message.stackTrace);
  });
});

describe('NetworkLogView placeholder', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  const START_RECORDING_ID = 'network.toggle-recording';
  const RELOAD_ID = 'inspector-main.reload';

  beforeEach(() => {
    registerActions([
      {
        actionId: START_RECORDING_ID,
        category: UI.ActionRegistration.ActionCategory.NETWORK,
        title: () => 'mock' as Platform.UIString.LocalizedString,
        toggleable: true,
      },
      {
        actionId: RELOAD_ID,
        category: UI.ActionRegistration.ActionCategory.NETWORK,
        title: () => 'mock' as Platform.UIString.LocalizedString,
        toggleable: true,
      },
    ]);
    sinon.stub(UI.ShortcutRegistry.ShortcutRegistry, 'instance').returns({
      shortcutTitleForAction: () => 'Ctrl',
      shortcutsForAction: () => [new UI.KeyboardShortcut.KeyboardShortcut(
          [{key: UI.KeyboardShortcut.Keys.Ctrl.code, name: 'Ctrl'}], '', UI.KeyboardShortcut.Type.DEFAULT_SHORTCUT)],
    } as unknown as UI.ShortcutRegistry.ShortcutRegistry);
  });

  it('shows instruction to start recording', async () => {
    const networkLogView = createNetworkLogView();
    renderElementIntoDOM(networkLogView);
    await networkLogView.updateComplete;
    testPlaceholderText(
        networkLogView, 'No network activity recorded',
        'Record network log to display network activity by using the \"Start recording\" button or by pressing Ctrl');
    testPlaceholderButton(networkLogView, 'Start recording', START_RECORDING_ID);
  });

  it('shows placeholder with instruction to reload page if already recording', async () => {
    const networkLogView = createNetworkLogView();
    renderElementIntoDOM(networkLogView);
    networkLogView.setRecording(true);
    await networkLogView.updateComplete;

    testPlaceholderText(networkLogView, 'Currently recording network activity',
                        'Perform a request or reload the page by using the \"Reload page\" button or by pressing Ctrl');
    testPlaceholderButton(networkLogView, 'Reload page', RELOAD_ID);
  });

  it('hides placeholder when requests are recorded and shows it again on reset', async () => {
    const networkLogView = createNetworkLogView();
    renderElementIntoDOM(networkLogView);
    await networkLogView.updateComplete;

    assert.isNotNull(networkLogView.element.querySelector('.network-status-pane'));

    const request = createNetworkRequest({requestId: 'req1', url: 'https://example.com/'});
    const requestsStub = sinon.stub(Logs.NetworkLog.NetworkLog.instance(), 'requests').returns([request]);
    Logs.NetworkLog.NetworkLog.instance().dispatchEventToListeners(Logs.NetworkLog.Events.RequestAdded, {request});
    await doubleRaf();
    await networkLogView.updateComplete;

    assert.isNull(networkLogView.element.querySelector('.network-status-pane'));

    requestsStub.returns([]);
    Logs.NetworkLog.NetworkLog.instance().dispatchEventToListeners(Logs.NetworkLog.Events.Reset,
                                                                   {clearIfPreserved: true});
    await doubleRaf();
    await networkLogView.updateComplete;

    assert.isNotNull(networkLogView.element.querySelector('.network-status-pane'));
    networkLogView.detach();
  });
});

describe('NetworkLogView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupActionRegistry();
  it('renders when actions aren\'t registered', async () => {
    sinon.stub(UI.ShortcutRegistry.ShortcutRegistry, 'instance').returns({
      shortcutTitleForAction: () => 'Ctrl',
      shortcutsForAction: () => [new UI.KeyboardShortcut.KeyboardShortcut(
          [{key: UI.KeyboardShortcut.Keys.Ctrl.code, name: 'Ctrl'}], '', UI.KeyboardShortcut.Type.DEFAULT_SHORTCUT)],
    } as unknown as UI.ShortcutRegistry.ShortcutRegistry);
    try {
      createNetworkLogView();
    } catch {
      assert.fail('Creating the network view without registering the actions shouldn\'t fail.');
    }
  });

  it('shows Debug with AI item in context menu when the flag is on', () => {
    registerActions([{
      actionId: 'drjones.network-panel-context',
      title: () => 'Debug with AI' as Platform.UIString.LocalizedString,
      category: UI.ActionRegistration.ActionCategory.GLOBAL,
    }]);

    const filterBar = new UI.FilterBar.FilterBar('network-test');
    const setting = Common.Settings.Settings.instance().createSetting('network-log-large-rows', false);
    const networkLogView = new Network.NetworkLogView.NetworkLogView(
        filterBar, () => document.createElement('devtools-progress'), setting);
    const request = createNetworkRequest({url: 'https://www.example.com/script.js'});

    const event = new Event('contextmenu');
    sinon.stub(event, 'target').value(document);
    const contextMenu = new UI.ContextMenu.ContextMenu(event);

    networkLogView.handleContextMenuForRequest(contextMenu, request);

    const debugWithAiItem = contextMenu.buildDescriptor().subItems?.find(item => item.label === 'Debug with AI');
    assert.exists(debugWithAiItem);
    assert.isUndefined(debugWithAiItem.subItems);
    assert.strictEqual(UI.Context.Context.instance().flavor(SDK.NetworkRequest.NetworkRequest), request);
  });

  it('shows Clear Console and Network in the request context menu when registered', () => {
    registerActions([{
      actionId: 'main.clear-console-and-network',
      title: () => 'Clear Console and Network' as Platform.UIString.LocalizedString,
      category: UI.ActionRegistration.ActionCategory.GLOBAL,
    }]);
    const action = UI.ActionRegistry.ActionRegistry.instance().getAction('main.clear-console-and-network');
    const executeStub = sinon.stub(action, 'execute').resolves(true);

    const networkLogView = createNetworkLogView(new UI.FilterBar.FilterBar('network-test'));
    const request = createNetworkRequest({url: 'https://www.example.com/script.js'});

    const event = new Event('contextmenu');
    sinon.stub(event, 'target').value(document);
    const contextMenu = new UI.ContextMenu.ContextMenu(event);

    networkLogView.handleContextMenuForRequest(contextMenu, request);

    const item = findMenuItemWithLabel(contextMenu.editSection(), 'Clear Console and Network');
    assert.exists(item);
    assert.strictEqual(item.buildDescriptor().jslogContext, 'main.clear-console-and-network');
    contextMenu.invokeHandler(item.id());
    sinon.assert.calledOnce(executeStub);
  });

  it('configures visual logging for preloaded column in header context menu', () => {
    SDK.NetworkManager.MultitargetNetworkManager.instance();
    const networkLogView = createNetworkLogView(new UI.FilterBar.FilterBar('network-test'));
    renderElementIntoDOM(networkLogView);

    const nameHeaderCell = networkLogView.columns().dataGrid().element.querySelector('th.name-column');
    assert.instanceOf(nameHeaderCell, HTMLTableCellElement);
    const contextMenu = getContextMenuForElement(nameHeaderCell);
    const preloadedItem = contextMenu.buildDescriptor().subItems?.find(item => item.jslogContext === 'is-preloaded');
    assert.exists(preloadedItem);
  });

  it('dispatches RequestSelected with null when reset', () => {
    const networkLogView = createNetworkLogView();
    const dispatchEventSpy = sinon.spy(networkLogView, 'dispatchEventToListeners');

    Logs.NetworkLog.NetworkLog.instance().dispatchEventToListeners(Logs.NetworkLog.Events.Reset,
                                                                   {clearIfPreserved: false});

    const call =
        dispatchEventSpy.getCalls().find(c => c.args[0] === Network.NetworkDataGridNode.Events.RequestSelected);
    assert.exists(call);
    assert.isNull(call.args[1]);
  });

  it('toggles no-node-selected class on container when updateNodeSelectedClass is called', async () => {
    const view = sinon.spy(Network.NetworkLogView.DEFAULT_VIEW);
    const filterBar = new UI.FilterBar.FilterBar('network-test');
    const networkLogView = new Network.NetworkLogView.NetworkLogView(
        filterBar, () => document.createElement('devtools-progress'),
        Common.Settings.Settings.instance().createSetting('network-log-large-rows', false), view);
    await networkLogView.updateComplete;
    assert.isFalse(view.lastCall.args[0].isNodeSelected);
    assert.isTrue(networkLogView.element.classList.contains('no-node-selected'));

    networkLogView.updateNodeSelectedClass(true);
    await networkLogView.updateComplete;
    assert.isTrue(view.lastCall.args[0].isNodeSelected);
    assert.isFalse(networkLogView.element.classList.contains('no-node-selected'));

    networkLogView.updateNodeSelectedClass(false);
    await networkLogView.updateComplete;
    assert.isFalse(view.lastCall.args[0].isNodeSelected);
    assert.isTrue(networkLogView.element.classList.contains('no-node-selected'));
  });
});

describe('NetworkLogView calculator boundaries', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  const env = setupGlobalTestUniverseHooks();
  setupActionRegistry();
  let connection: MockCDPConnection;
  let target: SDK.Target.Target;
  let networkLogView: Network.NetworkLogView.NetworkLogView;

  beforeEach(() => {
    registerNoopActions(['network.toggle-recording', 'inspector-main.reload']);
    connection = new MockCDPConnection();
    target = env.universe.createTarget({connection});
  });

  afterEach(() => {
    networkLogView?.detach();
    for (const existingTarget of SDK.TargetManager.TargetManager.instance().targets()) {
      existingTarget.dispose('afterEach');
    }
  });

  it('updates calculator boundaries for both visible and filtered requests', async () => {
    const filterBar = new UI.FilterBar.FilterBar('network-panel', true);
    networkLogView = createNetworkLogView(filterBar);
    renderElementIntoDOM(networkLogView);

    const xhrCategoryTitle = Common.ResourceType.resourceTypes.XHR.category().title();
    const xhrFilterButton = filterBar.element.querySelector(
        `.filter-bitset-filter [role="option"][title="${xhrCategoryTitle}"]`,
    );
    assert.instanceOf(xhrFilterButton, HTMLElement);
    assert.strictEqual(xhrFilterButton.getAttribute('aria-selected'), 'false');
    dispatchClickEvent(xhrFilterButton);
    assert.strictEqual(xhrFilterButton.getAttribute('aria-selected'), 'true');

    assert.strictEqual(networkLogView.calculator().minimumBoundary(), -1);
    assert.strictEqual(networkLogView.calculator().maximumBoundary(), -1);

    const appendRequest = async(
        requestId: string,
        type: Protocol.Network.ResourceType,
        startTime: number,
        endTime: number,
        ): Promise<SDK.NetworkRequest.NetworkRequest> => {
      const requestIndex = env.universe.networkLog.requests().length;
      const exampleUrl = urlString`http://example.com/`;
      connection.dispatchEvent(
          'Network.requestWillBeSent',
          {
            requestId: requestId as Protocol.Network.RequestId,
            loaderId: 'loaderId' as Protocol.Network.LoaderId,
            documentURL: exampleUrl,
            request: {
              url: exampleUrl,
              method: 'GET',
              headers: {},
              initialPriority: Protocol.Network.ResourcePriority.High,
              referrerPolicy: Protocol.Network.RequestReferrerPolicy.StrictOriginWhenCrossOrigin,
            },
            timestamp: startTime as Protocol.Network.MonotonicTime,
            wallTime: startTime as Protocol.Network.TimeSinceEpoch,
            initiator: {type: Protocol.Network.InitiatorType.Other},
            redirectHasExtraInfo: false,
            type,
          },
          target.sessionId,
      );
      connection.dispatchEvent(
          'Network.loadingFinished',
          {
            requestId: requestId as Protocol.Network.RequestId,
            timestamp: endTime as Protocol.Network.MonotonicTime,
            encodedDataLength: 0,
          },
          target.sessionId,
      );
      await doubleRaf();
      const request = env.universe.networkLog.requests()[requestIndex];
      assert.exists(request);
      return request;
    };

    const requestA = await appendRequest('a', Protocol.Network.ResourceType.Script, 1, 2);
    const nodeA = networkLogView.nodeForRequest(requestA);
    assert.exists(nodeA);
    assert.strictEqual(requestA.requestId(), 'a');
    assert.strictEqual(requestA.resourceType().name(), 'script');
    assert.isTrue(Network.NetworkLogView.isRequestFilteredOut(nodeA));
    assert.strictEqual(requestA.startTime, 1);
    assert.strictEqual(requestA.endTime, 2);
    assert.strictEqual(networkLogView.calculator().minimumBoundary(), 1);
    assert.strictEqual(networkLogView.calculator().maximumBoundary(), 2);

    const requestB = await appendRequest('b', Protocol.Network.ResourceType.XHR, 3, 4);
    const nodeB = networkLogView.nodeForRequest(requestB);
    assert.exists(nodeB);
    assert.strictEqual(requestB.requestId(), 'b');
    assert.strictEqual(requestB.resourceType().name(), 'xhr');
    assert.isFalse(Network.NetworkLogView.isRequestFilteredOut(nodeB));
    assert.strictEqual(requestB.startTime, 3);
    assert.strictEqual(requestB.endTime, 4);
    assert.strictEqual(networkLogView.calculator().minimumBoundary(), 1);
    assert.strictEqual(networkLogView.calculator().maximumBoundary(), 4);

    const requestC = await appendRequest('c', Protocol.Network.ResourceType.Script, 5, 6);
    const nodeC = networkLogView.nodeForRequest(requestC);
    assert.exists(nodeC);
    assert.strictEqual(requestC.requestId(), 'c');
    assert.strictEqual(requestC.resourceType().name(), 'script');
    assert.isTrue(Network.NetworkLogView.isRequestFilteredOut(nodeC));
    assert.strictEqual(requestC.startTime, 5);
    assert.strictEqual(requestC.endTime, 6);
    assert.strictEqual(networkLogView.calculator().minimumBoundary(), 1);
    assert.strictEqual(networkLogView.calculator().maximumBoundary(), 6);
  });
});

describe('MoreFiltersDropDownUI', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('tracks active state and selected filter labels across settings', () => {
    const view = sinon.spy();
    const moreFilters = new Network.NetworkLogView.MoreFiltersDropDownUI(view);
    assert.isFalse(moreFilters.isActive());
    assert.deepEqual(moreFilters.selectedFilters(), []);
    sinon.assert.calledOnce(view);
    assert.strictEqual(view.lastCall.args[0].activeFiltersCount, 0);
    assert.strictEqual(view.lastCall.args[0].tooltip, 'Show only/hide requests');
    assert.isFalse(view.lastCall.args[0].hideDataURLs);
    assert.isFalse(view.lastCall.args[0].hideChromeExtensions);
    assert.isFalse(view.lastCall.args[0].showBlockedCookiesOnly);
    assert.isFalse(view.lastCall.args[0].onlyBlockedRequests);
    assert.isFalse(view.lastCall.args[0].onlyThirdParty);

    view.lastCall.args[0].onHideDataURLsChange();
    view.lastCall.args[0].onOnlyBlockedRequestsChange();
    view.lastCall.args[0].onOnlyThirdPartyChange();

    assert.isTrue(moreFilters.isActive());
    assert.deepEqual(moreFilters.selectedFilters(), ['Hide data URLs', 'Blocked requests', '3rd-party requests']);
    assert.strictEqual(view.lastCall.args[0].activeFiltersCount, 3);
    assert.strictEqual(view.lastCall.args[0].tooltip, 'Hide data URLs, Blocked requests, 3rd-party requests');
    assert.isTrue(view.lastCall.args[0].hideDataURLs);
    assert.isFalse(view.lastCall.args[0].hideChromeExtensions);
    assert.isFalse(view.lastCall.args[0].showBlockedCookiesOnly);
    assert.isTrue(view.lastCall.args[0].onlyBlockedRequests);
    assert.isTrue(view.lastCall.args[0].onlyThirdParty);
  });
});

function testPlaceholderText(
    networkLogView: Network.NetworkLogView.NetworkLogView, expectedHeaderText: string,
    expectedDescriptionText: string) {
  const emptyWidgetHost = networkLogView.element.querySelector('.network-status-pane');
  const emptyWidget = emptyWidgetHost?.shadowRoot;

  const header = emptyWidget?.querySelector('.empty-state-header')?.textContent;
  const description = emptyWidget?.querySelector('.empty-state-description > span')?.textContent;

  assert.deepEqual(header, expectedHeaderText);
  assert.deepEqual(description, expectedDescriptionText);
}

function testPlaceholderButton(
    networkLogView: Network.NetworkLogView.NetworkLogView, expectedButtonText: string, actionId: string) {
  const emptyWidgetHost = networkLogView.element.querySelector('.network-status-pane');
  const button = emptyWidgetHost?.querySelector('devtools-button');
  assert.exists(button);
  assert.strictEqual(getComputedStyle(button).marginTop, '14px');
  assert.deepEqual(button.textContent, expectedButtonText);

  const action = UI.ActionRegistry.ActionRegistry.instance().getAction(actionId);
  const spy = sinon.spy(action, 'execute');

  sinon.assert.notCalled(spy);
  dispatchClickEvent(button);
  sinon.assert.calledOnce(spy);
}

async function getMoreTypesDropdown(filterBar: UI.FilterBar.FilterBar): Promise<HTMLElement> {
  return filterBar.element.querySelector('[aria-label="Show only/hide requests dropdown"]')
             ?.querySelector('.toolbar-button') as HTMLElement;
}

function getCountAdorner(filterBar: UI.FilterBar.FilterBar): HTMLElement|null {
  const button = filterBar.element.querySelector('[aria-label="Show only/hide requests dropdown"]')
                     ?.querySelector('.toolbar-button');
  return button?.querySelector('.active-filters-count') ?? null;
}

function getMoreFiltersActiveCount(filterBar: UI.FilterBar.FilterBar): string {
  const countAdorner = getCountAdorner(filterBar);
  const count = countAdorner?.firstChild?.textContent ?? '';
  return count;
}

function getDropdownItem(softMenu: UI.ContextMenu.ContextMenu, label: string) {
  const item = findMenuItemWithLabel(softMenu.defaultSection(), label);
  assert.isOk(item);
  return item;
}

async function selectMoreFiltersOption(softMenu: UI.ContextMenu.ContextMenu, option: string) {
  const item = getDropdownItem(softMenu, option);
  softMenu.invokeHandler(item.id());
  await raf();
}

function createNetworkLogView(filterBar?: UI.FilterBar.FilterBar): Network.NetworkLogView.NetworkLogView {
  if (!filterBar) {
    filterBar = {addFilter: () => {}, filterButton: () => ({addEventListener: () => {}}), addDivider: () => {}} as
        unknown as UI.FilterBar.FilterBar;
  }
  return new Network.NetworkLogView.NetworkLogView(
      filterBar, () => document.createElement('devtools-progress'),
      Common.Settings.Settings.instance().createSetting('network-log-large-rows', false));
}
