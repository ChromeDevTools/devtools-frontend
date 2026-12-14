// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {
  createResource,
  getInitializedResourceTreeModel,
  getMainFrame,
  MAIN_FRAME_ID,
  mockResourceTree,
} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import * as Formatter from '../formatter/formatter.js';
import * as Workspace from '../workspace/workspace.js';

import * as Bindings from './bindings.js';

const {urlString} = Platform.DevToolsPath;

describe('ResourceMapping', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  afterEach(() => {
    Formatter.FormatterWorkerPool.FormatterWorkerPool.removeInstance();
  });
  let debuggerModel: SDK.DebuggerModel.DebuggerModel;
  let resourceMapping: Bindings.ResourceMapping.ResourceMapping;
  let uiSourceCode: Workspace.UISourceCode.UISourceCode;
  let workspace: Workspace.Workspace.WorkspaceImpl;
  let target: SDK.Target.Target;
  let universe: TestUniverse;
  let connection: MockCDPConnection;

  // This test simulates the behavior of the ResourceMapping with the
  // following document, which contains two inline <script>s, one with
  // a `//# sourceURL` annotation and one without.
  //
  //  <!DOCTYPE html>
  //  <html>
  //  <head>
  //  <meta charset=utf-8>
  //  <script>
  //  function foo() { console.log("foo"); }
  //  foo();
  //  //# sourceURL=webpack:///src/foo.js
  //  </script>
  //  </head>
  //  <body>
  //  <script>console.log("bar");</script>
  //  </body>
  //  </html>
  //
  const url = urlString`http://example.com/index.html`;
  const SCRIPTS = [
    {
      scriptId: '1' as Protocol.Runtime.ScriptId,
      startLine: 4,
      startColumn: 8,
      endLine: 8,
      endColumn: 0,
      sourceURL: urlString`webpack:///src/foo.js`,
      hasSourceURLComment: true,
      source: `\nfunction foo() { console.log("foo"); }
  foo();
  //# sourceURL=webpack:///src/foo.js`,
    },
    {
      scriptId: '2' as Protocol.Runtime.ScriptId,
      startLine: 11,
      startColumn: 8,
      endLine: 11,
      endColumn: 27,
      sourceURL: url,
      hasSourceURLComment: false,
      source: 'console.log("bar");',
    },
  ];
  const OTHER_SCRIPT_ID = '3' as Protocol.Runtime.ScriptId;

  beforeEach(async () => {
    universe = new TestUniverse();
    connection = new MockCDPConnection();
    mockResourceTree(connection);
    target = universe.createTarget({connection});
    const targetManager = target.targetManager();
    targetManager.setScopeTarget(target);
    workspace = universe.workspace;
    resourceMapping = new Bindings.ResourceMapping.ResourceMapping(targetManager, workspace);

    // Inject the HTML document resource.
    createResource(getMainFrame(target), url, 'text/html', '');
    uiSourceCode = workspace.uiSourceCodeForURL(url) as Workspace.UISourceCode.UISourceCode;
    assert.isNotNull(uiSourceCode);

    // Register the inline <script>s.
    const hash = '';
    const length = 0;
    const embedderName = url;
    const executionContextId = 1;
    debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel) as SDK.DebuggerModel.DebuggerModel;
    SCRIPTS.forEach(({scriptId, startLine, startColumn, endLine, endColumn, sourceURL, hasSourceURLComment}) => {
      debuggerModel.parsedScriptSource(scriptId, sourceURL, startLine, startColumn, endLine, endColumn,
                                       executionContextId, hash, undefined, undefined, hasSourceURLComment, false,
                                       length, false, null, null, null, null, embedderName, null);
    });
    assert.lengthOf(debuggerModel.scripts(), SCRIPTS.length);

    connection.setSuccessHandler('Debugger.getScriptSource', param => {
      return {
        scriptSource: SCRIPTS.find(s => s.scriptId === param.scriptId)?.source ?? '',
      };
    });
  });

  it('creates UISourceCode for added target', () => {
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel)!;
    resourceMapping.modelRemoved(resourceTreeModel);
    assert.isNull(workspace.uiSourceCodeForURL(url));
    resourceMapping.modelAdded(resourceTreeModel);
    assert.isNotNull(workspace.uiSourceCodeForURL(url));
  });

  it('creates UISourceCode for added out of scope target', () => {
    target.targetManager().setScopeTarget(null);

    const otherUrl = urlString`http://example.com/other.html`;
    createResource(getMainFrame(target), otherUrl, 'text/html', '');
    uiSourceCode = workspace.uiSourceCodeForURL(otherUrl) as Workspace.UISourceCode.UISourceCode;
    assert.isNotNull(uiSourceCode);
  });

  describe('inline stylesheet changes', () => {
    const originalCSS = 'body { color: red; }';
    const originalContent = `<style>${originalCSS}</style>`;
    const styleSheetId = 'inline-style' as Protocol.DOM.StyleSheetId;
    let cssModel: SDK.CSSModel.CSSModel;

    beforeEach(() => {
      uiSourceCode.setContent(originalContent, false);
      cssModel = target.model(SDK.CSSModel.CSSModel)!;
      cssModel.styleSheetAdded({
        styleSheetId,
        frameId: getMainFrame(target).id,
        sourceURL: url,
        origin: Protocol.CSS.StyleSheetOrigin.Regular,
        title: '',
        disabled: false,
        isInline: true,
        isMutable: false,
        isConstructed: false,
        startLine: 0,
        startColumn: '<style>'.length,
        endLine: 0,
        endColumn: '<style>'.length + originalCSS.length,
        length: originalCSS.length,
      });
    });

    for (const {
           name,
           newText,
           expectedContent,
         } of [{name: 'does not commit CSSOM notifications without an edit', newText: undefined, expectedContent: null},
               {name: 'does not commit edits with unchanged text', newText: originalCSS, expectedContent: null},
               {
                 name: 'commits inline stylesheet edits that change the document',
                 newText: 'body { color: blue; }',
                 expectedContent: '<style>body { color: blue; }</style>',
               },
    ]) {
      it(name, async () => {
        const committed = sinon.spy();
        workspace.addEventListener(Workspace.Workspace.Events.WorkingCopyCommitted, committed);
        const edit = newText === undefined ?
            undefined :
            new SDK.CSSModel.Edit(styleSheetId, new TextUtils.TextRange.TextRange(0, 0, 0, originalCSS.length), newText,
                                  null);

        cssModel.fireStyleSheetChanged(styleSheetId, edit);
        await resourceMapping.styleSheetChangedPromiseForTest(target);

        if (expectedContent === null) {
          sinon.assert.notCalled(committed);
        } else {
          sinon.assert.calledOnce(committed);
          assert.strictEqual(committed.firstCall.args[0].data.uiSourceCode, uiSourceCode);
          assert.strictEqual(committed.firstCall.args[0].data.content, expectedContent);
        }
      });
    }
  });

  describe('uiLocationToJSLocations', () => {
    it('does not map locations outside of <script> tags', () => {
      assert.isEmpty(resourceMapping.uiLocationToJSLocations(uiSourceCode, 0, 0));
      SCRIPTS.forEach(({startLine, startColumn, endLine, endColumn}) => {
        assert.isEmpty(resourceMapping.uiLocationToJSLocations(uiSourceCode, startLine, startColumn - 1));
        assert.isEmpty(resourceMapping.uiLocationToJSLocations(uiSourceCode, endLine, endColumn));
      });
      assert.isEmpty(resourceMapping.uiLocationToJSLocations(uiSourceCode, 12, 1));
    });

    it('correctly maps inline <script> with a //# sourceURL annotation', () => {
      const {scriptId, startLine, startColumn, endLine, endColumn} = SCRIPTS[0];

      // Debugger locations in scripts with sourceURL annotations are relative to the beginning
      // of the script, rather than relative to the start of the surrounding document.
      assert.deepEqual(resourceMapping.uiLocationToJSLocations(uiSourceCode, startLine, startColumn), [
        debuggerModel.createRawLocationByScriptId(scriptId, 0, 0),
      ]);
      assert.deepEqual(resourceMapping.uiLocationToJSLocations(uiSourceCode, startLine, startColumn + 3), [
        // This location does not actually exist in the simulated document, but
        // the ResourceMapping doesn't know (and shouldn't care) about that.
        debuggerModel.createRawLocationByScriptId(scriptId, 0, 3),
      ]);
      assert.deepEqual(resourceMapping.uiLocationToJSLocations(uiSourceCode, startLine + 1, 5), [
        debuggerModel.createRawLocationByScriptId(scriptId, 1, 5),
      ]);
      assert.deepEqual(resourceMapping.uiLocationToJSLocations(uiSourceCode, endLine - 1, endColumn), [
        debuggerModel.createRawLocationByScriptId(scriptId, endLine - startLine - 1, endColumn),
      ]);
    });

    it('correctly maps inline <script> without //# sourceURL annotation', () => {
      const {scriptId, startLine, startColumn, endLine, endColumn} = SCRIPTS[1];

      // Debugger locations in scripts without sourceURL annotations are relative to the
      // beginning of the surrounding document, so this is basically a 1-1 mapping.
      assert.strictEqual(endLine, startLine);
      for (let column = startColumn; column < endColumn; ++column) {
        assert.deepEqual(resourceMapping.uiLocationToJSLocations(uiSourceCode, startLine, column), [
          debuggerModel.createRawLocationByScriptId(scriptId, startLine, column),
        ]);
      }
    });
  });

  describe('uiLocationRangeToRSLocationRanges', () => {
    it('correctly reports all inline <script>s when querying the whole document', () => {
      const rawLocationRanges = resourceMapping.uiLocationRangeToJSLocationRanges(
          uiSourceCode, new TextUtils.TextRange.TextRange(0, 0, 14, 0));
      assert.exists(rawLocationRanges);
      assert.lengthOf(rawLocationRanges, SCRIPTS.length);
      for (let i = 0; i < SCRIPTS.length; ++i) {
        let {startLine, startColumn, endLine, endColumn} = SCRIPTS[i];
        const {scriptId, hasSourceURLComment} = SCRIPTS[i];
        const {start, end} = rawLocationRanges[i];
        assert.strictEqual(start.scriptId, scriptId);
        assert.strictEqual(end.scriptId, scriptId);
        if (hasSourceURLComment) {
          if (endLine === startLine) {
            endColumn -= startColumn;
          }
          endLine -= startLine;
          startLine = 0;
          startColumn = 0;
        }
        assert.strictEqual(start.lineNumber, startLine);
        assert.strictEqual(start.columnNumber, startColumn);
        assert.strictEqual(end.lineNumber, endLine);
        assert.strictEqual(end.columnNumber, endColumn);
      }
    });
  });

  describe('jsLocationToUILocation', () => {
    it('does not map locations of unrelated scripts', () => {
      assert.isNull(
          resourceMapping.jsLocationToUILocation(debuggerModel.createRawLocationByScriptId(OTHER_SCRIPT_ID, 1, 1)));
      SCRIPTS.forEach(({startLine, startColumn, endLine, endColumn}) => {
        // Check that we also don't reverse map locations that overlap with the existing script locations.
        assert.isNull(resourceMapping.jsLocationToUILocation(
            debuggerModel.createRawLocationByScriptId(OTHER_SCRIPT_ID, startLine, startColumn)));
        assert.isNull(resourceMapping.jsLocationToUILocation(
            debuggerModel.createRawLocationByScriptId(OTHER_SCRIPT_ID, endLine, endColumn)));
      });
    });

    it('correctly maps inline <script> with //# sourceURL annotation', () => {
      const {scriptId, startLine, startColumn, endLine, endColumn} = SCRIPTS[0];

      // Debugger locations in scripts with sourceURL annotations are relative to the beginning
      // of the script, rather than relative to the start of the surrounding document.
      assert.deepEqual(
          resourceMapping.jsLocationToUILocation(debuggerModel.createRawLocationByScriptId(scriptId, 0, 0)),
          new Workspace.UISourceCode.UILocation(uiSourceCode, startLine, startColumn));
      assert.deepEqual(
          resourceMapping.jsLocationToUILocation(debuggerModel.createRawLocationByScriptId(scriptId, 0, 55)),
          // This location does not actually exist in the simulated document, but
          // the ResourceMapping doesn't know (and shouldn't care) about that.
          new Workspace.UISourceCode.UILocation(uiSourceCode, startLine, startColumn + 55));
      assert.deepEqual(
          resourceMapping.jsLocationToUILocation(debuggerModel.createRawLocationByScriptId(scriptId, 2, 0)),
          new Workspace.UISourceCode.UILocation(uiSourceCode, startLine + 2, 0));
      assert.deepEqual(
          resourceMapping.jsLocationToUILocation(
              debuggerModel.createRawLocationByScriptId(scriptId, endLine - startLine, endColumn)),
          new Workspace.UISourceCode.UILocation(uiSourceCode, endLine, endColumn));
    });

    it('correctly maps inline <script> without //# sourceURL annotation', () => {
      const {scriptId, startLine, startColumn, endLine, endColumn} = SCRIPTS[1];

      // Debugger locations in scripts without sourceURL annotations are relative to the
      // beginning of the surrounding document, so this is basically a 1-1 mapping.
      assert.strictEqual(endLine, startLine);
      for (let column = startColumn; column < endColumn; ++column) {
        assert.deepEqual(
            resourceMapping.jsLocationToUILocation(
                debuggerModel.createRawLocationByScriptId(scriptId, startLine, column)),
            new Workspace.UISourceCode.UILocation(uiSourceCode, startLine, column));
      }
    });
  });

  describe('getMappedLines', () => {
    it('reports line numbers for all inline scripts', () => {
      const expectedLines = new Set();
      SCRIPTS.forEach(({startLine, endLine}) => {
        for (let line = startLine; line <= endLine; ++line) {
          expectedLines.add(line);
        }
      });
      const mappedLines = resourceMapping.getMappedLines(uiSourceCode);
      assert.deepEqual(mappedLines, expectedLines);
    });
  });

  describe('functionBoundsAtRawLocation', () => {
    function makeLocation(script: typeof SCRIPTS[number], line: number, column: number): SDK.DebuggerModel.Location {
      return new SDK.DebuggerModel.Location(debuggerModel, script.scriptId, line, column);
    }

    it('finds the function bounds for an inline script', async () => {
      const functionBounds = await resourceMapping.functionBoundsAtRawLocation(makeLocation(SCRIPTS[0], 5, 16));
      assert.isOk(functionBounds);
      assert.strictEqual(functionBounds.name, 'foo');
      assert.strictEqual(functionBounds.range.startLine, 5);
      assert.strictEqual(functionBounds.range.startColumn, 12);
      assert.strictEqual(functionBounds.range.endLine, 5);
      assert.strictEqual(functionBounds.range.endColumn, 38);
    });

    it('finds no function bounds for an inline script with no functions', async () => {
      const functionBounds = await resourceMapping.functionBoundsAtRawLocation(makeLocation(SCRIPTS[1], 11, 9));
      assert.isNotOk(functionBounds);
    });
  });
});

