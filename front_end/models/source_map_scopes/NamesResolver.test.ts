// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {updateHostConfig} from '../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {MockDebuggerBackend} from '../../testing/MockScopeChain.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {encodeSourceMap, encodeVlqList} from '../../testing/SourceMapEncoder.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import {createContentProviderUISourceCode} from '../../testing/UISourceCodeHelpers.js';
import * as ScopesCodec from '../../third_party/source-map-scopes-codec/source-map-scopes-codec.js';
import * as Bindings from '../bindings/bindings.js';
import * as Formatter from '../formatter/formatter.js';
import * as SourceMapScopes from '../source_map_scopes/source_map_scopes.js';

const {urlString} = Platform.DevToolsPath;

describe('NamesResolver resolve-identifiers fixture', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  const JS_URL = urlString`http://example.com/resources/resolve-identifiers.js`;
  const TS_URL = urlString`http://example.com/resources/resolve-identifiers.ts`;
  const SOURCE_MAP_URL = urlString`http://example.com/resources/resolve-identifiers.js.map`;
  const SCRIPT_ID = '9' as Protocol.Runtime.ScriptId;
  const LOCAL_SCOPE_OBJECT_ID = 'local-scope' as Protocol.Runtime.RemoteObjectId;
  const GLOBAL_SCOPE_OBJECT_ID = 'global-scope' as Protocol.Runtime.RemoteObjectId;
  const THIS_OBJECT_ID = 'this-window' as Protocol.Runtime.RemoteObjectId;

  const JS_SOURCE = [
    'function testFunction() {',
    '    var pos = 10;',
    '    for (var pos_1 = 0; pos_1 < 1; pos_1++) {',
    '        console.log(pos_1);',
    '        debugger;',
    '    }',
    '}',
    '//# sourceMappingURL=resolve-identifiers.js.map',
    '',
  ].join('\n');

  const TS_SOURCE = [
    'function testFunction() {',
    '    let pos = 10;',
    '    for (let pos = 0; pos < 1; pos++) {',
    '        console.log(pos);',
    '        debugger;',
    '    }',
    '}',
    '',
  ].join('\n');

  const SOURCE_MAP_CONTENT = JSON.stringify({
    version: 3,
    file: 'resolve-identifiers.js',
    sourceRoot: '',
    sources: ['resolve-identifiers.ts'],
    names: [],
    mappings: [
      'AAAA',
      'IACI,IAAI,GAAG,GAAG,EAAE,CAAC',
      'IACb,GAAG,CAAC,CAAC,IAAI,KAAG,GAAG,CAAC,EAAE,KAAG,GAAG,CAAC,EAAE,KAAG,EAAE,EAAE,CAAC',
      'QAC/B,OAAO,CAAC,GAAG,CAAC,KAAG,CAAC,CAAC',
      'QACjB,QAAQ,CAAC',
      'IACb,CAAC',
      'AACL,CAAC',
    ].join(';'),
  });

  let universe: TestUniverse;

  beforeEach(() => {
    universe = new TestUniverse({
      pageResourceLoaderOptions: {
        loadOverride: async (url: string) => {
          if (url === SOURCE_MAP_URL) {
            return {
              success: true,
              content: SOURCE_MAP_CONTENT,
              errorDescription: {message: '', statusCode: 200},
            };
          }
          if (url === TS_URL) {
            return {
              success: true,
              content: TS_SOURCE,
              errorDescription: {message: '', statusCode: 200},
            };
          }
          return {
            success: false,
            content: '',
            errorDescription: {message: 'Not found', statusCode: 404},
          };
        },
      },
    });
    void universe.pageResourceLoader;
    void universe.debuggerWorkspaceBinding;
  });

  afterEach(() => {
    universe.dispose();
    Formatter.FormatterWorkerPool.FormatterWorkerPool.removeInstance();
  });

  it('resolves shadowed let -> var identifiers and preserves local/global scope chain metadata', async () => {
    const connection = new MockCDPConnection();
    connection.setSuccessHandler('Debugger.enable', () => ({
                                                      debuggerId: 'debugger-1' as Protocol.Runtime.UniqueDebuggerId,
                                                    }));
    connection.setSuccessHandler('Debugger.getScriptSource', ({scriptId}) => ({
                                                               scriptSource: scriptId === SCRIPT_ID ? JS_SOURCE : '',
                                                             }));
    connection.setSuccessHandler('Runtime.getProperties', ({objectId}) => {
      if (objectId === LOCAL_SCOPE_OBJECT_ID) {
        return {
          result: [
            {
              name: 'pos',
              value: {type: Protocol.Runtime.RemoteObjectType.Number, value: 10, description: '10'},
              writable: true,
              configurable: true,
              enumerable: true,
              isOwn: true,
            },
            {
              name: 'pos_1',
              value: {type: Protocol.Runtime.RemoteObjectType.Number, value: 0, description: '0'},
              writable: true,
              configurable: true,
              enumerable: true,
              isOwn: true,
            },
          ],
        };
      }
      return {result: []};
    });

    const target = universe.createTarget({connection});
    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.isNotNull(debuggerModel);

    const sourceMapAttachedPromise =
        debuggerModel.sourceMapManager().once(SDK.SourceMapManager.Events.SourceMapAttached);
    connection.dispatchEvent(
        'Debugger.scriptParsed',
        {
          scriptId: SCRIPT_ID,
          url: JS_URL,
          startLine: 0,
          startColumn: 0,
          endLine: 8,
          endColumn: 0,
          executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
          hash: 'test-hash',
          buildId: '',
          sourceMapURL: 'resolve-identifiers.js.map',
          hasSourceURL: false,
          length: JS_SOURCE.length,
        },
        target.sessionId,
    );
    const {sourceMap} = await sourceMapAttachedPromise;
    assert.strictEqual(sourceMap.url(), SOURCE_MAP_URL);
    assert.isNotNull(universe.workspace.uiSourceCodeForURL(TS_URL));

    const pausedPromise = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
    connection.dispatchEvent(
        'Debugger.paused',
        {
          callFrames: [{
            callFrameId: 'call-frame-0' as Protocol.Debugger.CallFrameId,
            functionName: 'testFunction',
            functionLocation: {scriptId: SCRIPT_ID, lineNumber: 0, columnNumber: 21},
            location: {scriptId: SCRIPT_ID, lineNumber: 4, columnNumber: 8},
            url: JS_URL,
            scopeChain: [
              {
                type: Protocol.Debugger.ScopeType.Local,
                object: {
                  type: Protocol.Runtime.RemoteObjectType.Object,
                  className: 'Object',
                  description: 'Object',
                  objectId: LOCAL_SCOPE_OBJECT_ID,
                },
                name: 'testFunction',
                startLocation: {scriptId: SCRIPT_ID, lineNumber: 0, columnNumber: 21},
                endLocation: {scriptId: SCRIPT_ID, lineNumber: 6, columnNumber: 1},
              },
              {
                type: Protocol.Debugger.ScopeType.Global,
                object: {
                  type: Protocol.Runtime.RemoteObjectType.Object,
                  className: 'Window',
                  description: 'Window',
                  objectId: GLOBAL_SCOPE_OBJECT_ID,
                },
              },
            ],
            this: {
              type: Protocol.Runtime.RemoteObjectType.Object,
              className: 'Window',
              description: 'Window',
              objectId: THIS_OBJECT_ID,
            },
            canBeRestarted: true,
          }],
          reason: Protocol.Debugger.PausedEventReason.Other,
        },
        target.sessionId,
    );
    await pausedPromise;
    const callFrame = debuggerModel.debuggerPausedDetails()?.callFrames[0];
    assert.exists(callFrame);

    const previousScopeResolvedForTest = SourceMapScopes.NamesResolver.getScopeResolvedForTest();
    const {promise: scopeResolvedPromise, resolve: resolveScopeForTest} = Promise.withResolvers<void>();
    let scopeResolvedCount = 0;
    SourceMapScopes.NamesResolver.setScopeResolvedForTest(() => {
      scopeResolvedCount++;
      resolveScopeForTest();
    });

    try {
      const resolvedScopeChain =
          await SourceMapScopes.NamesResolver.resolveScopeChain(callFrame, universe.debuggerWorkspaceBinding);
      assert.lengthOf(resolvedScopeChain, 2);

      const [localScope, globalScope] = resolvedScopeChain;
      assert.strictEqual(localScope.type(), Protocol.Debugger.ScopeType.Local);
      assert.strictEqual(localScope.typeName(), 'Local');
      assert.strictEqual(localScope.name(), 'testFunction');
      assert.strictEqual(localScope.description(), '');
      assert.isUndefined(localScope.icon());
      assert.strictEqual(localScope.range()?.start.lineNumber, 0);
      assert.strictEqual(localScope.range()?.start.columnNumber, 21);
      assert.strictEqual(localScope.range()?.end.lineNumber, 6);
      assert.strictEqual(localScope.range()?.end.columnNumber, 1);

      const localExtraProperties = localScope.extraProperties();
      assert.lengthOf(localExtraProperties, 1);
      assert.strictEqual(localExtraProperties[0].name, 'this');
      assert.strictEqual(localExtraProperties[0].value?.description, 'Window');
      assert.strictEqual(localExtraProperties[0].value?.objectId, THIS_OBJECT_ID);

      const localScopeObject = localScope.object();
      assert.strictEqual(localScopeObject.objectId, LOCAL_SCOPE_OBJECT_ID);
      assert.isUndefined(localScopeObject.subtype);
      assert.strictEqual(localScopeObject.arrayLength(), 0);

      const propertiesWithoutPreview = await localScopeObject.getAllProperties(false, false);
      const propertiesWithPreview = await localScopeObject.getAllProperties(false, true);
      await scopeResolvedPromise;
      assert.strictEqual(scopeResolvedCount, 1);

      assert.deepEqual(
          propertiesWithoutPreview.properties?.map(p => ({name: p.name, value: p.value?.value})) ?? [],
          [
            {name: 'pos', value: 10},
            {name: 'pos', value: 0},
          ],
      );
      assert.deepEqual(
          propertiesWithPreview.properties?.map(p => ({name: p.name, value: p.value?.value})) ?? [],
          [
            {name: 'pos', value: 10},
            {name: 'pos', value: 0},
          ],
      );

      assert.strictEqual(globalScope.type(), Protocol.Debugger.ScopeType.Global);
      assert.strictEqual(globalScope.typeName(), 'Global');
      assert.strictEqual(globalScope.description(), 'Window');
      assert.isNull(globalScope.range());
      assert.deepEqual(globalScope.extraProperties(), []);
      const globalScopeObject = globalScope.object();
      assert.strictEqual(globalScopeObject.objectId, GLOBAL_SCOPE_OBJECT_ID);
      assert.strictEqual(globalScopeObject.description, 'Window');
    } finally {
      SourceMapScopes.NamesResolver.setScopeResolvedForTest(previousScopeResolvedForTest);
    }
  });
});

