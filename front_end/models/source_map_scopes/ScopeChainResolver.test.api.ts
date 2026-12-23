// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../../../test/api/mocha-interface.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Formatter from '../../models/formatter/formatter.js';

import * as SourceMapScopes from './source_map_scopes.js';

const SOURCE_MAP = {
  version: 3,
  sources: ['resolve-variable-names-origin.js'],
  names: [
    'foo',
    'parameter1',
    'parameter2',
    'error',
    'longObject',
    'longMap',
    'Map',
    'set',
    'get',
    'testFunction',
  ],
  mappings: [
    'AAAA,QAASA,KAAIC,EAAYC,GAErB,IACI,KAAM,QACR,MAAOC,GACL,GAAIC,KACJ,',
    'IAAIC,GAAU,GAAIC,IAClBD,GAAQE,IAAIN,EAAYC,EACxB,SACA,OAAOG,GAAQG,',
    'IAAIJ,IAI3B,QAASK,gBAELT,IAAI,IAAK',
  ].join(''),
};

const COMPRESSED_SCRIPT_SOURCE = [
  'function foo(o,t){try{throw"boom!"}catch(e){var n={};var r=new Map;',
  'r.set(o,t);debugger;return r.get(n)}}function testFunction(){foo(100,"hello")}',
].join('');

const RESOLVE_THIS_TS_SOURCE = [
  'class Foo {',
  '    constructor() {',
  '    }',
  '',
  '    bar() {',
  '        let test = () => {',
  '            console.log(this);',
  '            debugger;',
  '        };',
  '        test();',
  '    }',
  '}',
  '',
  'function testFunction() {',
  '    new Foo().bar();',
  '}',
].join('\n');

const RESOLVE_THIS_SOURCE_MAP = {
  version: 3,
  file: 'resolve-this.js',
  sourceRoot: '',
  sources: ['resolve-this.ts'],
  sourcesContent: [RESOLVE_THIS_TS_SOURCE],
  names: [],
  mappings: [
    'AAAA;IACI;IACA,CAAC;IAED,iBAAG,GAAH;QAAA,iBAMC;QALG,IAAI,IAAI,GAAG;',
    'YACP,OAAO,CAAC,GAAG,CAAC,KAAI,CAAC,CAAC;YAClB,QAAQ,CAAC;QACb,CAAC,CAAC;QACF,',
    'IAAI,EAAE,CAAC;IACX,CAAC;IACL,UAAC;AAAD,CAAC,AAXD,IAWC;AAED;IACI,IAAI,GAAG,EAAE,CAAC,GAAG,EAAE,CAAC;AACpB,CAAC',
  ].join(''),
};

const RESOLVE_THIS_JS_SOURCE = [
  'var Foo = (function () {',
  '    function Foo() {',
  '    }',
  '    Foo.prototype.bar = function () {',
  '        var _this = this;',
  '        var test = function () {',
  '            console.log(_this);',
  '            debugger;',
  '        };',
  '        test();',
  '    };',
  '    return Foo;',
  '}());',
  'function testFunction() {',
  '    new Foo().bar();',
  '}',
].join('\n');

async function stringifyScopeChain(scopeChain: SDK.DebuggerModel.ScopeChainEntry[]): Promise<string> {
  const lines: string[] = [];
  for (const scope of scopeChain) {
    if (scope.type() === 'global') {
      continue;
    }
    lines.push(scope.typeName());
    const {properties} = await scope.object().getAllProperties(false, false);
    for (const prop of properties ?? []) {
      if (prop.value?.type === 'number') {
        lines.push(`  ${prop.name}: ${prop.value.value}`);
      }
    }
  }
  return lines.join('\n');
}