describe('ResourceMapping inline stylesheet LiveLocations', () => {
  setupLocaleHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;

  beforeEach(() => {
    universe = new TestUniverse();
  });

  afterEach(() => {
    universe.dispose();
  });

  it('updates inline <style> and <script> LiveLocations when rules are added to inline stylesheets', async () => {
    const documentURL = urlString`http://127.0.0.1:8000/devtools/bindings/resources/inline-style.html`;
    const firstStyleText = '\n        body {\n            --var-1: one;\n        }\n    ';
    const secondStyleText = 'body {--var-2: two;} ';
    const htmlContent = [
      '<!DOCTYPE html>',
      '<html>',
      '<head>',
      '    <meta charset="utf-8">',
      '    <title>Website</title>',
      '</head>',
      '<body>',
      `    <style>${firstStyleText}</style>`,
      '    Hello World',
      '    <script>',
      '        function firstFunction() {',
      '        }',
      '    </script>',
      `    <style>${secondStyleText}</style><script>function secondFunction() { }</script>`,
      '</body>',
      '</html>',
    ].join('\n');

    const connection = new MockCDPConnection();
    connection.setSuccessHandler(
        'Page.getResourceTree',
        () => ({
          frameTree: {
            frame: {
              id: MAIN_FRAME_ID,
              loaderId: 'loader' as Protocol.Network.LoaderId,
              url: documentURL,
              domainAndRegistry: '127.0.0.1',
              securityOrigin: 'http://127.0.0.1:8000',
              mimeType: 'text/html',
              secureContextType: Protocol.Page.SecureContextType.SecureLocalhost,
              crossOriginIsolatedContextType: Protocol.Page.CrossOriginIsolatedContextType.NotIsolated,
              gatedAPIFeatures: [],
            },
            resources: [
              {
                url: documentURL,
                type: Protocol.Network.ResourceType.Document,
                mimeType: 'text/html',
                contentSize: htmlContent.length,
              },
            ],
          },
        }));
    connection.setSuccessHandler('Page.getResourceContent', () => ({
                                                              content: htmlContent,
                                                              base64Encoded: false,
                                                            }));
    connection.setSuccessHandler('CSS.addRule', ({styleSheetId, ruleText}) => {
      const selector = ruleText.substring(0, ruleText.indexOf('{')).trim();
      return {
        rule: {
          styleSheetId,
          selectorList: {selectors: [{text: selector}], text: selector},
          origin: Protocol.CSS.StyleSheetOrigin.Regular,
          style: {cssProperties: [], shorthandEntries: []},
        },
      };
    });
    connection.setSuccessHandler('Debugger.enable', () => ({
                                                      debuggerId: 'debugger-id' as Protocol.Runtime.UniqueDebuggerId,
                                                    }));

    // Instantiate bindings before creating the target so model observers register in startup order.
    void universe.cssWorkspaceBinding;
    void universe.debuggerWorkspaceBinding;

    const target = universe.createTarget({connection});
    await getInitializedResourceTreeModel(target);

    const cssModel = target.model(SDK.CSSModel.CSSModel)!;
    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel)!;
    assert.exists(cssModel);
    assert.exists(debuggerModel);
    if (!debuggerModel.isReadyToPause()) {
      await debuggerModel.once(SDK.DebuggerModel.Events.DebuggerIsReadyToPause);
    }
    assert.isTrue(debuggerModel.debuggerEnabled());
    assert.strictEqual(debuggerModel.debuggerId(), 'debugger-id');

    const uiSourceCode = universe.workspace.uiSourceCodeForURL(documentURL);
    assert.exists(uiSourceCode);
    await uiSourceCode.requestContentData();

    const executionContextId = 1 as Protocol.Runtime.ExecutionContextId;

    // Register stylesheets out of document order to mirror Blink's insertion vs. startLine sort.
    connection.dispatchEvent(
        'CSS.styleSheetAdded',
        {
          header: {
            styleSheetId: 'style-sheet-1' as Protocol.DOM.StyleSheetId,
            frameId: MAIN_FRAME_ID,
            sourceURL: documentURL,
            origin: Protocol.CSS.StyleSheetOrigin.Regular,
            title: '',
            disabled: false,
            isInline: true,
            isMutable: false,
            isConstructed: false,
            loadingFailed: false,
            startLine: 17,
            startColumn: 11,
            length: secondStyleText.length,
            endLine: 17,
            endColumn: 32,
          },
        },
        target.sessionId,
    );
    connection.dispatchEvent(
        'CSS.styleSheetAdded',
        {
          header: {
            styleSheetId: 'style-sheet-0' as Protocol.DOM.StyleSheetId,
            frameId: MAIN_FRAME_ID,
            sourceURL: documentURL,
            origin: Protocol.CSS.StyleSheetOrigin.Regular,
            title: '',
            disabled: false,
            isInline: true,
            isMutable: false,
            isConstructed: false,
            loadingFailed: false,
            startLine: 7,
            startColumn: 11,
            length: firstStyleText.length,
            endLine: 11,
            endColumn: 4,
          },
        },
        target.sessionId,
    );

    // Dispatch inline scripts in document parse order; scriptsForSourceURL() returns newest first.
    connection.dispatchEvent(
        'Debugger.scriptParsed',
        {
          scriptId: 'script-1' as Protocol.Runtime.ScriptId,
          url: documentURL,
          startLine: 13,
          startColumn: 12,
          endLine: 16,
          endColumn: 4,
          executionContextId,
          hash: '',
          hasSourceURL: false,
          length: 51,
          embedderName: documentURL,
          buildId: '',
        },
        target.sessionId,
    );
    connection.dispatchEvent(
        'Debugger.scriptParsed',
        {
          scriptId: 'script-0' as Protocol.Runtime.ScriptId,
          url: documentURL,
          startLine: 17,
          startColumn: 48,
          endLine: 17,
          endColumn: 77,
          executionContextId,
          hash: '',
          hasSourceURL: false,
          length: 'function secondFunction() { }'.length,
          embedderName: documentURL,
          buildId: '',
        },
        target.sessionId,
    );

    const headers = cssModel.headersForSourceURL(uiSourceCode.url());
    headers.sort((a, b) => a.startLine - b.startLine);
    const styleSheets = headers.map(header => header.id);
    assert.deepEqual(styleSheets, [
      'style-sheet-0' as Protocol.DOM.StyleSheetId,
      'style-sheet-1' as Protocol.DOM.StyleSheetId,
    ]);
    const scripts = debuggerModel.scriptsForSourceURL(uiSourceCode.url());
    assert.lengthOf(scripts, 2);

    const locationPool = new Bindings.LiveLocation.LiveLocationPool();
    const locationUpdates = new Map<string, string>();
    async function updateDelegate(name: string, location: Bindings.LiveLocation.LiveLocation): Promise<void> {
      const uiLocation = await location.uiLocation();
      assert.exists(uiLocation);
      locationUpdates.set(name,
                          `LiveLocation '${name}' was updated ${uiLocation.lineNumber}:${uiLocation.columnNumber}`);
    }
    function drainLocationUpdates(): string[] {
      const updates = [...locationUpdates.keys()].sort().map(key => locationUpdates.get(key)!);
      locationUpdates.clear();
      return updates;
    }

    for (let i = 0; i < scripts.length; i++) {
      const script = scripts[i];
      const rawLocation = debuggerModel.createRawLocation(script, script.lineOffset, script.columnOffset);
      await universe.debuggerWorkspaceBinding.createLiveLocation(rawLocation, updateDelegate.bind(null, `script${i}`),
                                                                 locationPool);
    }

    for (let i = 0; i < styleSheets.length; i++) {
      const header = cssModel.styleSheetHeaderForId(styleSheets[i]);
      assert.exists(header);
      const rawLocation = new SDK.CSSModel.CSSLocation(header, header.startLine, header.startColumn);
      await universe.cssWorkspaceBinding.createLiveLocation(rawLocation, updateDelegate.bind(null, `style${i}`),
                                                            locationPool);
    }

    await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
    await universe.cssWorkspaceBinding.pendingLiveLocationChangesPromise();
    assert.deepEqual(drainLocationUpdates(), [
      'LiveLocation \'script0\' was updated 17:48',
      'LiveLocation \'script1\' was updated 13:12',
      'LiveLocation \'style0\' was updated 7:11',
      'LiveLocation \'style1\' was updated 17:11',
    ]);

    const newRuleText = '.new-rule {\n  --new: true;\n}';
    const expectedUpdatesAfterRule = [
      [
        'LiveLocation \'script0\' was updated 19:48',
        'LiveLocation \'script1\' was updated 15:12',
        'LiveLocation \'style0\' was updated 9:1',
        'LiveLocation \'style1\' was updated 19:11',
      ],
      [
        'LiveLocation \'script0\' was updated 21:38',
        'LiveLocation \'style1\' was updated 21:1',
      ],
    ];

    for (let i = 0; i < styleSheets.length; i++) {
      const committedPromise = universe.workspace.once(Workspace.Workspace.Events.WorkingCopyCommitted);
      const addedRule =
          await cssModel.addRule(styleSheets[i], newRuleText, TextUtils.TextRange.TextRange.createFromLocation(0, 0));
      assert.exists(addedRule);
      await committedPromise;
      await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
      await universe.cssWorkspaceBinding.pendingLiveLocationChangesPromise();
      assert.deepEqual(drainLocationUpdates(), expectedUpdatesAfterRule[i]);
    }

    locationPool.disposeAll();
  });
});