describe('NameResolver', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  setupSettingsHooks();

  const URL = urlString`file:///tmp/example.js`;
  let target: SDK.Target.Target;
  let backend: MockDebuggerBackend;

  beforeEach(() => {
    backend = new MockDebuggerBackend();
    target = backend.createTarget();
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(backend.universe.debuggerWorkspaceBinding);
  });

  afterEach(() => {
    Formatter.FormatterWorkerPool.FormatterWorkerPool.removeInstance();
  });

  async function localScope(callFrame: SDK.DebuggerModel.CallFrame): Promise<SDK.DebuggerModel.Scope|undefined> {
    return (await callFrame.scopeChain()).find(scope => scope.type() === Protocol.Debugger.ScopeType.Local);
  }

  /** Resolves the function name at the start of `callFrame`'s local scope, i.e. where V8 reports a function's location. */
  async function resolveFunctionNameAtScopeStart(callFrame: SDK.DebuggerModel.CallFrame): Promise<string|null> {
    const scopeStart = (await localScope(callFrame))?.range()?.start;
    assert.exists(scopeStart);
    return await SourceMapScopes.NamesResolver.resolveProfileFrameFunctionName(
        scopeStart, target, backend.universe.debuggerWorkspaceBinding);
  }

  // Given a function scope <fn-start>,<fn-end> and a nested scope <start>,<end>,
  // we expect the scope parser to return a list of identifiers of the form [{name, offset}]
  // for the nested scope. (The nested scope may be the same as the function scope.)
  //
  // For example, say we want to assert that the block scope '{let a = x, return a}'
  // in function 'function f(x) { g(x); {let a = x, return a} }'
  //   - defines and uses variable 'a' at the correct offsets, and
  //   - uses free variable 'x'.
  // Such assertions could be expressed roughly as follows:
  //
  // expect.that(
  //  scopeIdentifiers(functionScope: {start: 10, end: 45}, scope:{start: 21, end: 43}).bound)
  //   .equals([Identifier(name: a, offsets: [27, 41])]).
  // expect.that(
  //  scopeIdentifiers(functionScope: {start: 10, end: 45}, scope:{start: 21, end: 43}).free)
  //   .equals([Identifier(name: x, offsets: [31])]).
  //
  // This is not ideal because the explicit offsets are hard to read and maintain.
  // To avoid typing the exact offset we encode the offsets in a scope assertion string
  // that can be easily aligned with the source code. For example, the assertion above
  // will be written as
  // source: 'function f(x) { g(x); {let a = x, return a} }'
  // scopes: '          {            <   B   F         B> }'
  //
  // In the assertion string, '{' and '}' characters mark the positions of function
  // offset start and end, '<' and '>' mark the positions of the nested scope
  // start and end (if '<', '>' are missing then the nested scope is the function scope),
  // the character 'B', 'F' mark the positions of bound and free identifiers that
  // we expect to be returned by the scopeIdentifiers function.
  it('test helper parses identifiers from test descriptor', () => {
    const source = 'function f(x) { g(x); {let a = x, return a} }';
    const scopes = '          {           <    B   F         B> }';
    const identifiers = getIdentifiersFromScopeDescriptor(source, scopes);
    assert.deepEqual(identifiers.bound, [
      new SourceMapScopes.NamesResolver.IdentifierPositions(
          'a', [{lineNumber: 0, columnNumber: 27}, {lineNumber: 0, columnNumber: 41}]),
    ]);
    assert.deepEqual(identifiers.free, [
      new SourceMapScopes.NamesResolver.IdentifierPositions('x', [{lineNumber: 0, columnNumber: 31}]),
    ]);
  });

  const tests = [
    {
      name: 'computes identifiers for a simple function',
      source: 'function f(x) { return x }',
      scopes: '          {B           B }',
    },
    {
      name: 'computes identifiers for a function with a let local',
      source: 'function f(x) { let a = 42; return a; }',
      scopes: '          {B        B              B  }',
    },
    {
      name: 'computes identifiers for a nested scope',
      source: 'function f(x) { let outer = x; { let inner = outer; return inner } }',
      scopes: '          {                    <     BBBBB   FFFFF         BBBBB > }',
    },
    {
      name: 'computes identifiers for second nested scope',
      source: 'function f(x) { { let a = 1; } { let b = x; return b } }',
      scopes: '          {                    <     B   F         B > }',
    },
    {
      name: 'computes identifiers with nested scopes',
      source: 'function f(x) { let outer = x; { let a = outer; } { let b = x; return b } }',
      scopes: '          {B        BBBBB   B            BBBBB              B             }',
    },
    {
      name: 'computes identifiers with nested scopes, var lifting',
      source: 'function f(x) { let outer = x; { var b = x; return b } }',
      scopes: '          {B        BBBBB   B        B   B         B   }',
    },
    {
      name: 'computes identifiers in catch clause',
      source: 'function f(x) { try { } catch (e) { let a = e + x; } }',
      scopes: '          {                   <B            B   F  > }',
    },
    {
      name: 'computes identifiers in catch clause with return',
      source: 'function f(x) { try { } catch (e) { let a = e; return a; } }',
      scopes: '          {                       <     B   F         B  > }',
    },
    {
      name: 'computes identifiers in for-let',
      source: 'function f(x) { for (let i = 0; i < 10; i++) { let j = i; console.log(j)} }',
      scopes: '          {         <    B      B       B              B  FFFFFFF       > }',
    },
    {
      name: 'computes identifiers in for-let body',
      source: 'function f(x) { for (let i = 0; i < 10; i++) { let j = i; console.log(j)} }',
      scopes: '          {                                  <     B   F  FFFFFFF     B > }',
    },
    {
      name: 'computes identifiers in for-var function',
      source: 'function f(x) { for (var i = 0; i < 10; i++) { let j = i; console.log(j)} }',
      scopes: '          {B             B      B       B              B  FFFFFFF         }',
    },
    {
      name: 'computes identifiers in for-let-of',
      source: 'function f(x) { for (let i of x) { console.log(i)} }',
      scopes: '          {         <    B    F    FFFFFFF     B > }',
    },
    {
      name: 'computes identifiers in nested arrow function',
      source: 'function f(x) { return (i) => { let j = i; return j } }',
      scopes: '          {            <B           B   B         B > }',
    },
    {
      name: 'computes identifiers in arrow function',
      source: 'const f = (x) => { let i = 1; return x + i; }',
      scopes: '          {B           B             B   B  }',
    },
    {
      name: 'computes identifiers in an arrow function\'s nested scope',
      source: 'const f = (x) => { let i = 1; { let j = i + x; return j; } }',
      scopes: '          {                   <     B   F   F         B  > }',
    },
    {
      name: 'computes identifiers in an async arrow function\'s nested scope',
      source: 'const f = async (x) => { let i = 1; { let j = i + await x; return j; } }',
      scopes: '                {                   <     B   F         F         B  > }',
    },
    {
      name: 'computes identifiers in a function with yield and await',
      source: 'async function* f(x) { return yield x + await p; }',
      scopes: '                 {B                 B         F  }',
    },
    {
      name: 'computes identifiers in a function with yield*',
      source: 'function* f(x) { return yield* g(x) + 2; }',
      scopes: '           {B                  F B       }',
    },
  ];

  const dummyMapContent = JSON.stringify({
    version: 3,
    sources: [],
  });

  for (const test of tests) {
    it(test.name, async () => {
      const callFrame = await backend.createCallFrame(
          target, {url: URL, content: test.source}, test.scopes, {url: 'file:///dummy.map', content: dummyMapContent});
      const parsedScopeChain =
          await SourceMapScopes.NamesResolver.findScopeChainForDebuggerScope((await callFrame.scopeChain())[0]);
      const scope = parsedScopeChain.pop();
      assert.exists(scope);
      const identifiers =
          await SourceMapScopes.NamesResolver.scopeIdentifiers(callFrame.script, scope, parsedScopeChain);
      const boundIdentifiers = identifiers?.boundVariables ?? [];
      const freeIdentifiers = identifiers?.freeVariables ?? [];
      boundIdentifiers.sort(
          (l, r) => l.positions[0].lineNumber - r.positions[0].lineNumber ||
              l.positions[0].columnNumber - r.positions[0].columnNumber);
      freeIdentifiers.sort(
          (l, r) => l.positions[0].lineNumber - r.positions[0].lineNumber ||
              l.positions[0].columnNumber - r.positions[0].columnNumber);
      assert.deepEqual(boundIdentifiers, getIdentifiersFromScopeDescriptor(test.source, test.scopes).bound);
      assert.deepEqual(freeIdentifiers, getIdentifiersFromScopeDescriptor(test.source, test.scopes).free);
    });
  }

  it('resolves name tokens merged with commas (without source map names)', async () => {
    const sourceMapUrl = 'file:///tmp/example.js.min.map';
    // This was minified with 'esbuild --sourcemap=linked --minify' v0.14.31.
    const sourceMapContent = JSON.stringify({
      version: 3,
      sources: ['index.js'],
      sourcesContent: ['function f(par1, par2) {\n  console.log(par1, par2);\n}\nf(1, 2);\n'],
      mappings: 'AAAA,WAAW,EAAM,EAAM,CACrB,QAAQ,IAAI,EAAM,CAAI,CACxB,CACA,EAAE,EAAG,CAAC',
      names: [],
    });

    const source = `function f(o,n){console.log(o,n)}f(1,2);\n//# sourceMappingURL=${sourceMapUrl}`;
    const scopes = '          {                     }';

    const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 1}, {name: 'n', value: 2}]);
    const callFrame = await backend.createCallFrame(
        target, {url: URL, content: source}, scopes, {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);

    const resolvedScopeObject = await SourceMapScopes.NamesResolver.resolveScopeInObject(
        (await callFrame.scopeChain())[0], backend.universe.debuggerWorkspaceBinding);
    const properties = await resolvedScopeObject.getAllProperties(false, false);
    const namesAndValues = properties.properties?.map(p => ({name: p.name, value: p.value?.value})) ?? [];

    assert.sameDeepMembers(namesAndValues, [{name: 'par1', value: 1}, {name: 'par2', value: 2}]);
  });

  it('resolves name tokens merged with equals (without source map names)', async () => {
    const sourceMapUrl = 'file:///tmp/example.js.min.map';
    // This was minified with 'esbuild --sourcemap=linked --minify' v0.14.31.
    const sourceMapContent = JSON.stringify({
      version: 3,
      sources: ['index.js'],
      sourcesContent: ['function f(n) {\n  for (let i = 0; i < n; i++) {\n    console.log("hi");\n  }\n}\nf(10);\n'],
      mappings: 'AAAA,WAAW,EAAG,CACZ,OAAS,GAAI,EAAG,EAAI,EAAG,IACrB,QAAQ,IAAI,IAAI,CAEpB,CACA,EAAE,EAAE',
      names: [],
    });

    const source = `function f(i){for(let o=0;o<i;o++)console.log("hi")}f(10);\n//# sourceMappingURL=${sourceMapUrl}`;
    const scopes = '          {      <                                >}';

    const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 4}]);
    const callFrame = await backend.createCallFrame(
        target, {url: URL, content: source}, scopes, {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);

    const resolvedScopeObject = await SourceMapScopes.NamesResolver.resolveScopeInObject(
        (await callFrame.scopeChain())[0], backend.universe.debuggerWorkspaceBinding);
    const properties = await resolvedScopeObject.getAllProperties(false, false);
    const namesAndValues = properties.properties?.map(p => ({name: p.name, value: p.value?.value})) ?? [];

    assert.sameDeepMembers(namesAndValues, [{name: 'i', value: 4}]);
  });

  it('resolves name tokens with source map names', async () => {
    const sourceMapUrl = 'file:///tmp/example.js.min.map';
    // This was minified with 'terser -m -o example.min.js --source-map "includeSources;url=example.min.js.map" --toplevel' v5.7.0.
    const sourceMapContent = JSON.stringify({
      version: 3,
      names: ['f', 'par1', 'par2', 'console', 'log'],
      sources: ['index.js'],
      sourcesContent: ['function f(par1, par2) {\n  console.log(par1, par2);\n}\nf(1, 2);\n'],
      mappings: 'AAAA,SAASA,EAAEC,EAAMC,GACfC,QAAQC,IAAIH,EAAMC,GAEpBF,EAAE,EAAG',
    });

    const source = `function o(o,n){console.log(o,n)}o(1,2);\n//# sourceMappingURL=${sourceMapUrl}`;
    const scopes = '          {                     }';

    const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 1}, {name: 'n', value: 2}]);
    const callFrame = await backend.createCallFrame(
        target, {url: URL, content: source}, scopes, {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);

    const resolvedScopeObject = await SourceMapScopes.NamesResolver.resolveScopeInObject(
        (await callFrame.scopeChain())[0], backend.universe.debuggerWorkspaceBinding);
    const properties = await resolvedScopeObject.getAllProperties(false, false);
    const namesAndValues = properties.properties?.map(p => ({name: p.name, value: p.value?.value})) ?? [];

    assert.sameDeepMembers(namesAndValues, [{name: 'par1', value: 1}, {name: 'par2', value: 2}]);
  });

  it('resolves names in constructors with super call', async () => {
    const sourceMapUrl = 'file:///tmp/example.js.min.map';
    // This was minified with 'terser -m -o example.min.js --source-map "includeSources;url=example.min.js.map"' v5.7.0.
    const sourceMapContent = JSON.stringify({
      version: 3,
      names: ['C', 'B', 'constructor', 'par1', 'super', 'console', 'log'],
      sources: ['index.js'],
      mappings: 'AAAA,MAAMA,UAAUC,EACdC,YAAYC,GACVC,MAAMD,GACNE,QAAQC,IAAIH',
    });

    const source = `class C extends B{constructor(s){super(s),console.log(s)}}\n//# sourceMappingURL=${sourceMapUrl}`;
    const scopes = '                             {                          }';

    const scopeObject = backend.createSimpleRemoteObject([{name: 's', value: 42}]);
    const callFrame = await backend.createCallFrame(
        target, {url: URL, content: source}, scopes, {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);

    const resolvedScopeObject = await SourceMapScopes.NamesResolver.resolveScopeInObject(
        (await callFrame.scopeChain())[0], backend.universe.debuggerWorkspaceBinding);
    const properties = await resolvedScopeObject.getAllProperties(false, false);
    const namesAndValues = properties.properties?.map(p => ({name: p.name, value: p.value?.value})) ?? [];

    assert.sameDeepMembers(namesAndValues, [{name: 'par1', value: 42}]);
  });

  it('resolves names for variables in TDZ', async () => {
    const sourceMapUrl = 'file:///tmp/example.js.min.map';
    // This was minified with 'terser -m -o example.min.js --source-map "includeSources;url=example.min.js.map" v5.7.0.
    const sourceMapContent = JSON.stringify({
      version: 3,
      names: ['adder', 'arg1', 'arg2', 'console', 'log', 'result'],
      sources: ['index.js'],
      sourcesContent: [
        'function adder(arg1, arg2) {\n  console.log(arg1, arg2);\n  const result = arg1 + arg2;\n  return result;\n}\n',
      ],
      mappings: 'AAAA,SAASA,MAAMC,EAAMC,GACnBC,QAAQC,IAAIH,EAAMC,GAClB,MAAMG,EAASJ,EAAOC,EACtB,OAAOG,CACT',
    });

    const source = `function adder(n,o){console.log(n,o);const c=n+o;return c}\n//# sourceMappingURL=${sourceMapUrl}`;
    const scopes = '              {                                          }';

    const scopeObject = backend.createSimpleRemoteObject([{name: 'n', value: 42}, {name: 'o', value: 5}, {name: 'c'}]);
    const callFrame = await backend.createCallFrame(
        target, {url: URL, content: source}, scopes, {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);

    const resolvedScopeObject = await SourceMapScopes.NamesResolver.resolveScopeInObject(
        (await callFrame.scopeChain())[0], backend.universe.debuggerWorkspaceBinding);
    const properties = await resolvedScopeObject.getAllProperties(false, false);
    const namesAndValues = properties.properties?.map(p => ({name: p.name, value: p.value?.value})) ?? [];

    assert.sameDeepMembers(
        namesAndValues, [{name: 'arg1', value: 42}, {name: 'arg2', value: 5}, {name: 'result', value: undefined}]);
  });

  it('resolves inner scope clashing names from let -> var transpilation', async () => {
    // This tests the  behavior where the TypeScript compiler renames a variable when transforming let-variables
    // to var-variables to avoid clash, and DevTools then (somewhat questionably) deobfuscates the var variables
    // back to the original names in the function scope (as opposed to the original block scopes). Ideally, DevTools
    // would do some scoping inference rather than relying on the pruned scope chain from V8.
    const sourceMapUrl = 'file:///tmp/index.js.map';
    // The source map was obtained with 'tsc --target es5 --sourceMap --inlineSources index.ts'.
    const sourceMapContent = JSON.stringify({
      version: 3,
      file: 'index.js',
      sourceRoot: '',
      sources: ['index.ts'],
      names: [],
      mappings: 'AAAA,SAAS,CAAC;IACR,IAAI,GAAG,GAAG,EAAE,CAAC;' +
          'IACb,KAAK,IAAI,KAAG,GAAG,CAAC,EAAE,KAAG,GAAG,CAAC,EAAE,KAAG,EAAE,EAAE;' +
          'QAChC,OAAO,CAAC,GAAG,CAAC,KAAG,CAAC,CAAC;KAClB;' +
          'AACH,CAAC;' +
          'AACD,CAAC,EAAE,CAAC',
      sourcesContent: [
        'function f() {\n  let pos = 10;\n  for (let pos = 0; pos < 5; pos++) {\n    console.log(pos);\n  }\n}\nf();\n',
      ],
    });

    const source: string[] = [];
    const scopes: string[] = [];
    source[0] = 'function f() {';
    scopes[0] = '          {';  // Mark for scope start.
    source[1] = '    var pos = 10;';
    source[2] = '    for (var pos_1 = 0; pos_1 < 5; pos_1++) {';
    source[3] = '        console.log(pos_1);';
    source[4] = '    }';
    source[5] = '}';
    scopes[5] = '}';  // Mark for scope end.
    source[6] = 'f();';
    source[7] = `//# sourceMappingURL=${sourceMapUrl}`;

    for (let i = 0; i < source.length; i++) {
      scopes[i] ??= '';
    }

    const scopeObject = backend.createSimpleRemoteObject([{name: 'pos', value: 10}, {name: 'pos_1', value: 4}]);
    const callFrame = await backend.createCallFrame(
        target, {url: URL, content: source.join('\n')}, scopes.join('\n'),
        {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);

    const resolvedScopeObject = await SourceMapScopes.NamesResolver.resolveScopeInObject(
        (await callFrame.scopeChain())[0], backend.universe.debuggerWorkspaceBinding);
    const properties = await resolvedScopeObject.getAllProperties(false, false);
    const namesAndValues = properties.properties?.map(p => ({name: p.name, value: p.value?.value})) ?? [];

    assert.deepEqual(namesAndValues, [{name: 'pos', value: 10}, {name: 'pos', value: 4}]);
  });

  describe('Function name resolving', () => {
    let callFrame: SDK.DebuggerModel.CallFrame;

    beforeEach(async () => {
      const sourceMapUrl = 'file:///tmp/example.js.min.map';
      // This was minified with 'terser -m -o example.min.js --source-map "includeSources;url=example.min.js.map"' v5.7.0.
      const sourceMapContent = JSON.stringify({
        version: 3,
        names: ['unminified', 'par1', 'par2', 'console', 'log'],
        sources: ['index.js'],
        sourcesContent: ['function unminified(par1, par2) {\n  console.log(par1, par2);\n}\n'],
        mappings: 'AAAA,SAASA,EAAWC,EAAMC,GACxBC,QAAQC,IAAIH,EAAMC',
      });

      const source = `function o(o,n){console.log(o,n)}o(1,2);\n//# sourceMappingURL=${sourceMapUrl}`;
      const scopes = '          {                     }';

      const scopeObject = backend.createSimpleRemoteObject([{name: 's', value: 42}]);
      callFrame = await backend.createCallFrame(
          target, {url: URL, content: source}, scopes, {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);
    });

    it('resolves function names at scope start', async () => {
      assert.strictEqual(await resolveFunctionNameAtScopeStart(callFrame), 'unminified');
    });

    it('resolves function names at scope start for a profiler frame', async () => {
      const scopeLocation = callFrame.location();
      const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
      const script = debuggerModel?.scripts()[0];
      const scriptId = script?.scriptId;
      assert.exists(scriptId, 'Script id not found');
      const {lineNumber, columnNumber} = scopeLocation;
      await script?.requestContentData();
      const functionName = await SourceMapScopes.NamesResolver.resolveProfileFrameFunctionName(
          {scriptId, columnNumber, lineNumber}, target, backend.universe.debuggerWorkspaceBinding);
      assert.strictEqual(functionName, 'unminified');
    });
  });

  describe('Function name resolving from scopes', () => {
    it('resolves function scope name at scope start for a debugger frame', async () => {
      const sourceMapUrl = 'file:///tmp/example.js.min.map';
      const sourceMapContent = JSON.stringify({
        version: 3,
        names: [
          '<toplevel>',
          '<anonymous>',
          'log',
          'main',
        ],
        sources: ['main.js'],
        sourcesContent: [
          '(function () {\n  function log(m) {\n    console.log(m);\n  }\n\n  function main() {\n\t  log("hello");\n\t  log("world");\n  }\n  \n  main();\n})();',
        ],
        mappings: 'CAAA,WACE,SAAS,EAAI,GACX,QAAQ,IAAI,EACd,CAEA,SAAS,IACR,EAAI,SACJ,EAAI,QACL,CAEA,GACD,EAXD',
        x_com_bloomberg_sourcesFunctionMappings: [[
          encodeVlqList([0, 0, 0, 11, 5]),
          encodeVlqList([1, -11, 1, 11, -4]),
          encodeVlqList([1, -10, 1, 2, 2]),
          encodeVlqList([1, 2, 0, 3, 0]),
        ].join(',')],
      });

      const source = '(function(){function o(o){console.log(o)}function n(){o("hello");o("world")}n()})();\n';
      const scopes = '                                                   {                       }';

      const callFrame = await backend.createCallFrame(
          target, {url: URL, content: source + `//# sourceMappingURL=${sourceMapUrl}`}, scopes,
          {url: sourceMapUrl, content: sourceMapContent});

      assert.strictEqual(await resolveFunctionNameAtScopeStart(callFrame), 'main');
    });
  });

  it('ignores the argument name during arrow function name resolution', async () => {
    const sourceMapUrl = 'file:///tmp/example.js.min.map';
    // This was minified with 'terser -m -o example.min.js --source-map "includeSources;url=example.min.js.map"' v5.7.0.
    const sourceMapContent = JSON.stringify({
      version: 3,
      names: ['unminified', 'par1', 'console', 'log'],
      sources: ['index.js'],
      sourcesContent: ['const unminified = par1 => {\n  console.log(par1);\n}\n'],
      mappings: 'AAAA,MAAMA,EAAaC,IACjBC,QAAQC,IAAIF',
    });

    const source = `const o=o=>{console.log(o)};\n//# sourceMappingURL=${sourceMapUrl}`;
    const scopes = '        {                 }';

    const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 42}]);
    const callFrame = await backend.createCallFrame(
        target, {url: URL, content: source}, scopes, {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);

    assert.isNull(await resolveFunctionNameAtScopeStart(callFrame));
  });

  describe('allVariablesAtPosition', () => {
    let script: SDK.Script.Script;

    beforeEach(async () => {
      const originalContent = `
function mulWithOffset(param1, param2, offset) {
  const intermediate = param1 * param2;
  const result = intermediate;
  if (offset !== undefined) {
    const intermediate = result + offset;
    return intermediate;
  }
  return result;
}
`;
      const sourceMapUrl = 'file:///tmp/example.js.min.map';
      // This was minified with 'terser -m -o example.min.js --source-map "includeSources;url=example.min.js.map"' v5.7.0.
      const sourceMapContent = JSON.stringify({
        version: 3,
        names: ['mulWithOffset', 'param1', 'param2', 'offset', 'intermediate', 'result', 'undefined'],
        sources: ['example.js'],
        sourcesContent: [originalContent],
        mappings:
            'AACA,SAASA,cAAcC,EAAQC,EAAQC,GACrC,MAAMC,EAAeH,EAASC,EAC9B,MAAMG,EAASD,EACf,GAAID,IAAWG,UAAW,CACxB,MAAMF,EAAeC,EAASF,EAC9B,OAAOC,CACT,CACA,OAAOC,CACT',
      });

      const scriptContent =
          'function mulWithOffset(n,t,e){const f=n*t;const u=f;if(e!==undefined){const n=u+e;return n}return u}';
      script = await backend.addScript(
          target, {url: 'file:///tmp/bundle.js', content: scriptContent},
          {url: sourceMapUrl, content: sourceMapContent});
    });

    it('has the right mapping on a function scope without shadowing', async () => {
      const location = script.rawLocation(0, 30);  // Beginning of function scope.
      assert.exists(location);

      const mapping = await SourceMapScopes.NamesResolver.allVariablesAtPosition(
          location, backend.universe.debuggerWorkspaceBinding);

      assert.strictEqual(mapping[0].bindings.get('param1'), 'n');
      assert.strictEqual(mapping[0].bindings.get('param2'), 't');
      assert.strictEqual(mapping[0].bindings.get('offset'), 'e');
      assert.strictEqual(mapping[0].bindings.get('intermediate'), 'f');
      assert.strictEqual(mapping[0].bindings.get('result'), 'u');
    });

    it('has the right mapping in a block scope with shadowing in the authored code', async () => {
      const location = script.rawLocation(0, 70);  // Beginning of block scope.
      assert.exists(location);

      const mapping = await SourceMapScopes.NamesResolver.allVariablesAtPosition(
          location, backend.universe.debuggerWorkspaceBinding);

      // Block scope {intermediate} precedes function scope {intermediate} in the scope chain.
      assert.strictEqual(mapping[0].bindings.get('intermediate'), 'n');
      assert.strictEqual(mapping[1].bindings.get('intermediate'), 'f');
      const substituted =
          await Formatter.FormatterWorkerPool.formatterWorkerPool().javaScriptSubstitute('intermediate', mapping);
      assert.strictEqual(substituted, 'n');
    });

    it('has the right mapping in a block scope with shadowing in the compiled code', async () => {
      const location = script.rawLocation(0, 70);  // Beginning of block scope.
      assert.exists(location);

      const mapping = await SourceMapScopes.NamesResolver.allVariablesAtPosition(
          location, backend.universe.debuggerWorkspaceBinding);

      assert.strictEqual(mapping[0].bindings.get('intermediate'), 'n');
      assert.strictEqual(mapping[1].bindings.get('param1'), 'n');
      const substituted = await Formatter.FormatterWorkerPool.formatterWorkerPool().javaScriptSubstitute(
          'param2 + intermediate', mapping);
      assert.strictEqual(substituted, 't + n');
    });

    it('reports all generated names of a scope, even if multiple map to the same authored name', async () => {
      // Both `x1` and `x2` in the block scope map to the authored name `A`, while the function parameter `x2`
      // maps to `B`. Inside the block, `B` must not be substituted with `x2`, since that refers to the block's `x2`.
      const sourceMap = encodeSourceMap([
        '0:11 => example.js:0:11@B',
        '0:22 => example.js:0:22@A',
        '0:27 => example.js:0:27@A',
      ]);
      const scriptContent = 'function f(x2){{const x1=1,x2=2;return x2;}}';
      const blockScript =
          await backend.addScript(target, {url: 'file:///tmp/bundle2.js', content: scriptContent},
                                  {url: 'file:///tmp/example2.js.min.map', content: JSON.stringify(sourceMap)});

      const location = blockScript.rawLocation(0, 32);  // Inside the block scope.
      assert.exists(location);

      const mapping = await SourceMapScopes.NamesResolver.allVariablesAtPosition(
          location, backend.universe.debuggerWorkspaceBinding);

      assert.deepEqual(mapping[0].bindings, new Map<string, string|null>([['A', 'x1']]));
      // `x2` must be reported so that the worker marks the outer `B` -> `x2` binding as shadowed. See the
      // "Scope chain shadowing" tests in Substitute.test.ts.
      assert.sameMembers(mapping[0].generatedNames, ['x1', 'x2']);
      assert.deepEqual(mapping[1].bindings, new Map<string, string|null>([['B', 'x2']]));

      const substituted = await Formatter.FormatterWorkerPool.formatterWorkerPool().javaScriptSubstitute('A', mapping);
      assert.strictEqual(substituted, 'x1');
    });
  });

  describe('getTextFor', () => {
    it('caches Text instances for scripts', async () => {
      const script = await backend.addScript(target, {url: URL, content: 'console.log(42)'}, null);

      const text1 = await SourceMapScopes.NamesResolver.getTextFor(script);
      const text2 = await SourceMapScopes.NamesResolver.getTextFor(script);

      assert.strictEqual(text1, text2);
    });

    it('caches Text instances for UISourceCodes', async () => {
      const {uiSourceCode} = createContentProviderUISourceCode(
          {target, url: URL, mimeType: 'text/typescript', content: 'console.log(42)'});

      const text1 = await SourceMapScopes.NamesResolver.getTextFor(uiSourceCode);
      const text2 = await SourceMapScopes.NamesResolver.getTextFor(uiSourceCode);

      assert.strictEqual(text1, text2);
    });
  });

  describe('resolveScopeChain', () => {
    it('respects the hostConfig.devToolsSourceMapScopesInSourcesPanel flag gate', async () => {
      const sourceMapUrl = 'file:///tmp/example.js.min.map';
      const builder = new ScopesCodec.ScopeInfoBuilder();
      builder.startSource()
          .startScope(0, 0, {kind: 'global', key: 'global'})
          .startScope(0, 0,
                      {kind: 'function', name: 'authoredFn', isStackFrame: true, variables: ['mappedVar'], key: 'fn'})
          .endScope(0, 30)
          .endScope(0, 30)
          .endSource();
      builder.startRange(0, 0, {scopeKey: 'global'})
          .startRange(0, 0, {scopeKey: 'fn', isStackFrame: true, values: ['o']})
          .endRange(0, 30)
          .endRange(0, 30);

      const baseMap = encodeSourceMap(['0:0 => index.js:0:0', '0:11 => index.js:0:11@par1']);
      const map = ScopesCodec.encode(builder.build(), baseMap as ScopesCodec.SourceMapJson);
      const sourceMapContent = JSON.stringify(map);

      const source = `function f(o){console.log(o)}f(1);\n//# sourceMappingURL=${sourceMapUrl}`;
      const scopes = '          {  <             >}';
      const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 1}]);
      const callFrame = await backend.createCallFrame(target, {url: URL, content: source}, scopes,
                                                      {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);

      // When disabled, falls back to ScopeWithSourceMappedVariables
      updateHostConfig({devToolsSourceMapScopesInSourcesPanel: {enabled: false}});
      const disabledChain =
          await SourceMapScopes.NamesResolver.resolveScopeChain(callFrame, backend.universe.debuggerWorkspaceBinding);
      assert.notInstanceOf(disabledChain[0], SDK.SourceMapScopeChainEntry.SourceMapScopeChainEntry);

      // When enabled, returns SourceMapScopeChainEntry
      updateHostConfig({devToolsSourceMapScopesInSourcesPanel: {enabled: true}});
      const enabledChain =
          await SourceMapScopes.NamesResolver.resolveScopeChain(callFrame, backend.universe.debuggerWorkspaceBinding);
      assert.instanceOf(enabledChain[0], SDK.SourceMapScopeChainEntry.SourceMapScopeChainEntry);
      assert.strictEqual(enabledChain[0].name(), 'authoredFn');
    });

    it('awaits sourceMapForClientPromise when script.sourceMap() is not yet loaded', async () => {
      updateHostConfig({devToolsSourceMapScopesInSourcesPanel: {enabled: true}});
      const sourceMapUrl = 'file:///tmp/example.js.min.map';
      const builder = new ScopesCodec.ScopeInfoBuilder();
      builder.startSource()
          .startScope(0, 0, {kind: 'global', key: 'global'})
          .startScope(0, 0, {kind: 'function', name: 'lazyFn', isStackFrame: true, variables: ['lazyVar'], key: 'fn'})
          .endScope(0, 30)
          .endScope(0, 30)
          .endSource();
      builder.startRange(0, 0, {scopeKey: 'global'})
          .startRange(0, 0, {scopeKey: 'fn', isStackFrame: true, values: ['o']})
          .endRange(0, 30)
          .endRange(0, 30);

      const baseMap = encodeSourceMap(['0:0 => index.js:0:0']);
      const map = ScopesCodec.encode(builder.build(), baseMap as ScopesCodec.SourceMapJson);
      const sourceMapContent = JSON.stringify(map);

      const source = `function f(o){console.log(o)}f(1);\n//# sourceMappingURL=${sourceMapUrl}`;
      const scopes = '          {  <             >}';
      const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 1}]);
      const callFrame = await backend.createCallFrame(target, {url: URL, content: source}, scopes,
                                                      {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);

      const actualSourceMap = callFrame.script.sourceMap();
      assert.isDefined(actualSourceMap);

      // Simulate source map not yet loaded on script, requiring sourceMapForClientPromise
      sinon.stub(callFrame.script, 'sourceMap').returns(undefined);
      const promiseStub =
          sinon.stub(callFrame.debuggerModel.sourceMapManager(), 'sourceMapForClientPromise').resolves(actualSourceMap);

      const resolvedChain =
          await SourceMapScopes.NamesResolver.resolveScopeChain(callFrame, backend.universe.debuggerWorkspaceBinding);
      sinon.assert.calledOnceWithExactly(promiseStub, callFrame.script);
      assert.instanceOf(resolvedChain[0], SDK.SourceMapScopeChainEntry.SourceMapScopeChainEntry);
      assert.strictEqual(resolvedChain[0].name(), 'lazyFn');
    });

    it('falls back to ScopeWithSourceMappedVariables when source map has scopes without variables or bindings',
       async () => {
         updateHostConfig({devToolsSourceMapScopesInSourcesPanel: {enabled: true}});
         const sourceMapUrl = 'file:///tmp/example.js.min.map';
         const builder = new ScopesCodec.ScopeInfoBuilder();
         builder.startSource()
             .startScope(0, 0, {kind: 'global', key: 'global'})
             .startScope(0, 0, {kind: 'function', name: 'onlyNameNoVars', isStackFrame: true, key: 'fn'})
             .endScope(0, 30)
             .endScope(0, 30)
             .endSource();
         builder.startRange(0, 0, {scopeKey: 'global'})
             .startRange(0, 0, {scopeKey: 'fn', isStackFrame: true})
             .endRange(0, 30)
             .endRange(0, 30);

         const baseMap = encodeSourceMap(['0:0 => index.js:0:0', '0:11 => index.js:0:11@mappedParam']);
         const map = ScopesCodec.encode(builder.build(), baseMap as ScopesCodec.SourceMapJson);
         const sourceMapContent = JSON.stringify(map);

         const source = `function f(o){console.log(o)}f(1);\n//# sourceMappingURL=${sourceMapUrl}`;
         const scopes = '          {  <             >}';
         const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 123}]);
         const callFrame = await backend.createCallFrame(target, {url: URL, content: source}, scopes,
                                                         {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);

         const resolvedChain = await SourceMapScopes.NamesResolver.resolveScopeChain(
             callFrame, backend.universe.debuggerWorkspaceBinding);
         assert.notInstanceOf(resolvedChain[0], SDK.SourceMapScopeChainEntry.SourceMapScopeChainEntry);
         const props = await resolvedChain[0].object().getAllProperties(false, false);
         const mappedProp = props.properties?.find(p => p.name === 'mappedParam');
         assert.isDefined(mappedProp);
         assert.strictEqual(mappedProp?.value?.value, 123);
       });

    it('omits scopes with an emptyReason in the legacy chain', async () => {
      const sourceMapUrl = 'file:///tmp/example.js.min.map';
      const sourceMap = encodeSourceMap([
        '0:0 => index.js:0:0',
        '0:11 => index.js:0:11@par1',
      ]);
      const sourceMapContent = JSON.stringify(sourceMap);

      const source = `function f(o){{}console.log(o)}f(1);\n//# sourceMappingURL=${sourceMapUrl}`;
      const scopes = '          {   < >              }';

      const emptyObject = backend.createSimpleRemoteObject([]);
      const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 1}]);
      const callFrame = await backend.createCallFrame(
          target, {url: URL, content: source}, scopes, {url: sourceMapUrl, content: sourceMapContent},
          [emptyObject, scopeObject], [Protocol.Debugger.ScopeEmptyReason.NoVariables, undefined]);

      assert.lengthOf((await callFrame.scopeChain()), 2);

      const resolvedScopeChain =
          await SourceMapScopes.NamesResolver.resolveScopeChain(callFrame, backend.universe.debuggerWorkspaceBinding);

      assert.lengthOf(resolvedScopeChain, 1);
      assert.strictEqual(resolvedScopeChain[0].type(), Protocol.Debugger.ScopeType.Local);
    });

    it('omits scopes where all variables are unavailable in the legacy chain', async () => {
      const source = 'function outer() { function inner() { {} } }';
      const scopes = '                 [                  { <> } ]';

      const callFrame = await backend.createCallFrame(target, {url: URL, content: source}, scopes, null, [], [
        Protocol.Debugger.ScopeEmptyReason.AllUnavailable,
        undefined,
        Protocol.Debugger.ScopeEmptyReason.AllUnavailable,
      ]);

      assert.lengthOf((await callFrame.scopeChain()), 3);

      const resolvedScopeChain =
          await SourceMapScopes.NamesResolver.resolveScopeChain(callFrame, backend.universe.debuggerWorkspaceBinding);

      assert.lengthOf(resolvedScopeChain, 1);
      assert.strictEqual(resolvedScopeChain[0].type(), Protocol.Debugger.ScopeType.Local);
    });

    it('retains the Local scope in the legacy chain even if it has an emptyReason', async () => {
      const source = 'function f() { {} }';
      const scopes = '          {   < >}';

      const callFrame = await backend.createCallFrame(
          target, {url: URL, content: source}, scopes, null, [],
          [Protocol.Debugger.ScopeEmptyReason.NoVariables, Protocol.Debugger.ScopeEmptyReason.NoVariables]);

      assert.lengthOf((await callFrame.scopeChain()), 2);
      assert.strictEqual((await callFrame.scopeChain())[0].type(), Protocol.Debugger.ScopeType.Block);
      assert.strictEqual((await callFrame.scopeChain())[1].type(), Protocol.Debugger.ScopeType.Local);

      const resolvedScopeChain =
          await SourceMapScopes.NamesResolver.resolveScopeChain(callFrame, backend.universe.debuggerWorkspaceBinding);

      assert.lengthOf(resolvedScopeChain, 1);
      assert.strictEqual(resolvedScopeChain[0].type(), Protocol.Debugger.ScopeType.Local);
    });

    function createProtocolScope(type: Protocol.Debugger.ScopeType,
                                 emptyReason?: Protocol.Debugger.ScopeEmptyReason): Protocol.Debugger.Scope {
      return {type, object: {type: Protocol.Runtime.RemoteObjectType.Object}, emptyReason};
    }

    async function createCallFrameWithScopes(scopeChain: Protocol.Debugger.Scope[]):
        Promise<SDK.DebuggerModel.CallFrame> {
      const script = await backend.addScript(target, {url: URL, content: 'export const x = 1;'}, null);
      const payload: Protocol.Debugger.CallFrame = {
        callFrameId: '0' as Protocol.Debugger.CallFrameId,
        functionName: '',
        location: {scriptId: script.scriptId, lineNumber: 0, columnNumber: 0},
        url: script.sourceURL,
        scopeChain,
        this: {type: Protocol.Runtime.RemoteObjectType.Undefined},
        canBeRestarted: false,
      };
      return new SDK.DebuggerModel.CallFrame(script.debuggerModel, script, payload, 0);
    }

    it('retains an empty Module scope in the legacy chain when paused at the module top-level', async () => {
      const callFrame = await createCallFrameWithScopes([
        createProtocolScope(Protocol.Debugger.ScopeType.Module, Protocol.Debugger.ScopeEmptyReason.AllUnavailable),
        createProtocolScope(Protocol.Debugger.ScopeType.Global),
      ]);
      assert.isUndefined(await localScope(callFrame));

      const resolvedScopeChain =
          await SourceMapScopes.NamesResolver.resolveScopeChain(callFrame, backend.universe.debuggerWorkspaceBinding);

      assert.deepEqual(resolvedScopeChain.map(scope => scope.type()),
                       [Protocol.Debugger.ScopeType.Module, Protocol.Debugger.ScopeType.Global]);
    });

    it('omits an empty Module scope in the legacy chain when paused inside a function', async () => {
      const callFrame = await createCallFrameWithScopes([
        createProtocolScope(Protocol.Debugger.ScopeType.Local),
        createProtocolScope(Protocol.Debugger.ScopeType.Module, Protocol.Debugger.ScopeEmptyReason.NoVariables),
        createProtocolScope(Protocol.Debugger.ScopeType.Global),
      ]);
      assert.exists(await localScope(callFrame));

      const resolvedScopeChain =
          await SourceMapScopes.NamesResolver.resolveScopeChain(callFrame, backend.universe.debuggerWorkspaceBinding);

      assert.deepEqual(resolvedScopeChain.map(scope => scope.type()),
                       [Protocol.Debugger.ScopeType.Local, Protocol.Debugger.ScopeType.Global]);
    });
  });

  describe('resolveThisObject', () => {
    it('ignores innermost empty block scopes and resolves this from the enclosing function scope', async () => {
      const sourceMapUrl = 'file:///tmp/example.js.min.map';
      const sourceMap = encodeSourceMap([
        '0:0 => index.js:0:0',
        '1:2 => index.js:1:2',
        '2:9 => index.js:2:9@this',
      ]);
      const sourceMapContent = JSON.stringify(sourceMap);

      const source = [
        'function f() {',
        '  {}',
        '  return _this;',
        '}',
        `//# sourceMappingURL=${sourceMapUrl}`,
      ].join('\n');
      const scopes = [
        '          {',
        '  <>',
        '',
        '}',
      ].join('\n');

      const expectedThis = {
        type: Protocol.Runtime.RemoteObjectType.Object,
        description: 'resolved-this',
      } as Protocol.Runtime.RemoteObject;
      backend.cdpConnection.setSuccessHandler('Debugger.evaluateOnCallFrame', request => {
        assert.strictEqual(request.expression, '_this');
        return {result: expectedThis};
      });

      const callFrame = await backend.createCallFrame(target, {url: URL, content: source}, scopes,
                                                      {url: sourceMapUrl, content: sourceMapContent}, [],
                                                      [Protocol.Debugger.ScopeEmptyReason.NoVariables, undefined]);

      const resolvedThis =
          await SourceMapScopes.NamesResolver.resolveThisObject(callFrame, backend.universe.debuggerWorkspaceBinding);

      assert.strictEqual(resolvedThis?.description, 'resolved-this');
    });

    it('falls back to callFrame.thisObject() when the Local scope has no this mapping', async () => {
      const source = 'function f() { {} }';
      const scopes = '          {   < >}';

      const callFrame = await backend.createCallFrame(
          target, {url: URL, content: source}, scopes, null, [],
          [Protocol.Debugger.ScopeEmptyReason.NoVariables, Protocol.Debugger.ScopeEmptyReason.NoVariables]);

      const resolvedThis =
          await SourceMapScopes.NamesResolver.resolveThisObject(callFrame, backend.universe.debuggerWorkspaceBinding);

      assert.isNotNull(resolvedThis);
      assert.strictEqual(resolvedThis?.type, callFrame.thisObject()?.type);
    });

    it('does not resolve this from the enclosing closure scope when paused in an empty inner function', async () => {
      const sourceMapUrl = 'file:///tmp/example.js.min.map';
      const sourceMap = encodeSourceMap([
        '0:0 => index.js:0:0',
        '1:2 => index.js:1:2',
        '2:9 => index.js:2:9@this',
        '3:2 => index.js:3:2',
      ]);
      const sourceMapContent = JSON.stringify(sourceMap);

      const source = [
        'function outer() {',
        '  {}',
        '  return _this;',
        '  function inner() {',
        '  }',
        '}',
        `//# sourceMappingURL=${sourceMapUrl}`,
      ].join('\n');
      const scopes = [
        '                 [',
        '',
        '',
        '                   {',
        '  }',
        ']',
      ].join('\n');

      backend.cdpConnection.setHandler('Debugger.evaluateOnCallFrame', () => {
        assert.fail('Should not evaluate this on call frame for empty inner function');
      });

      const callFrame = await backend.createCallFrame(target, {url: URL, content: source}, scopes,
                                                      {url: sourceMapUrl, content: sourceMapContent}, [],
                                                      [Protocol.Debugger.ScopeEmptyReason.NoVariables, undefined]);

      const resolvedThis =
          await SourceMapScopes.NamesResolver.resolveThisObject(callFrame, backend.universe.debuggerWorkspaceBinding);

      assert.isNotNull(resolvedThis);
      assert.strictEqual(resolvedThis?.type, callFrame.thisObject()?.type);
    });
  });

  describe('allVariablesInCallFrame', () => {
    it('uses source map scope binding expressions when devToolsSourceMapScopesInSourcesPanel is enabled', async () => {
      const sourceMapUrl = 'file:///tmp/example.js.min.map';
      const builder = new ScopesCodec.ScopeInfoBuilder();
      builder.startSource()
          .startScope(0, 0, {kind: 'global', key: 'global'})
          .startScope(0, 0, {
            kind: 'function',
            name: 'fn',
            isStackFrame: true,
            variables: ['origParam', 'importedVal', 'computedVal', 'this'],
            key: 'fn',
          })
          .endScope(0, 40)
          .endScope(0, 40)
          .endSource();
      builder.startRange(0, 0, {scopeKey: 'global'})
          .startRange(0, 0, {scopeKey: 'fn', isStackFrame: true, values: ['o', '_mod.imported', 'o + 1', '_this']})
          .endRange(0, 40)
          .endRange(0, 40);

      const baseMap = encodeSourceMap(['0:0 => index.js:0:0', '0:11 => index.js:0:11@legacyParam']);
      const map = ScopesCodec.encode(builder.build(), baseMap as ScopesCodec.SourceMapJson);
      const sourceMapContent = JSON.stringify(map);

      const source = `function f(o){console.log(o)}f(1);\n//# sourceMappingURL=${sourceMapUrl}`;
      const scopes = '          {  <             >}';
      const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 42}]);

      // 1. With flag disabled: falls back to legacy mapping ('legacyParam' -> 'o')
      updateHostConfig({devToolsSourceMapScopesInSourcesPanel: {enabled: false}});
      const callFrameDisabled = await backend.createCallFrame(
          target, {url: URL, content: source}, scopes, {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);
      const disabledMap = await SourceMapScopes.NamesResolver.allVariablesInCallFrame(
          callFrameDisabled, backend.universe.debuggerWorkspaceBinding);
      assert.strictEqual(disabledMap[0].bindings.get('legacyParam'), 'o');
      assert.isFalse(disabledMap[0].bindings.has('importedVal'));

      // 2. With flag enabled: uses source map scope binding expressions and substitutes accurately
      updateHostConfig({devToolsSourceMapScopesInSourcesPanel: {enabled: true}});
      const callFrameEnabled = await backend.createCallFrame(
          target, {url: URL, content: source}, scopes, {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);
      const enabledMap = await SourceMapScopes.NamesResolver.allVariablesInCallFrame(
          callFrameEnabled, backend.universe.debuggerWorkspaceBinding);
      assert.strictEqual(enabledMap[0].bindings.get('origParam'), 'o');
      assert.strictEqual(enabledMap[0].bindings.get('importedVal'), '_mod.imported');
      assert.strictEqual(enabledMap[0].bindings.get('computedVal'), 'o + 1');
      assert.strictEqual(enabledMap[0].bindings.get('this'), '_this');

      const substituted = await Formatter.FormatterWorkerPool.formatterWorkerPool().javaScriptSubstitute(
          'importedVal.foo + computedVal * 2 + this.bar', enabledMap);
      assert.strictEqual(substituted, '_mod.imported.foo + (o + 1) * 2 + _this.bar');
    });

    it('ignores inner block scopes when paused on a return statement', async () => {
      updateHostConfig({devToolsSourceMapScopesInSourcesPanel: {enabled: true}});
      const sourceMapUrl = 'file:///tmp/example.js.min.map';
      const builder = new ScopesCodec.ScopeInfoBuilder();
      builder.startSource()
          .startScope(0, 0, {kind: 'function', isStackFrame: true, variables: ['x', 'fnVar'], key: 'fn'})
          .startScope(0, 14, {kind: 'block', variables: ['x', 'blockVar'], key: 'block'})
          .endScope(0, 28)
          .endScope(0, 30)
          .endSource();
      builder.startRange(0, 0, {scopeKey: 'fn', isStackFrame: true, values: ['fn_x', 'fn_v']})
          .startRange(0, 14, {scopeKey: 'block', values: ['block_x', 'block_v']})
          .endRange(0, 28)
          .endRange(0, 30);

      const baseMap = encodeSourceMap(['0:0 => index.js:0:0']);
      const map = ScopesCodec.encode(builder.build(), baseMap as ScopesCodec.SourceMapJson);
      const sourceMapContent = JSON.stringify(map);

      const source = `function f(o){console.log(o)}f(1);\n//# sourceMappingURL=${sourceMapUrl}`;
      const scopes = '          {  <             >}';
      const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 1}]);
      const callFrame = await backend.createCallFrame(target, {url: URL, content: source}, scopes,
                                                      {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);
      sinon.stub(callFrame, 'returnValue').returns(new SDK.RemoteObject.LocalJSONObject(42));

      const frameMap = await SourceMapScopes.NamesResolver.allVariablesInCallFrame(
          callFrame, backend.universe.debuggerWorkspaceBinding);
      assert.deepEqual(frameMap, [
        {bindings: new Map<string, string|null>([['x', 'fn_x'], ['fnVar', 'fn_v']]), generatedNames: []},
      ]);
    });

    it('awaits sourceMapForClientPromise when source map is not yet attached to script', async () => {
      updateHostConfig({devToolsSourceMapScopesInSourcesPanel: {enabled: true}});
      const sourceMapUrl = 'file:///tmp/example.js.min.map';
      const builder = new ScopesCodec.ScopeInfoBuilder();
      builder.startSource()
          .startScope(0, 0, {kind: 'global', key: 'global'})
          .startScope(0, 0, {kind: 'function', isStackFrame: true, variables: ['lazyVar'], key: 'fn'})
          .endScope(0, 30)
          .endScope(0, 30)
          .endSource();
      builder.startRange(0, 0, {scopeKey: 'global'})
          .startRange(0, 0, {scopeKey: 'fn', isStackFrame: true, values: ['_lazy.val']})
          .endRange(0, 30)
          .endRange(0, 30);

      const baseMap = encodeSourceMap(['0:0 => index.js:0:0']);
      const map = ScopesCodec.encode(builder.build(), baseMap as ScopesCodec.SourceMapJson);
      const sourceMapContent = JSON.stringify(map);

      const source = `function f(o){console.log(o)}f(1);\n//# sourceMappingURL=${sourceMapUrl}`;
      const scopes = '          {  <             >}';
      const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 1}]);
      const callFrame = await backend.createCallFrame(target, {url: URL, content: source}, scopes,
                                                      {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);

      const actualSourceMap = callFrame.script.sourceMap();
      assert.isDefined(actualSourceMap);

      sinon.stub(callFrame.script, 'sourceMap').returns(undefined);
      const promiseStub =
          sinon.stub(callFrame.debuggerModel.sourceMapManager(), 'sourceMapForClientPromise').resolves(actualSourceMap);

      const frameMap = await SourceMapScopes.NamesResolver.allVariablesInCallFrame(
          callFrame, backend.universe.debuggerWorkspaceBinding);
      assert.strictEqual(frameMap[0].bindings.get('lazyVar'), '_lazy.val');

      const posMap = await SourceMapScopes.NamesResolver.allVariablesAtPosition(
          callFrame.location(), backend.universe.debuggerWorkspaceBinding);
      assert.strictEqual(posMap[0].bindings.get('lazyVar'), '_lazy.val');
      sinon.assert.calledTwice(promiseStub);
    });

    it('falls back to legacy resolution when source map scopes have no variables or bindings', async () => {
      updateHostConfig({devToolsSourceMapScopesInSourcesPanel: {enabled: true}});
      const sourceMapUrl = 'file:///tmp/example.js.min.map';
      const builder = new ScopesCodec.ScopeInfoBuilder();
      builder.startSource()
          .startScope(0, 0, {kind: 'global', key: 'global'})
          .startScope(0, 0, {kind: 'function', name: 'onlyName', isStackFrame: true, key: 'fn'})
          .endScope(0, 30)
          .endScope(0, 30)
          .endSource();
      builder.startRange(0, 0, {scopeKey: 'global'})
          .startRange(0, 0, {scopeKey: 'fn', isStackFrame: true})
          .endRange(0, 30)
          .endRange(0, 30);

      const baseMap = encodeSourceMap(['0:0 => index.js:0:0', '0:11 => index.js:0:11@legacyParam']);
      const map = ScopesCodec.encode(builder.build(), baseMap as ScopesCodec.SourceMapJson);
      const sourceMapContent = JSON.stringify(map);

      const source = `function f(o){console.log(o)}f(1);\n//# sourceMappingURL=${sourceMapUrl}`;
      const scopes = '          {  <             >}';
      const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 123}]);
      const callFrame = await backend.createCallFrame(target, {url: URL, content: source}, scopes,
                                                      {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);

      const frameMap = await SourceMapScopes.NamesResolver.allVariablesInCallFrame(
          callFrame, backend.universe.debuggerWorkspaceBinding);
      assert.strictEqual(frameMap[0].bindings.get('legacyParam'), 'o');

      const posMap = await SourceMapScopes.NamesResolver.allVariablesAtPosition(
          callFrame.location(), backend.universe.debuggerWorkspaceBinding);
      assert.strictEqual(posMap[0].bindings.get('legacyParam'), 'o');
    });

    it('resolves variable mappings for virtual call frames of inlined functions', async () => {
      updateHostConfig({devToolsSourceMapScopesInSourcesPanel: {enabled: true}});
      const sourceMapUrl = 'file:///tmp/example.js.min.map';
      const builder = new ScopesCodec.ScopeInfoBuilder();
      builder.startSource()
          .startScope(0, 0, {kind: 'global', variables: ['globalVar'], key: 'global'})
          .startScope(1, 0, {kind: 'function', name: 'inner', isStackFrame: true, variables: ['x'], key: 'inner'})
          .endScope(3, 0)
          .startScope(5, 0, {kind: 'function', name: 'outer', isStackFrame: true, variables: ['x', 'y'], key: 'outer'})
          .startScope(6, 0, {kind: 'block', variables: ['blockVar'], key: 'block'})
          .endScope(8, 0)
          .endScope(9, 0)
          .endScope(12, 0)
          .endSource();

      builder.startRange(0, 0, {scopeKey: 'global', values: ['g']})
          .startRange(0, 0, {
            scopeKey: 'outer',
            callSite: {sourceIndex: 0, line: 11, column: 0},
            values: ['outer_x', 'outer_y'],
          })
          .startRange(0, 0, {scopeKey: 'block', values: ['b']})
          .startRange(0, 0, {
            scopeKey: 'inner',
            callSite: {sourceIndex: 0, line: 7, column: 4},
            values: ['inner_x'],
          })
          .endRange(0, 30)
          .endRange(0, 30)
          .endRange(0, 30)
          .endRange(0, 30);

      const baseMap = encodeSourceMap(['0:0 => index.js:0:0']);
      const map = ScopesCodec.encode(builder.build(), baseMap as ScopesCodec.SourceMapJson);
      const sourceMapContent = JSON.stringify(map);

      const source = `function f(o){console.log(o)}f(1);\n//# sourceMappingURL=${sourceMapUrl}`;
      const scopes = '          {  <             >}';
      const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 1}]);
      const innerCallFrame = await backend.createCallFrame(
          target, {url: URL, content: source}, scopes, {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);
      const outerCallFrame = innerCallFrame.createVirtualCallFrame(1, 'outer');
      const globalCallFrame = innerCallFrame.createVirtualCallFrame(2, '');

      const expectedInnerMappings: Formatter.FormatterWorkerPool.ScopeVariableMapping[] = [
        {bindings: new Map([['x', 'inner_x']]), generatedNames: []},
        {bindings: new Map([['globalVar', 'g']]), generatedNames: []},
      ];
      assert.deepEqual(await SourceMapScopes.NamesResolver.allVariablesInCallFrame(
                           innerCallFrame, backend.universe.debuggerWorkspaceBinding),
                       expectedInnerMappings);
      assert.deepEqual(await SourceMapScopes.NamesResolver.allVariablesAtPosition(
                           innerCallFrame.location(), backend.universe.debuggerWorkspaceBinding),
                       expectedInnerMappings);

      const expectedOuterMappings: Formatter.FormatterWorkerPool.ScopeVariableMapping[] = [
        {bindings: new Map([['blockVar', 'b']]), generatedNames: []},
        {bindings: new Map([['x', 'outer_x'], ['y', 'outer_y']]), generatedNames: []},
        {bindings: new Map([['globalVar', 'g']]), generatedNames: []},
      ];
      assert.deepEqual(await SourceMapScopes.NamesResolver.allVariablesInCallFrame(
                           outerCallFrame, backend.universe.debuggerWorkspaceBinding),
                       expectedOuterMappings);
      assert.deepEqual(await SourceMapScopes.NamesResolver.allVariablesAtPosition(
                           outerCallFrame.location(), backend.universe.debuggerWorkspaceBinding),
                       expectedOuterMappings);

      const expectedGlobalMappings: Formatter.FormatterWorkerPool.ScopeVariableMapping[] = [
        {bindings: new Map([['globalVar', 'g']]), generatedNames: []},
      ];
      assert.deepEqual(await SourceMapScopes.NamesResolver.allVariablesInCallFrame(
                           globalCallFrame, backend.universe.debuggerWorkspaceBinding),
                       expectedGlobalMappings);
      assert.deepEqual(await SourceMapScopes.NamesResolver.allVariablesAtPosition(
                           globalCallFrame.location(), backend.universe.debuggerWorkspaceBinding),
                       expectedGlobalMappings);
    });

    it('ignores scopes with an emptyReason in the legacy chain', async () => {
      const sourceMapUrl = 'file:///tmp/example.js.min.map';
      const sourceMap = encodeSourceMap([
        '0:0 => index.js:0:0',
        '0:9 => index.js:0:9@f',
        '0:11 => index.js:0:11@par1',
        '0:16 => index.js:0:16',
        '0:23 => index.js:0:23@par1',
      ]);
      const sourceMapContent = JSON.stringify(sourceMap);

      const source = `function f(o){{}return o;}f(1);\n//# sourceMappingURL=${sourceMapUrl}`;
      const scopes = '          {   < >        }';

      const emptyObject = backend.createSimpleRemoteObject([]);
      const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 42}]);
      const callFrame = await backend.createCallFrame(
          target, {url: URL, content: source}, scopes, {url: sourceMapUrl, content: sourceMapContent},
          [emptyObject, scopeObject], [Protocol.Debugger.ScopeEmptyReason.NoVariables, undefined]);

      const variableMap = await SourceMapScopes.NamesResolver.allVariablesInCallFrame(
          callFrame, backend.universe.debuggerWorkspaceBinding);

      assert.deepEqual(variableMap, [{bindings: new Map<string, string|null>([['par1', 'o']]), generatedNames: ['o']}]);
    });
  });

  describe('allVariablesAtPosition with source map scopes', () => {
    it('resolves sub-range bindings and detects generated-code shadowing for breakpoint positions', async () => {
      updateHostConfig({devToolsSourceMapScopesInSourcesPanel: {enabled: true}});
      const sourceMapUrl = 'file:///tmp/example.js.min.map';
      const builder = new ScopesCodec.ScopeInfoBuilder();
      builder.startSource()
          .startScope(0, 0, {kind: 'function', isStackFrame: true, variables: ['origA', 'origB'], key: 'fn'})
          .startScope(1, 0, {kind: 'block', variables: ['innerA'], key: 'block'})
          .endScope(3, 0)
          .endScope(5, 0)
          .endSource();

      // 0         1         2         3         4         5
      // 012345678901234567890123456789012345678901234567890123456
      // function f(a, b) { { let a = 99; console.log(a, b); } }
      builder
          .startRange(0, 0, {
            scopeKey: 'fn',
            isStackFrame: true,
            values: [
              'a',
              [
                {from: {line: 0, column: 0}, to: {line: 0, column: 19}, value: 'b'},
                {from: {line: 0, column: 19}, to: {line: 0, column: 55}, value: 'b.val'},
              ],
            ],
          })
          .startRange(0, 19, {scopeKey: 'block', values: ['a']})
          .endRange(0, 53)
          .endRange(0, 55);

      const baseMap = encodeSourceMap(['0:0 => index.js:0:0']);
      const map = ScopesCodec.encode(builder.build(), baseMap as ScopesCodec.SourceMapJson);
      const sourceMapContent = JSON.stringify(map);

      const source = `function f(a, b) { { let a = 99; console.log(a, b); } }\n//# sourceMappingURL=${sourceMapUrl}`;
      const scopes = '                {  <                                > }';
      const scopeObject = backend.createSimpleRemoteObject([]);
      const callFrame = await backend.createCallFrame(target, {url: URL, content: source}, scopes,
                                                      {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);
      const script = callFrame.script;

      // Position before inner block (column 18): origA -> 'a', origB -> 'b'
      const locBefore = new SDK.DebuggerModel.Location(callFrame.debuggerModel, script.scriptId, 0, 18);
      const mapBefore = await SourceMapScopes.NamesResolver.allVariablesAtPosition(
          locBefore, backend.universe.debuggerWorkspaceBinding);
      assert.strictEqual(mapBefore[0].bindings.get('origA'), 'a');
      assert.strictEqual(mapBefore[0].bindings.get('origB'), 'b');

      // Position inside inner block (column 35): inner scope {innerA -> 'a'} precedes outer scope {origA -> 'a', origB -> 'b.val'}
      const locInside = new SDK.DebuggerModel.Location(callFrame.debuggerModel, script.scriptId, 0, 35);
      const mapInside = await SourceMapScopes.NamesResolver.allVariablesAtPosition(
          locInside, backend.universe.debuggerWorkspaceBinding);
      assert.strictEqual(mapInside[0].bindings.get('innerA'), 'a');
      assert.strictEqual(mapInside[1].bindings.get('origA'), 'a');
      assert.strictEqual(mapInside[1].bindings.get('origB'), 'b.val');

      const substituted =
          await Formatter.FormatterWorkerPool.formatterWorkerPool().javaScriptSubstitute('innerA + origB', mapInside);
      assert.strictEqual(substituted, 'a + b.val');
    });
  });

  describe('inline scripts with line and column offsets', () => {
    // V8 reports locations in inline <script>s (without `//# sourceURL`) relative to the surrounding
    // document, while source maps and the script text are relative to the start of the script.
    const INLINE_SCRIPT = {url: 'http://example.com/index.html', startLine: 4, startColumn: 10};
    const sourceMapUrl = 'file:///tmp/example.js.min.map';

    it('resolves the scope chain and binding expressions from source map scopes', async () => {
      updateHostConfig({devToolsSourceMapScopesInSourcesPanel: {enabled: true}});
      const builder = new ScopesCodec.ScopeInfoBuilder();
      builder.startSource()
          .startScope(0, 0, {kind: 'global', key: 'global'})
          .startScope(
              0, 10,
              {kind: 'function', name: 'authoredFn', isStackFrame: true, variables: ['authoredParam'], key: 'fn'})
          .startScope(1, 2, {kind: 'block', variables: ['authoredLocal'], key: 'block'})
          .endScope(4, 3)
          .endScope(5, 1)
          .endScope(7, 0)
          .endSource();
      builder.startRange(0, 0, {scopeKey: 'global'})
          .startRange(0, 10, {scopeKey: 'fn', isStackFrame: true, values: ['o']})
          .startRange(1, 2, {
            scopeKey: 'block',
            values: [[
              {from: {line: 1, column: 2}, to: {line: 3, column: 0}, value: 'earlyB'},
              {from: {line: 3, column: 0}, to: {line: 4, column: 3}, value: 'b'},
            ]],
          })
          .endRange(4, 3)
          .endRange(5, 1)
          .endRange(7, 0);
      const map =
          ScopesCodec.encode(builder.build(), encodeSourceMap(['0:0 => index.js:0:0']) as ScopesCodec.SourceMapJson);

      const source = [
        'function f(o) {',
        '  {',
        '    let b = o + 1;',
        '    console.log(b);',
        '  }',
        '}',
        `//# sourceMappingURL=${sourceMapUrl}`,
      ].join('\n');
      const scopes = [
        '          {',
        '  <',
        '',
        '',
        '  >',
        '}',
      ].join('\n');

      const evaluations: Array<{expression: string, scopeNumber?: number}> = [];
      backend.cdpConnection.setSuccessHandler('Debugger.evaluateOnCallFrame', ({expression, scopeNumber}) => {
        evaluations.push({expression, scopeNumber});
        return {result: backend.createSimpleRemoteObject([{name: '0', value: 42}])};
      });

      const callFrame = await backend.createCallFrame(target, {...INLINE_SCRIPT, content: source}, scopes,
                                                      {url: sourceMapUrl, content: JSON.stringify(map)});
      assert.deepEqual(callFrame.location().payload(),
                       {scriptId: callFrame.script.scriptId, lineNumber: 5, columnNumber: 2});

      const scopeChain =
          await SourceMapScopes.NamesResolver.resolveScopeChain(callFrame, backend.universe.debuggerWorkspaceBinding);
      assert.deepEqual(scopeChain.slice(0, 2).map(scope => [scope.type(), scope.name()]), [
        [Protocol.Debugger.ScopeType.Block, undefined],
        [Protocol.Debugger.ScopeType.Local, 'authoredFn'],
      ]);

      // Evaluates the binding expression for the paused position in the matching V8 scope.
      await scopeChain[0].object().getAllProperties(false, false);
      await scopeChain[1].object().getAllProperties(false, false);
      assert.deepEqual(evaluations, [
        {expression: '({__proto__: null, ...(() => { try { return {0: (earlyB)}; } catch {} })()})', scopeNumber: 0},
        {expression: '({__proto__: null, ...(() => { try { return {0: (o)}; } catch {} })()})', scopeNumber: 1},
      ]);

      const expectedMappings: Formatter.FormatterWorkerPool.ScopeVariableMapping[] = [
        {bindings: new Map([['authoredLocal', 'earlyB']]), generatedNames: []},
        {bindings: new Map([['authoredParam', 'o']]), generatedNames: []},
        {bindings: new Map(), generatedNames: []},
      ];
      assert.deepEqual(await SourceMapScopes.NamesResolver.allVariablesInCallFrame(
                           callFrame, backend.universe.debuggerWorkspaceBinding),
                       expectedMappings);
      assert.deepEqual(await SourceMapScopes.NamesResolver.allVariablesAtPosition(
                           callFrame.location(), backend.universe.debuggerWorkspaceBinding),
                       expectedMappings);
    });

    it('resolves variable names from mappings', async () => {
      // This was minified with 'terser -m -o example.min.js --source-map "includeSources;url=example.min.js.map" --toplevel' v5.7.0.
      const sourceMapContent = JSON.stringify({
        version: 3,
        names: ['f', 'par1', 'par2', 'console', 'log'],
        sources: ['index.js'],
        sourcesContent: ['function f(par1, par2) {\n  console.log(par1, par2);\n}\nf(1, 2);\n'],
        mappings: 'AAAA,SAASA,EAAEC,EAAMC,GACfC,QAAQC,IAAIH,EAAMC,GAEpBF,EAAE,EAAG',
      });

      const source = `function o(o,n){console.log(o,n)}o(1,2);\n//# sourceMappingURL=${sourceMapUrl}`;
      const scopes = '          {                     }';

      const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 1}, {name: 'n', value: 2}]);
      const callFrame = await backend.createCallFrame(target, {...INLINE_SCRIPT, content: source}, scopes,
                                                      {url: sourceMapUrl, content: sourceMapContent}, [scopeObject]);

      const resolvedScopeObject = await SourceMapScopes.NamesResolver.resolveScopeInObject(
          (await callFrame.scopeChain())[0], backend.universe.debuggerWorkspaceBinding);
      const properties = await resolvedScopeObject.getAllProperties(false, false);
      const namesAndValues = properties.properties?.map(p => ({name: p.name, value: p.value?.value})) ?? [];
      assert.sameDeepMembers(namesAndValues, [{name: 'par1', value: 1}, {name: 'par2', value: 2}]);

      const mapping = await SourceMapScopes.NamesResolver.allVariablesAtPosition(
          callFrame.location(), backend.universe.debuggerWorkspaceBinding);
      assert.strictEqual(mapping[0].bindings.get('par1'), 'o');
      assert.strictEqual(mapping[0].bindings.get('par2'), 'n');
    });

    it('resolves function names at scope start and at the paused location', async () => {
      // This was minified with 'terser -m -o example.min.js --source-map "includeSources;url=example.min.js.map"' v5.7.0.
      const sourceMapContent = JSON.stringify({
        version: 3,
        names: ['unminified', 'par1', 'par2', 'console', 'log'],
        sources: ['index.js'],
        sourcesContent: ['function unminified(par1, par2) {\n  console.log(par1, par2);\n}\n'],
        mappings: 'AAAA,SAASA,EAAWC,EAAMC,GACxBC,QAAQC,IAAIH,EAAMC',
      });

      const source = `function o(o,n){console.log(o,n)}o(1,2);\n//# sourceMappingURL=${sourceMapUrl}`;
      const scopes = '          {                     }';

      const callFrame = await backend.createCallFrame(target, {...INLINE_SCRIPT, content: source}, scopes,
                                                      {url: sourceMapUrl, content: sourceMapContent});

      assert.strictEqual(await resolveFunctionNameAtScopeStart(callFrame), 'unminified');

      const {scriptId, lineNumber, columnNumber} = callFrame.location();
      assert.strictEqual(await SourceMapScopes.NamesResolver.resolveProfileFrameFunctionName(
                             {scriptId, lineNumber, columnNumber}, target, backend.universe.debuggerWorkspaceBinding),
                         'unminified');
    });

    it('isolates cached scope identifier mappings across scripts sharing a scope tree', async () => {
      const sourceMapUrl1 = 'file:///tmp/example1.js.map';
      const sourceMapUrl2 = 'file:///tmp/example2.js.map';
      const sourceMapContent1 = JSON.stringify({
        version: 3,
        names: ['f', 'par1', 'par2', 'console', 'log'],
        sources: ['index.js'],
        sourcesContent: ['function f(par1, par2) {\n  console.log(par1, par2);\n}\nf(1, 2);\n'],
        mappings: 'AAAA,SAASA,EAAEC,EAAMC,GACfC,QAAQC,IAAIH,EAAMC,GAEpBF,EAAE,EAAG',
      });
      const sourceMapContent2 = JSON.stringify({
        version: 3,
        names: ['f', 'alt1', 'alt2', 'console', 'log'],
        sources: ['index.js'],
        sourcesContent: ['function f(alt1, alt2) {\n  console.log(alt1, alt2);\n}\nf(1, 2);\n'],
        mappings: 'AAAA,SAASA,EAAEC,EAAMC,GACfC,QAAQC,IAAIH,EAAMC,GAEpBF,EAAE,EAAG',
      });

      const source = 'function o(o,n){console.log(o,n)}o(1,2);';
      const scopes = '          {                     }';

      const target2 = backend.createTarget();
      const scopeObject1 = backend.createSimpleRemoteObject([{name: 'o', value: 1}, {name: 'n', value: 2}]);
      const scopeObject2 = backend.createSimpleRemoteObject([{name: 'o', value: 3}, {name: 'n', value: 4}]);
      const callFrame1 =
          await backend.createCallFrame(target, {url: INLINE_SCRIPT.url, content: source}, scopes,
                                        {url: sourceMapUrl1, content: sourceMapContent1}, [scopeObject1]);
      const callFrame2 =
          await backend.createCallFrame(target2, {url: INLINE_SCRIPT.url, content: source}, scopes,
                                        {url: sourceMapUrl2, content: sourceMapContent2}, [scopeObject2]);

      // Simulate two targets sharing the same content promise (as Script.requestContentData does for identical
      // >64KiB scripts).
      const sharedContentPromise = callFrame1.script.requestContentData();
      sinon.stub(callFrame2.script, 'requestContentData').returns(sharedContentPromise);

      const scopeTree1 = await SDK.ScopeTreeCache.scopeTreeForScript(callFrame1.script);
      const scopeTree2 = await SDK.ScopeTreeCache.scopeTreeForScript(callFrame2.script);
      assert.isNotNull(scopeTree1);
      assert.strictEqual(scopeTree1?.scopeTree, scopeTree2?.scopeTree);

      const sourceMap1 = callFrame1.script.sourceMap();
      assert.isDefined(sourceMap1);
      const findEntrySpy = sinon.spy(sourceMap1, 'findEntry');

      const resolvedScope1 = await SourceMapScopes.NamesResolver.resolveScopeInObject(
          (await callFrame1.scopeChain())[0], backend.universe.debuggerWorkspaceBinding);
      const props1 = (await resolvedScope1.getAllProperties(false, false))
                         .properties?.map(p => ({name: p.name, value: p.value?.value})) ??
          [];
      assert.sameDeepMembers(props1, [{name: 'par1', value: 1}, {name: 'par2', value: 2}]);
      const callsAfterFirstResolve = findEntrySpy.callCount;
      assert.isAbove(callsAfterFirstResolve, 0);

      const resolvedScope2 = await SourceMapScopes.NamesResolver.resolveScopeInObject(
          (await callFrame2.scopeChain())[0], backend.universe.debuggerWorkspaceBinding);
      const props2 = (await resolvedScope2.getAllProperties(false, false))
                         .properties?.map(p => ({name: p.name, value: p.value?.value})) ??
          [];
      assert.sameDeepMembers(props2, [{name: 'alt1', value: 3}, {name: 'alt2', value: 4}]);

      // Resolving script 1's scope again should hit script 1's own cache entry instead of
      // being evicted by script 2 sharing the same parsed ScopeTreeNode.
      const resolvedScope1Again = await SourceMapScopes.NamesResolver.resolveScopeInObject(
          (await callFrame1.scopeChain())[0], backend.universe.debuggerWorkspaceBinding);
      const props1Again = (await resolvedScope1Again.getAllProperties(false, false))
                              .properties?.map(p => ({name: p.name, value: p.value?.value})) ??
          [];
      assert.sameDeepMembers(props1Again, [{name: 'par1', value: 1}, {name: 'par2', value: 2}]);
      sinon.assert.callCount(findEntrySpy, callsAfterFirstResolve);
    });
  });
});