describe('ScopeChainResolver API Test', () => {
  // Regression test for crbug.com/583942448.
  it('provides up-to-date variable values after a console evaluation modified them while paused',
     async ({inspectedPage, universe}) => {
       const primaryTarget = universe.targetManager.primaryPageTarget();
       assert.isNotNull(primaryTarget);
       const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
       assert.isNotNull(debuggerModel);
       const consoleModel = primaryTarget.model(SDK.ConsoleModel.ConsoleModel);
       assert.isNotNull(consoleModel);

       // Load an empty page first so navigation does not block on the debugger statement.
       await inspectedPage.goToHtml('<!DOCTYPE html><html><body></body></html>');
       const paused = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
       void inspectedPage.evaluate(() => {
         const script = document.createElement('script');
         script.textContent = `
           let scriptVar = 1;
           function outer() {
             let closureVar = 2;
             function inner() {
               let localVar = 3;
               let untouchedVar = 4;
               debugger;
               return closureVar + localVar + untouchedVar + scriptVar;
             }
             return inner();
           }
           setTimeout(outer, 0);`;
         document.body.appendChild(script);
       });
       await paused;

       try {
         const callFrame = debuggerModel.debuggerPausedDetails()?.callFrames[0];
         assert.exists(callFrame);
         const resolver = universe.scopeChainResolver;

         assert.strictEqual(await stringifyScopeChain(await resolver.resolveScopeChain(callFrame)), [
           'Local',
           '  localVar: 3',
           '  untouchedVar: 4',
           'Closure',
           '  closureVar: 2',
           'Script',
           '  scriptVar: 1',
         ].join('\n'));

         const executionContext = debuggerModel.runtimeModel().executionContext(callFrame.script.executionContextId);
         assert.exists(executionContext);
         const invalidated: SDK.Script.Script[] = [];
         resolver.addEventListener(SourceMapScopes.ScopeChainResolver.Events.SCOPE_CHAIN_INVALIDATED,
                                   event => invalidated.push(event.data));
         const expression = 'localVar = 30; closureVar = 20; scriptVar = 10;';
         await consoleModel.evaluateCommandInConsole(
             executionContext, consoleModel.addCommandMessage(executionContext, expression), expression,
             /* useCommandLineAPI */ false);
         assert.deepEqual(invalidated, [callFrame.script]);

         assert.strictEqual(await stringifyScopeChain(await resolver.resolveScopeChain(callFrame)), [
           'Local',
           '  localVar: 30',
           '  untouchedVar: 4',
           'Closure',
           '  closureVar: 20',
           'Script',
           '  scriptVar: 10',
         ].join('\n'));
       } finally {
         if (debuggerModel.isPaused()) {
           await debuggerModel.resume();
         }
       }
     });

  it('resolves minified variable names in catch and local scopes from a source map',
     async ({inspectedPage, universe}) => {
       const primaryTarget = universe.targetManager.primaryPageTarget();
       assert.isNotNull(primaryTarget);
       const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
       assert.isNotNull(debuggerModel);

       await inspectedPage.goToHtml('<!DOCTYPE html><html><body></body></html>');
       await debuggerModel.syncDebuggerId();

       const sourceMapAttached = debuggerModel.sourceMapManager().once(SDK.SourceMapManager.Events.SourceMapAttached);
       const sourceMapDataUrl = `data:application/json;charset=utf-8;base64,${
           Platform.StringUtilities.toBase64(JSON.stringify(SOURCE_MAP))}`;
       const scriptContent = [
         COMPRESSED_SCRIPT_SOURCE,
         '//# sourceURL=resolve-variable-names-compressed.js',
         `//# sourceMappingURL=${sourceMapDataUrl}`,
       ].join('\n');
       await inspectedPage.evaluate(code => {
         const script = document.createElement('script');
         script.textContent = code;
         document.body.appendChild(script);
       }, scriptContent);
       const {sourceMap} = await sourceMapAttached;
       assert.isTrue(sourceMap.sourceURLs().some(url => url.endsWith('resolve-variable-names-origin.js')));

       const paused = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
       void inspectedPage.evaluate(() => {
         setTimeout(() => {
           (window as unknown as {testFunction: () => void}).testFunction();
         }, 0);
       });
       await paused;

       try {
         const callFrame = debuggerModel.debuggerPausedDetails()?.callFrames[0];
         assert.exists(callFrame);
         const scopeChain = await universe.scopeChainResolver.resolveScopeChain(callFrame);
         assert.deepEqual(scopeChain.map(scope => `${scope.typeName()}${scope.description()}`), [
           'Catch block',
           'Local',
           'GlobalWindow',
         ]);

         const [catchScope, localScope, globalScope] = scopeChain;
         assert.strictEqual(catchScope.type(), 'catch');
         assert.isEmpty(catchScope.extraProperties());
         const {properties: catchProperties} = await catchScope.object().getAllProperties(false, true);
         assert.deepEqual(
             catchProperties?.map(prop => ({name: prop.name, type: prop.value?.type, value: prop.value?.value})),
             [{name: 'error', type: 'string', value: 'boom!'}]);

         assert.strictEqual(localScope.type(), 'local');
         assert.deepEqual(localScope.extraProperties().map(prop => ({
                                                             name: prop.name,
                                                             synthetic: prop.synthetic,
                                                             type: prop.value?.type,
                                                             description: prop.value?.description,
                                                           })),
                          [{name: 'this', synthetic: true, type: 'object', description: 'Window'}]);

         const {properties: localProperties} = await localScope.object().getAllProperties(false, true);
         const byName = new Map((localProperties ?? []).map(prop => [prop.name, prop]));
         assert.deepEqual([...byName.keys()].sort(), ['longMap', 'longObject', 'parameter1', 'parameter2']);

         assert.strictEqual(byName.get('parameter1')?.value?.type, 'number');
         assert.strictEqual(byName.get('parameter1')?.value?.value, 100);
         assert.strictEqual(byName.get('parameter2')?.value?.type, 'string');
         assert.strictEqual(byName.get('parameter2')?.value?.value, 'hello');

         const longObject = byName.get('longObject')?.value;
         assert.exists(longObject);
         assert.strictEqual(longObject.type, 'object');
         assert.strictEqual(longObject.className, 'Object');
         assert.strictEqual(longObject.description, 'Object');
         const {properties: longObjectProps} = await longObject.getOwnProperties(false);
         assert.deepEqual(longObjectProps, []);

         const longMap = byName.get('longMap')?.value;
         assert.exists(longMap);
         assert.strictEqual(longMap.type, 'object');
         assert.strictEqual(longMap.subtype, 'map');
         assert.strictEqual(longMap.className, 'Map');
         assert.strictEqual(longMap.description, 'Map(1)');
         assert.deepEqual(longMap.preview?.entries?.map(entry => ({
                                                          key: {
                                                            type: String(entry.key?.type),
                                                            description: entry.key?.description,
                                                          },
                                                          value: {
                                                            type: String(entry.value?.type),
                                                            description: entry.value?.description,
                                                          },
                                                        })),
                          [{key: {type: 'number', description: '100'}, value: {type: 'string', description: 'hello'}}]);

         assert.strictEqual(globalScope.type(), 'global');
         assert.strictEqual(globalScope.typeName(), 'Global');
         assert.strictEqual(globalScope.description(), 'Window');
         assert.strictEqual(globalScope.object().type, 'object');
         assert.strictEqual(globalScope.object().description, 'Window');
       } finally {
         if (debuggerModel.isPaused()) {
           await debuggerModel.resume();
         }
         Formatter.FormatterWorkerPool.FormatterWorkerPool.removeInstance();
       }
     });

  it('resolves legacy this object via source maps across an arrow closure without source map names', async ({
                                                                                                       inspectedPage,
                                                                                                       universe,
                                                                                                     }) => {
    const primaryTarget = universe.targetManager.primaryPageTarget();
    assert.isNotNull(primaryTarget);
    const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
    assert.isNotNull(debuggerModel);

    await inspectedPage.goToHtml('<!DOCTYPE html><html><body></body></html>');
    await debuggerModel.syncDebuggerId();

    const sourceMapAttached = debuggerModel.sourceMapManager().once(SDK.SourceMapManager.Events.SourceMapAttached);
    const sourceMapDataUrl = `data:application/json;charset=utf-8;base64,${
        Platform.StringUtilities.toBase64(JSON.stringify(RESOLVE_THIS_SOURCE_MAP))}`;
    const scriptContent = [
      RESOLVE_THIS_JS_SOURCE,
      '//# sourceURL=resolve-this.js',
      `//# sourceMappingURL=${sourceMapDataUrl}`,
    ].join('\n');
    await inspectedPage.evaluate(code => {
      const script = document.createElement('script');
      script.textContent = code;
      document.body.appendChild(script);
    }, scriptContent);
    const {sourceMap} = await sourceMapAttached;
    assert.isTrue(sourceMap.sourceURLs().some(url => url.endsWith('resolve-this.ts')));

    const paused = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
    void inspectedPage.evaluate(() => {
      setTimeout(() => {
        (window as unknown as {testFunction: () => void}).testFunction();
      }, 0);
    });
    await paused;

    try {
      const callFrame = debuggerModel.debuggerPausedDetails()?.callFrames[0];
      assert.exists(callFrame);
      assert.strictEqual(callFrame.thisObject()?.type, 'object');
      assert.strictEqual(callFrame.thisObject()?.description, 'Window');

      const scopeChain = await universe.scopeChainResolver.resolveScopeChain(callFrame);
      assert.deepEqual(
          scopeChain.map(scope => {
            const range = scope.range();
            return {
              type: scope.type(),
              typeName: scope.typeName(),
              name: scope.name(),
              description: scope.description(),
              icon: scope.icon(),
              range: range ? {
                startLine: range.start.lineNumber,
                startColumn: range.start.columnNumber,
                endLine: range.end.lineNumber,
                endColumn: range.end.columnNumber,
              } :
                             null,
            };
          }),
          [
            {
              type: 'local',
              typeName: 'Local',
              name: 'test',
              description: '',
              icon: undefined,
              range: {startLine: 5, startColumn: 28, endLine: 8, endColumn: 9},
            },
            {
              type: 'closure',
              typeName: 'Closure',
              name: 'Foo.bar',
              description: '',
              icon: undefined,
              range: {startLine: 3, startColumn: 33, endLine: 10, endColumn: 5},
            },
            {type: 'global', typeName: 'Global', name: undefined, description: 'Window', icon: undefined, range: null},
          ]);

      const [localScope, closureScope, globalScope] = scopeChain;
      assert.deepEqual(localScope.extraProperties().map(prop => ({
                                                          name: prop.name,
                                                          synthetic: prop.synthetic,
                                                          type: prop.value?.type,
                                                          className: prop.value?.className,
                                                          description: prop.value?.description,
                                                        })),
                       [{name: 'this', synthetic: true, type: 'object', className: 'Foo', description: 'Foo'}]);

      const localObject = localScope.object();
      assert.isUndefined(localObject.subtype);
      assert.strictEqual(localObject.arrayLength(), 0);
      assert.deepEqual((await localObject.getAllProperties(false, false)).properties, []);
      assert.deepEqual((await localObject.getAllProperties(false, true)).properties, []);

      assert.isEmpty(closureScope.extraProperties());
      const closureObject = closureScope.object();
      const {properties: closureProperties} = await closureObject.getAllProperties(false, false);
      const {properties: closurePreviewProperties} = await closureObject.getAllProperties(false, true);
      for (const props of [closureProperties, closurePreviewProperties]) {
        assert.deepEqual((props ?? []).map(prop => ({
                                             name: prop.name,
                                             hasValue: prop.value !== undefined,
                                             type: prop.value?.type,
                                             className: prop.value?.className,
                                             description: prop.value?.description,
                                           })),
                         [
                           {name: '_this', hasValue: true, type: 'object', className: 'Foo', description: 'Foo'},
                           {
                             name: 'test',
                             hasValue: false,
                             type: undefined,
                             className: undefined,
                             description: undefined,
                           },
                         ]);
      }

      assert.isEmpty(globalScope.extraProperties());
      assert.deepEqual({type: globalScope.object().type, description: globalScope.object().description},
                       {type: 'object', description: 'Window'});
    } finally {
      if (debuggerModel.isPaused()) {
        const resumed = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerResumed);
        debuggerModel.resume();
        await resumed;
      }
      Formatter.FormatterWorkerPool.FormatterWorkerPool.removeInstance();
    }
  });

  it('resolves ES6 module, block, catch, strict local, closure, script, and global scopes',
     async ({inspectedPage, universe}) => {
       const primaryTarget = universe.targetManager.primaryPageTarget();
       assert.isNotNull(primaryTarget);
       const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
       assert.isNotNull(debuggerModel);

       await inspectedPage.goToHtml(`<!DOCTYPE html>
<html>
  <body>
    <script type="module">
    "use strict";

    let globalLet = 41;
    const globalConst = 42;

    window.makeClosure = function(n)
    {
        let makeClosureBlockVar = "block." + n;
        var makeClosureLocalVar = "local." + n;
        {
            let makeClosureDeeperBlockVar = "block.deep." + n;
            var makeClosureDeeperLocalVar = "local.deep." + n;
            return function innerFunction(x)
            {
                let innerFunctionBlockVar = x + 102;
                var innerFunctionLocalVar = x + 2;
                var negInf = -Infinity;
                var negZero = 1 / negInf;
                {
                    let block1 = "block {...}";
                    const const1 = 1;
                    try {
                        throw new Error("An exception");
                    } catch (e) {
                        let block2 = "catch(e) {...}";
                        const const2 = 2;
                        e.toString();
                        debugger;
                    }
                }
                return n + makeClosureLocalVar + x + innerFunctionLocalVar + innerFunctionBlockVar +
                    makeClosureBlockVar + makeClosureDeeperBlockVar + makeClosureDeeperLocalVar;
            }
        }
    }
    </script>
    <script>
    let globalScriptLet = 41;
    const globalScriptConst = 42;

    function testFunction()
    {
        var f = makeClosure("TextParam");
        f(2014);
    }
    </script>
  </body>
</html>`);

       const paused = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
       void inspectedPage.evaluate(() => {
         setTimeout((window as unknown as {testFunction: () => void}).testFunction, 0);
       });
       await paused;

       try {
         const callFrame = debuggerModel.debuggerPausedDetails()?.callFrames[0];
         assert.exists(callFrame);
         const scopeChain = await universe.scopeChainResolver.resolveScopeChain(callFrame);
         assert.deepEqual(
             scopeChain.map(scope => ({
                              type: scope.type(),
                              typeName: scope.typeName(),
                              name: scope.name(),
                              description: scope.description(),
                              extraProperties: scope.extraProperties().map(prop => ({
                                                                             name: prop.name,
                                                                             synthetic: prop.synthetic,
                                                                             type: prop.value?.type,
                                                                             description: prop.value?.description,
                                                                           })),
                            })),
             [
               {type: 'block', typeName: 'Block', name: 'innerFunction', description: '', extraProperties: []},
               {type: 'catch', typeName: 'Catch block', name: 'innerFunction', description: '', extraProperties: []},
               {type: 'block', typeName: 'Block', name: 'innerFunction', description: '', extraProperties: []},
               {
                 type: 'local',
                 typeName: 'Local',
                 name: 'innerFunction',
                 description: '',
                 extraProperties: [{name: 'this', synthetic: true, type: 'undefined', description: 'undefined'}],
               },
               {type: 'block', typeName: 'Block', name: 'window.makeClosure', description: '', extraProperties: []},
               {type: 'closure', typeName: 'Closure', name: 'window.makeClosure', description: '', extraProperties: []},
               {type: 'script', typeName: 'Script', name: undefined, description: '', extraProperties: []},
               {type: 'global', typeName: 'Global', name: undefined, description: 'Window', extraProperties: []},
             ]);

         const readScopeProperties = async (scope: SDK.DebuggerModel.ScopeChainEntry) => {
           const {properties} = await scope.object().getAllProperties(false, false);
           return (properties ?? [])
               .map(prop => ({
                      name: prop.name,
                      type: prop.value?.type,
                      subtype: prop.value?.subtype,
                      value: prop.value?.value,
                      unserializableValue: prop.value?.unserializableValue(),
                      description: prop.value?.description,
                    }))
               .sort((a, b) => a.name.localeCompare(b.name));
         };

         const [catchBlockScope, catchScope, outerBlockScope, localScope, closureBlockScope, closureScope, scriptScope,
                globalScope] = scopeChain;

         assert.deepEqual(await Promise.all([
           catchBlockScope,
           outerBlockScope,
           localScope,
           closureBlockScope,
           closureScope,
           scriptScope,
         ].map(readScopeProperties)),
                          [
                            [
                              {
                                name: 'block2',
                                type: 'string',
                                subtype: undefined,
                                value: 'catch(e) {...}',
                                unserializableValue: undefined,
                                description: 'catch(e) {...}',
                              },
                              {
                                name: 'const2',
                                type: 'number',
                                subtype: undefined,
                                value: 2,
                                unserializableValue: undefined,
                                description: '2',
                              },
                            ],
                            [
                              {
                                name: 'block1',
                                type: 'string',
                                subtype: undefined,
                                value: 'block {...}',
                                unserializableValue: undefined,
                                description: 'block {...}',
                              },
                              {
                                name: 'const1',
                                type: 'number',
                                subtype: undefined,
                                value: 1,
                                unserializableValue: undefined,
                                description: '1',
                              },
                            ],
                            [
                              {
                                name: 'innerFunctionBlockVar',
                                type: 'number',
                                subtype: undefined,
                                value: 2116,
                                unserializableValue: undefined,
                                description: '2116',
                              },
                              {
                                name: 'innerFunctionLocalVar',
                                type: 'number',
                                subtype: undefined,
                                value: 2016,
                                unserializableValue: undefined,
                                description: '2016',
                              },
                              {
                                name: 'negInf',
                                type: 'number',
                                subtype: undefined,
                                value: -Infinity,
                                unserializableValue: '-Infinity',
                                description: '-Infinity',
                              },
                              {
                                name: 'negZero',
                                type: 'number',
                                subtype: undefined,
                                value: -0,
                                unserializableValue: '-0',
                                description: '-0',
                              },
                              {
                                name: 'x',
                                type: 'number',
                                subtype: undefined,
                                value: 2014,
                                unserializableValue: undefined,
                                description: '2014',
                              },
                            ],
                            [
                              {
                                name: 'makeClosureDeeperBlockVar',
                                type: 'string',
                                subtype: undefined,
                                value: 'block.deep.TextParam',
                                unserializableValue: undefined,
                                description: 'block.deep.TextParam',
                              },
                            ],
                            [
                              {
                                name: 'makeClosureBlockVar',
                                type: 'string',
                                subtype: undefined,
                                value: 'block.TextParam',
                                unserializableValue: undefined,
                                description: 'block.TextParam',
                              },
                              {
                                name: 'makeClosureDeeperLocalVar',
                                type: 'string',
                                subtype: undefined,
                                value: 'local.deep.TextParam',
                                unserializableValue: undefined,
                                description: 'local.deep.TextParam',
                              },
                              {
                                name: 'makeClosureLocalVar',
                                type: 'string',
                                subtype: undefined,
                                value: 'local.TextParam',
                                unserializableValue: undefined,
                                description: 'local.TextParam',
                              },
                              {
                                name: 'n',
                                type: 'string',
                                subtype: undefined,
                                value: 'TextParam',
                                unserializableValue: undefined,
                                description: 'TextParam',
                              },
                            ],
                            [
                              {
                                name: 'globalScriptConst',
                                type: 'number',
                                subtype: undefined,
                                value: 42,
                                unserializableValue: undefined,
                                description: '42',
                              },
                              {
                                name: 'globalScriptLet',
                                type: 'number',
                                subtype: undefined,
                                value: 41,
                                unserializableValue: undefined,
                                description: '41',
                              },
                            ],
                          ]);

         const catchProps = await readScopeProperties(catchScope);
         assert.deepEqual(catchProps.map(({name, type, subtype}) => ({name, type, subtype})),
                          [{name: 'e', type: 'object', subtype: 'error'}]);
         assert.match(catchProps[0]?.description ?? '',
                      /^Error: An exception\n\s+at innerFunction \(.+\)\n\s+at testFunction \(.+\)$/);

         assert.deepEqual({type: globalScope.object().type, description: globalScope.object().description},
                          {type: 'object', description: 'Window'});
       } finally {
         if (debuggerModel.isPaused()) {
           await debuggerModel.resume();
         }
       }
     });

  it('updates the return value when paused at a V8 return point and resumes with it',
     async ({inspectedPage, universe}) => {
       const primaryTarget = universe.targetManager.primaryPageTarget();
       assert.isNotNull(primaryTarget);
       const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
       assert.isNotNull(debuggerModel);

       const paused = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
       await inspectedPage.evaluate(() => {
         const script = document.createElement('script');
         script.textContent = `
           var resolvePromise;
           var promiseResult = new Promise(r => { resolvePromise = r; });
           function testFunction() {
             Promise.resolve(42)
                 .then(x => {
                   debugger;
                   return x;
                 })
                 .then(val => { resolvePromise(val); });
           }
           setTimeout(testFunction, 0);`;
         document.body.appendChild(script);
       });
       await paused;

       const resolver = universe.scopeChainResolver;
       const invalidated: SDK.Script.Script[] = [];
       const onInvalidated = ({data}: {data: SDK.Script.Script}): void => {
         invalidated.push(data);
       };
       resolver.addEventListener(SourceMapScopes.ScopeChainResolver.Events.SCOPE_CHAIN_INVALIDATED, onInvalidated);

       try {
         let currentFrame = debuggerModel.debuggerPausedDetails()?.callFrames[0];
         assert.exists(currentFrame);
         while (currentFrame.returnValue() === null) {
           const stepPaused = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
           void debuggerModel.stepOver();
           await stepPaused;
           currentFrame = debuggerModel.debuggerPausedDetails()?.callFrames[0];
           assert.exists(currentFrame);
         }

         const initialScopeChain = await resolver.resolveScopeChain(currentFrame);
         assert.deepEqual(
             initialScopeChain.map(scope => ({type: scope.type(), typeName: scope.typeName()})),
             [{type: 'local', typeName: 'Local'}, {type: 'global', typeName: 'Global'}],
         );
         const [localScope] = initialScopeChain;
         const localProperties = await localScope.object().getAllProperties(false, false);
         assert.deepEqual(
             localProperties.properties?.map(prop => ({name: prop.name, value: prop.value?.value})),
             [{name: 'x', value: 42}],
         );
         assert.deepEqual(
             localScope.extraProperties().map(prop => ({
                                                name: prop.name,
                                                synthetic: prop.synthetic,
                                                writable: prop.writable,
                                                type: prop.value?.type,
                                                value: prop.value?.value,
                                              })),
             [
               {name: 'this', synthetic: true, writable: false, type: 'undefined', value: undefined},
               {name: 'Return value', synthetic: true, writable: true, type: 'number', value: 42},
             ],
         );

         const initialReturnProp = localScope.extraProperties().find(prop => prop.name === 'Return value');
         assert.exists(initialReturnProp);
         assert.isTrue(await initialReturnProp.setSyntheticValue('({a: 1})'));
         assert.deepEqual(invalidated, [currentFrame.script]);

         const objectScopeChain = await resolver.resolveScopeChain(currentFrame);
         assert.notStrictEqual(objectScopeChain, initialScopeChain);
         const objectReturnProp = objectScopeChain[0].extraProperties().find(prop => prop.name === 'Return value');
         assert.exists(objectReturnProp?.value);
         assert.deepEqual(
             {type: objectReturnProp.value.type, description: objectReturnProp.value.description},
             {type: 'object', description: 'Object'},
         );
         const objectReturnProps = await objectReturnProp.value.getAllProperties(false, false);
         assert.deepEqual(
             objectReturnProps.properties?.filter(prop => prop.isOwn).map(prop => ({
                                                                            name: prop.name,
                                                                            value: prop.value?.value,
                                                                          })),
             [{name: 'a', value: 1}],
         );

         assert.isTrue(await objectReturnProp.setSyntheticValue('239'));
         assert.deepEqual(invalidated, [currentFrame.script, currentFrame.script]);

         const finalScopeChain = await resolver.resolveScopeChain(currentFrame);
         assert.deepEqual(
             finalScopeChain[0].extraProperties().map(prop => ({name: prop.name, value: prop.value?.value})),
             [
               {name: 'this', value: undefined},
               {name: 'Return value', value: 239},
             ],
         );

         const resumed = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerResumed);
         debuggerModel.resume();
         await resumed;
         const actualValue =
             await inspectedPage.evaluate(() => (window as unknown as {promiseResult: Promise<number>}).promiseResult);
         assert.strictEqual(actualValue, 239);
       } finally {
         resolver.removeEventListener(SourceMapScopes.ScopeChainResolver.Events.SCOPE_CHAIN_INVALIDATED, onInvalidated);
         if (debuggerModel.isPaused()) {
           const resumed = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerResumed);
           debuggerModel.resume();
           await resumed;
         }
       }
     });
});