function getIdentifiersFromScopeDescriptor(source: string, scopeDescriptor: string): {
  bound: SourceMapScopes.NamesResolver.IdentifierPositions[],
  free: SourceMapScopes.NamesResolver.IdentifierPositions[],
} {
  const bound = new Map<string, SourceMapScopes.NamesResolver.IdentifierPositions>();
  const free = new Map<string, SourceMapScopes.NamesResolver.IdentifierPositions>();
  let current = 0;

  while (current < scopeDescriptor.length) {
    while (current < scopeDescriptor.length) {
      if (scopeDescriptor[current] === 'B' || scopeDescriptor[current] === 'F') {
        break;
      }
      current++;
    }
    if (current >= scopeDescriptor.length) {
      break;
    }

    const kind = scopeDescriptor[current];
    const start = current;
    let end = start + 1;
    while (end < scopeDescriptor.length && scopeDescriptor[end] === kind) {
      end++;
    }
    if (kind === 'B') {
      addPosition(bound, start, end);
    } else {
      console.assert(kind === 'F');
      addPosition(free, start, end);
    }
    current = end + 1;
  }

  return {bound: [...bound.values()], free: [...free.values()]};

  function addPosition(
      collection: Map<string, SourceMapScopes.NamesResolver.IdentifierPositions>, start: number, end: number) {
    const name = source.substring(start, end);
    let id = collection.get(name);
    if (!id) {
      id = new SourceMapScopes.NamesResolver.IdentifierPositions(name);
      collection.set(name, id);
    }
    id.addPosition(0, start);
  }
}
