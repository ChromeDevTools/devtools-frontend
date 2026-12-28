// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import * as sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Breakpoints from '../../models/breakpoints/breakpoints.js';
import * as SourceMapScopes from '../../models/source_map_scopes/source_map_scopes.js';
import * as StackTrace from '../../models/stack_trace/stack_trace.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget, deinitializeGlobalVars} from '../../testing/EnvironmentHelpers.js';
import {expectCalled, spyCall} from '../../testing/ExpectStubCall.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockDebuggerBackend, parseScopeChain} from '../../testing/MockScopeChain.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {stubFrame} from '../../testing/StackTraceHelpers.js';
import {createContentProviderUISourceCode} from '../../testing/UISourceCodeHelpers.js';
import * as CodeMirror from '../../third_party/codemirror.next/codemirror.next.js';
import * as TextEditor from '../../ui/components/text_editor/text_editor.js';
import * as ObjectUI from '../../ui/legacy/components/object_ui/object_ui.js';
import * as SourceFrame from '../../ui/legacy/components/source_frame/source_frame.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Sources from './sources.js';

const {urlString} = Platform.DevToolsPath;

describe('Inline variable view scope helpers', () => {
  setupSettingsHooks();

  const URL = urlString`file:///tmp/example.js`;
  let target: SDK.Target.Target;
  let backend: MockDebuggerBackend;

  beforeEach(() => {
    backend = new MockDebuggerBackend();
    target = backend.createTarget();
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(backend.universe.debuggerWorkspaceBinding);
    sinon.stub(SourceMapScopes.ScopeChainResolver.ScopeChainResolver, 'instance')
        .returns(backend.universe.scopeChainResolver);
  });

  afterEach(async () => {
    await deinitializeGlobalVars();
  });

  async function toOffsetWithSourceMap(
      sourceMap: SDK.SourceMap.SourceMap|undefined, location: SDK.DebuggerModel.Location|null) {
    if (!location || !sourceMap) {
      return null;
    }
    const entry = sourceMap.findEntry(location.lineNumber, location.columnNumber);
    if (!entry?.sourceURL) {
      return null;
    }
    const content = sourceMap.embeddedContentByURL(entry.sourceURL);
    if (!content) {
      return null;
    }
    const text = new TextUtils.Text.Text(content);
    return text.offsetFromPosition(entry.sourceLineNumber, entry.sourceColumnNumber);
  }

  async function toOffset(source: string|null, location: SDK.DebuggerModel.Location|null) {
    if (!location || !source) {
      return null;
    }
    const text = new TextUtils.Text.Text(source);
    return text.offsetFromPosition(location.lineNumber, location.columnNumber);
  }

  it('can resolve single scope mappings with source map', async () => {
    const sourceMapUrl = 'file:///tmp/example.js.min.map';
    // This example was minified with terser v5.7.0 with following command.
    // 'terser index.js -m --toplevel -o example.min.js --source-map "url=example.min.js.map,includeSources"'
    const source = `function o(o,n){console.log(o,n)}o(1,2);\n//# sourceMappingURL=${sourceMapUrl}`;
    const scopes = '          {                     }';

    // The original scopes below have to match with how the source map translates the scope, so it
    // does not align perfectly with the source language scopes. In principle, this test could only
    // assert that the tests are approximately correct; currently, we assert an exact match.
    const originalSource = 'function unminified(par1, par2) {\n  console.log(par1, par2);\n}\nunminified(1, 2);\n';
    const originalScopes = '         {                       \n                          \n }';
    const expectedOffsets = parseScopeChain(originalScopes);

    const sourceMapContent = {
      version: 3,
      names: ['unminified', 'par1', 'par2', 'console', 'log'],
      sources: ['index.js'],
      sourcesContent: [originalSource],
      mappings: 'AAAA,SAASA,EAAWC,EAAMC,GACxBC,QAAQC,IAAIH,EAAMC,EACpB,CACAF,EAAW,EAAG',
    };
    const sourceMapJson = JSON.stringify(sourceMapContent);

    const scopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 42}, {name: 'n', value: 1}]);
    const callFrame = await backend.createCallFrame(
        target, {url: URL, content: source}, scopes, {url: sourceMapUrl, content: sourceMapJson}, [scopeObject]);

    // Get source map for mapping locations to 'editor' offsets.
    const sourceMap = await callFrame.debuggerModel.sourceMapManager().sourceMapForClientPromise(callFrame.script);

    const scopeMappings =
        await Sources.DebuggerPlugin.computeScopeMappings(callFrame, l => toOffsetWithSourceMap(sourceMap, l));

    const text = new TextUtils.Text.Text(originalSource);
    assert.lengthOf(scopeMappings, 1);
    assert.strictEqual(
        scopeMappings[0].scopeStart,
        text.offsetFromPosition(expectedOffsets[0].startLine, expectedOffsets[0].startColumn));
    assert.strictEqual(
        scopeMappings[0].scopeEnd, text.offsetFromPosition(expectedOffsets[0].endLine, expectedOffsets[0].endColumn));
    assert.strictEqual(scopeMappings[0].variableMap.get('par1')?.value, 42);
    assert.strictEqual(scopeMappings[0].variableMap.get('par2')?.value, 1);
  });

  it('can resolve nested scope mappings with source map', async () => {
    const sourceMapUrl = 'file:///tmp/example.js.min.map';
    // This example was minified with terser v5.7.0 with following command.
    // 'terser index.js -m --toplevel -o example.min.js --source-map "url=example.min.js.map,includeSources"'
    const source =
        `function o(o){const n=console.log.bind(console);for(let c=0;c<o;c++)n(c)}o(10);\n//# sourceMappingURL=${
            sourceMapUrl}`;
    const scopes =
        '          {                                        <                   >}                          ';

    const originalSource =
        'function f(n) {\n  const c = console.log.bind(console);\n  for (let i = 0; i < n; i++) c(i);\n}\nf(10);\n';
    const originalScopes =
        '         {     \n                                      \n  <                                >\n }';
    const expectedOffsets = parseScopeChain(originalScopes);

    const sourceMapContent = {
      version: 3,
      names: ['f', 'n', 'c', 'console', 'log', 'bind', 'i'],
      sources: ['index.js'],
      sourcesContent: [originalSource],
      mappings:
          'AAAA,SAASA,EAAEC,GACT,MAAMC,EAAIC,QAAQC,IAAIC,KAAKF,SAC3B,IAAK,IAAIG,EAAI,EAAGA,EAAIL,EAAGK,IAAKJ,EAAEI,EAChC,CACAN,EAAE',
    };
    const sourceMapJson = JSON.stringify(sourceMapContent);

    const functionScopeObject = backend.createSimpleRemoteObject([{name: 'o', value: 10}, {name: 'n', value: 1234}]);
    const forScopeObject = backend.createSimpleRemoteObject([{name: 'c', value: 5}]);

    const callFrame = await backend.createCallFrame(
        target, {url: URL, content: source}, scopes, {url: sourceMapUrl, content: sourceMapJson},
        [forScopeObject, functionScopeObject]);

    // Get source map for mapping locations to 'editor' offsets.
    const sourceMap = await callFrame.debuggerModel.sourceMapManager().sourceMapForClientPromise(callFrame.script);

    const scopeMappings =
        await Sources.DebuggerPlugin.computeScopeMappings(callFrame, l => toOffsetWithSourceMap(sourceMap, l));

    const text = new TextUtils.Text.Text(originalSource);
    assert.lengthOf(scopeMappings, 2);
    assert.strictEqual(
        scopeMappings[0].scopeStart,
        text.offsetFromPosition(expectedOffsets[0].startLine, expectedOffsets[0].startColumn));
    assert.strictEqual(
        scopeMappings[0].scopeEnd, text.offsetFromPosition(expectedOffsets[0].endLine, expectedOffsets[0].endColumn));
    assert.strictEqual(scopeMappings[0].variableMap.get('i')?.value, 5);
    assert.strictEqual(scopeMappings[0].variableMap.size, 1);
    assert.strictEqual(
        scopeMappings[1].scopeStart,
        text.offsetFromPosition(expectedOffsets[1].startLine, expectedOffsets[1].startColumn));
    assert.strictEqual(
        scopeMappings[1].scopeEnd, text.offsetFromPosition(expectedOffsets[1].endLine, expectedOffsets[1].endColumn));
    assert.strictEqual(scopeMappings[1].variableMap.get('n')?.value, 10);
    assert.strictEqual(scopeMappings[1].variableMap.get('c')?.value, 1234);
    assert.strictEqual(scopeMappings[1].variableMap.size, 2);
  });

  it('can resolve simple scope mappings', async () => {
    const source = 'function f(a) { debugger } f(1)';
    const scopes = '          {              }';
    const expectedOffsets = parseScopeChain(scopes);

    const functionScopeObject = backend.createSimpleRemoteObject([{name: 'a', value: 1}]);

    const callFrame =
        await backend.createCallFrame(target, {url: URL, content: source}, scopes, null, [functionScopeObject]);

    const scopeMappings = await Sources.DebuggerPlugin.computeScopeMappings(callFrame, l => toOffset(source, l));

    assert.lengthOf(scopeMappings, 1);
    assert.strictEqual(scopeMappings[0].scopeStart, expectedOffsets[0].startColumn);
    assert.strictEqual(scopeMappings[0].scopeEnd, expectedOffsets[0].endColumn);
    assert.strictEqual(scopeMappings[0].variableMap.get('a')?.value, 1);
    assert.strictEqual(scopeMappings[0].variableMap.size, 1);
  });

  it('can resolve nested scope mappings for block with no variables', async () => {
    const source = 'function f() { let a = 1; { debugger } } f()';
    const scopes = '          {               <          > }';
    const expectedOffsets = parseScopeChain(scopes);

    const functionScopeObject = backend.createSimpleRemoteObject([{name: 'a', value: 1}]);
    const blockScopeObject = backend.createSimpleRemoteObject([]);

    const callFrame = await backend.createCallFrame(
        target, {url: URL, content: source}, scopes, null, [blockScopeObject, functionScopeObject]);

    const scopeMappings = await Sources.DebuggerPlugin.computeScopeMappings(callFrame, l => toOffset(source, l));

    assert.lengthOf(scopeMappings, 2);
    assert.strictEqual(scopeMappings[0].scopeStart, expectedOffsets[0].startColumn);
    assert.strictEqual(scopeMappings[0].scopeEnd, expectedOffsets[0].endColumn);
    assert.strictEqual(scopeMappings[0].variableMap.size, 0);
    assert.strictEqual(scopeMappings[1].scopeStart, expectedOffsets[1].startColumn);
    assert.strictEqual(scopeMappings[1].scopeEnd, expectedOffsets[1].endColumn);
    assert.strictEqual(scopeMappings[1].variableMap.get('a')?.value, 1);
    assert.strictEqual(scopeMappings[1].variableMap.size, 1);
  });

  it('can resolve nested scope mappings for function with no variables', async () => {
    const source = 'function f() { console.log("Hi"); { let a = 1; debugger } } f()';
    const scopes = '          {                       <                     > }';
    const expectedOffsets = parseScopeChain(scopes);

    const functionScopeObject = backend.createSimpleRemoteObject([]);
    const blockScopeObject = backend.createSimpleRemoteObject([{name: 'a', value: 1}]);

    const callFrame = await backend.createCallFrame(
        target, {url: URL, content: source}, scopes, null, [blockScopeObject, functionScopeObject]);

    const scopeMappings = await Sources.DebuggerPlugin.computeScopeMappings(callFrame, l => toOffset(source, l));

    assert.lengthOf(scopeMappings, 2);
    assert.strictEqual(scopeMappings[0].scopeStart, expectedOffsets[0].startColumn);
    assert.strictEqual(scopeMappings[0].scopeEnd, expectedOffsets[0].endColumn);
    assert.strictEqual(scopeMappings[0].variableMap.size, 1);
    assert.strictEqual(scopeMappings[0].variableMap.get('a')?.value, 1);
    assert.strictEqual(scopeMappings[1].scopeStart, expectedOffsets[1].startColumn);
    assert.strictEqual(scopeMappings[1].scopeEnd, expectedOffsets[1].endColumn);
    assert.strictEqual(scopeMappings[1].variableMap.size, 0);
  });
});

function makeState(doc: string, extensions: CodeMirror.Extension = []) {
  return CodeMirror.EditorState.create({
    doc,
    extensions: [
      extensions,
      TextEditor.Config.baseConfiguration(doc),
      TextEditor.Config.autocompletion.instance(),
    ],
  });
}

describe('Inline variable view parser', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  it('parses simple identifier', () => {
    const state = makeState('c', CodeMirror.javascript.javascriptLanguage);
    const variables = Sources.DebuggerPlugin.getVariableNamesByLine(state, 0, 1, 1);
    assert.deepEqual(variables, [{line: 0, from: 0, id: 'c'}]);
  });

  it('parses simple function', () => {
    const code = `function f(o) {
      let a = 1;
      debugger;
    }`;
    const state = makeState(code, CodeMirror.javascript.javascriptLanguage);
    const variables = Sources.DebuggerPlugin.getVariableNamesByLine(state, 10, code.length, code.indexOf('debugger'));
    assert.deepEqual(variables, [{line: 0, from: 11, id: 'o'}, {line: 1, from: 26, id: 'a'}]);
  });

  it('parses patterns', () => {
    const code = `function f(o) {
      let {x: a, y: [b, c]} = {x: o, y: [1, 2]};
      console.log(a + b + c);
      debugger;
    }`;
    const state = makeState(code, CodeMirror.javascript.javascriptLanguage);
    const variables = Sources.DebuggerPlugin.getVariableNamesByLine(state, 10, code.length, code.indexOf('debugger'));
    assert.deepEqual(variables, [
      {line: 0, from: 11, id: 'o'},
      {line: 1, from: 30, id: 'a'},
      {line: 1, from: 37, id: 'b'},
      {line: 1, from: 40, id: 'c'},
      {line: 1, from: 50, id: 'o'},
      {line: 2, from: 71, id: 'console'},
      {line: 2, from: 83, id: 'a'},
      {line: 2, from: 87, id: 'b'},
      {line: 2, from: 91, id: 'c'},
    ]);
  });

  it('parses function with nested block', () => {
    const code = `function f(o) {
      let a = 1;
      {
        let a = 2;
        debugger;
      }
    }`;
    const state = makeState(code, CodeMirror.javascript.javascriptLanguage);
    const variables = Sources.DebuggerPlugin.getVariableNamesByLine(state, 10, code.length, code.indexOf('debugger'));
    assert.deepEqual(
        variables, [{line: 0, from: 11, id: 'o'}, {line: 1, from: 26, id: 'a'}, {line: 3, from: 53, id: 'a'}]);
  });

  it('parses function variable, ignores shadowing let in sibling block', () => {
    const code = `function f(o) {
      let a = 1;
      {
        let a = 2;
        console.log(a);
      }
      debugger;
    }`;
    const state = makeState(code, CodeMirror.javascript.javascriptLanguage);
    const variables = Sources.DebuggerPlugin.getVariableNamesByLine(state, 10, code.length, code.indexOf('debugger'));
    assert.deepEqual(
        variables, [{line: 0, from: 11, id: 'o'}, {line: 1, from: 26, id: 'a'}, {line: 4, from: 68, id: 'console'}]);
  });

  it('parses function variable, ignores shadowing const in sibling block', () => {
    const code = `function f(o) {
      let a = 1;
      {
        const a = 2;
        console.log(a);
      }
      debugger;
    }`;
    const state = makeState(code, CodeMirror.javascript.javascriptLanguage);
    const variables = Sources.DebuggerPlugin.getVariableNamesByLine(state, 10, code.length, code.indexOf('debugger'));
    assert.deepEqual(
        variables, [{line: 0, from: 11, id: 'o'}, {line: 1, from: 26, id: 'a'}, {line: 4, from: 70, id: 'console'}]);
  });

  it('parses function variable, ignores shadowing typed const in sibling block', () => {
    const code = `function f(o) {
      let a: number = 1;
      {
        const a: number = 2;
        console.log(a);
      }
      debugger;
    }`;
    const state = makeState(code, CodeMirror.javascript.javascriptLanguage);
    const variables = Sources.DebuggerPlugin.getVariableNamesByLine(state, 10, code.length, code.indexOf('debugger'));
    assert.deepEqual(
        variables, [{line: 0, from: 11, id: 'o'}, {line: 1, from: 26, id: 'a'}, {line: 4, from: 86, id: 'console'}]);
  });

  it('parses function variable, reports all vars', () => {
    const code = `function f(o) {
      var a = 1;
      {
        var a = 2;
        console.log(a);
      }
      debugger;
    }`;
    const state = makeState(code, CodeMirror.javascript.javascriptLanguage);
    const variables = Sources.DebuggerPlugin.getVariableNamesByLine(state, 10, code.length, code.indexOf('debugger'));
    assert.deepEqual(variables, [
      {line: 0, from: 11, id: 'o'},
      {line: 1, from: 26, id: 'a'},
      {line: 3, from: 53, id: 'a'},
      {line: 4, from: 68, id: 'console'},
      {line: 4, from: 80, id: 'a'},
    ]);
  });

  it('parses function variable, handles shadowing in doubly nested scopes', () => {
    const code = `function f() {
      let a = 1;
      let b = 2;
      let c = 3;
      {
        let b;
        {
          const c = 4;
          b = 5;
          console.log(c);
        }
        console.log(c);
      }
      debugger;
    }`;
    const state = makeState(code, CodeMirror.javascript.javascriptLanguage);
    const variables = Sources.DebuggerPlugin.getVariableNamesByLine(state, 10, code.length, code.indexOf('debugger'));
    assert.deepEqual(variables, [
      {line: 1, from: 25, id: 'a'},
      {line: 2, from: 42, id: 'b'},
      {line: 3, from: 59, id: 'c'},
      {line: 9, from: 149, id: 'console'},
      {line: 11, from: 183, id: 'console'},
      {line: 11, from: 195, id: 'c'},
    ]);
  });

  it('parses function variable, handles shadowing with object pattern', () => {
    const code = `function f() {
      let a = 1;
      {
        let {x: b, y: a} = {x: 1, y: 2};
        console.log(a + b);
      }
      console.log(a);
      debugger;
    }`;
    const state = makeState(code, CodeMirror.javascript.javascriptLanguage);
    const variables = Sources.DebuggerPlugin.getVariableNamesByLine(state, 10, code.length, code.indexOf('debugger'));
    assert.deepEqual(variables, [
      {line: 1, from: 25, id: 'a'},
      {line: 4, from: 89, id: 'console'},
      {line: 6, from: 123, id: 'console'},
      {line: 6, from: 135, id: 'a'},
    ]);
  });

  it('parses function variable, handles shadowing with array pattern', () => {
    const code = `function f() {
      let a = 1;
      {
        const [b, a] = [1, 2];
        console.log(a + b);
      }
      console.log(a);
      debugger;
    }`;
    const state = makeState(code, CodeMirror.javascript.javascriptLanguage);
    const variables = Sources.DebuggerPlugin.getVariableNamesByLine(state, 10, code.length, code.indexOf('debugger'));
    assert.deepEqual(variables, [
      {line: 1, from: 25, id: 'a'},
      {line: 4, from: 79, id: 'console'},
      {line: 6, from: 113, id: 'console'},
      {line: 6, from: 125, id: 'a'},
    ]);
  });

  it('extracts variable identifiers across C++, Java, and StreamLanguage (Go) while excluding member fields',
     async () => {
       const cppCode = `int compute(int input) {
  int localVal = input + obj.memberField;
  return localVal;
}`;
       const {cppLanguage} = await CodeMirror.cpp();
       const cppState = makeState(cppCode, cppLanguage);
       const cppVars = Sources.DebuggerPlugin.getVariableNamesByLine(cppState, 0, cppCode.length, cppCode.length,
                                                                     /* useOriginalScopes */ true);
       assert.deepEqual(cppVars.map(v => v.id), ['input', 'localVal', 'input', 'obj', 'localVal']);

       const javaCode = `int compute(int input) {
  int localVal = input + obj.memberField + helper();
  return localVal;
}`;
       const {javaLanguage} = await CodeMirror.java();
       const javaState = makeState(javaCode, javaLanguage);
       const javaVars = Sources.DebuggerPlugin.getVariableNamesByLine(javaState, 0, javaCode.length, javaCode.length,
                                                                      /* useOriginalScopes */ true);
       assert.deepEqual(javaVars.map(v => v.id), ['input', 'localVal', 'input', 'obj', 'localVal']);

       const goCode = `func compute(input int) int {
  localVal := input + obj.memberField
  return localVal
}`;
       const goLanguage = await CodeMirror.go();
       const goState = makeState(goCode, goLanguage);
       const goVars = Sources.DebuggerPlugin.getVariableNamesByLine(goState, 0, goCode.length, goCode.length,
                                                                    /* useOriginalScopes */ true);
       assert.includeMembers(goVars.map(v => v.id), ['input', 'localVal', 'obj']);
       assert.notInclude(goVars.map(v => v.id), 'memberField');
     });
});

describe('Inline variable view scope value resolution', () => {
  setupGlobalTestUniverseHooks();
  it('resolves single variable in single scope', () => {
    const value42 = {type: Protocol.Runtime.RemoteObjectType.Number, value: 42} as SDK.RemoteObject.RemoteObject;
    const scopeMappings = [{scopeStart: 0, scopeEnd: 10, variableMap: new Map([['a', value42]])}];
    const variableNames = [{line: 3, from: 5, id: 'a'}];
    const valuesByLine = Sources.DebuggerPlugin.getVariableValuesByLine(scopeMappings, variableNames);

    assert.strictEqual(valuesByLine?.size, 1);
    assert.strictEqual(valuesByLine?.get(3)?.size, 1);
    assert.strictEqual(valuesByLine?.get(3)?.get('a')?.value, 42);
  });

  it('resolves shadowed variables', () => {
    const value1 = {type: Protocol.Runtime.RemoteObjectType.Number, value: 1} as SDK.RemoteObject.RemoteObject;
    const value2 = {type: Protocol.Runtime.RemoteObjectType.Number, value: 2} as SDK.RemoteObject.RemoteObject;
    const scopeMappings = [
      {scopeStart: 10, scopeEnd: 20, variableMap: new Map([['a', value1]])},
      {scopeStart: 0, scopeEnd: 30, variableMap: new Map([['a', value2]])},
    ];
    const variableNames = [
      {line: 0, from: 5, id: 'a'},    // Falls into the outer scope.
      {line: 10, from: 15, id: 'a'},  // Inner scope.
      {line: 20, from: 25, id: 'a'},  // Outer scope.
      {line: 30, from: 35, id: 'a'},  // Outside of any scope.
    ];
    const valuesByLine = Sources.DebuggerPlugin.getVariableValuesByLine(scopeMappings, variableNames);

    assert.strictEqual(valuesByLine?.size, 3);
    assert.strictEqual(valuesByLine?.get(0)?.size, 1);
    assert.strictEqual(valuesByLine?.get(0)?.get('a')?.value, 2);
    assert.strictEqual(valuesByLine?.get(10)?.size, 1);
    assert.strictEqual(valuesByLine?.get(10)?.get('a')?.value, 1);
    assert.strictEqual(valuesByLine?.get(20)?.size, 1);
    assert.strictEqual(valuesByLine?.get(20)?.get('a')?.value, 2);
  });

  it('resolves multiple variables on the same line', () => {
    const value1 = {type: Protocol.Runtime.RemoteObjectType.Number, value: 1} as SDK.RemoteObject.RemoteObject;
    const value2 = {type: Protocol.Runtime.RemoteObjectType.Number, value: 2} as SDK.RemoteObject.RemoteObject;
    const scopeMappings = [{scopeStart: 10, scopeEnd: 20, variableMap: new Map([['a', value1], ['b', value2]])}];
    const variableNames = [
      {line: 10, from: 11, id: 'a'},
      {line: 10, from: 13, id: 'b'},
      {line: 10, from: 15, id: 'a'},
    ];
    const valuesByLine = Sources.DebuggerPlugin.getVariableValuesByLine(scopeMappings, variableNames);

    assert.strictEqual(valuesByLine?.size, 1);
    assert.strictEqual(valuesByLine?.get(10)?.size, 2);
    assert.strictEqual(valuesByLine?.get(10)?.get('a')?.value, 1);
    assert.strictEqual(valuesByLine?.get(10)?.get('b')?.value, 2);
  });

  it('shadows outer variables when an inner or inactive sibling scope maps a variable to null', async () => {
    const callFrame = sinon.createStubInstance(SDK.DebuggerModel.CallFrame);
    const target = createTarget();
    callFrame.debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel)!;
    callFrame.location.returns(
        new SDK.DebuggerModel.Location(callFrame.debuggerModel, '0' as Protocol.Runtime.ScriptId, 0, 50));
    callFrame.evaluate.resolves({object: new SDK.RemoteObject.LocalJSONObject({0: 42})});

    const inactiveBlockScope = {
      start: {line: 2, column: 0},
      end: {line: 4, column: 0},
      isStackFrame: false,
      kind: 'block',
      variables: ['x'],
      children: [],
    };
    const functionScope = {
      start: {line: 0, column: 0},
      end: {line: 10, column: 0},
      isStackFrame: true,
      kind: 'function',
      variables: ['x'],
      children: [inactiveBlockScope],
    };
    const generatedRange = {
      start: {line: 0, column: 0},
      end: {line: 0, column: 200},
      isStackFrame: true,
      isHidden: false,
      values: ['a'],
      children: [],
    };
    const entry = new SDK.SourceMapScopeChainEntry.SourceMapScopeChainEntry(callFrame, functionScope, generatedRange,
                                                                            true, undefined);

    const scopeMappings = await Sources.DebuggerPlugin.computeScopeMappings(
        callFrame,
        async () => null,
        (line, col) => line * 10 + col,
        [entry],
    );
    const valuesByLine = Sources.DebuggerPlugin.getVariableValuesByLine(scopeMappings, [
      {line: 1, from: 15, id: 'x'},  // In functionScope (outside inactive block): resolves to 42.
      {line: 3, from: 30, id: 'x'},  // Inside inactiveBlockScope (20..40): shadowed by null!
      {line: 6, from: 60, id: 'x'},  // After inactiveBlockScope: resolves to 42.
    ]);

    assert.strictEqual(valuesByLine?.get(1)?.get('x')?.value, 42);
    assert.isUndefined(valuesByLine?.get(3)?.get('x'));
    assert.strictEqual(valuesByLine?.get(6)?.get('x')?.value, 42);
  });

  it('includes outer Closure and Global SourceMapScopeChainEntry scopes beyond the Local scope', async () => {
    const callFrame = sinon.createStubInstance(SDK.DebuggerModel.CallFrame);
    const target = createTarget();
    callFrame.debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel)!;
    callFrame.location.returns(
        new SDK.DebuggerModel.Location(callFrame.debuggerModel, '0' as Protocol.Runtime.ScriptId, 0, 20));
    callFrame.evaluate.callsFake(
        async ({expression}) => ({
          object: new SDK.RemoteObject.LocalJSONObject({0: expression.includes('localCompiled') ? 10 : 20}),
        }));

    const innerFunctionScope = {
      start: {line: 2, column: 0},
      end: {line: 5, column: 0},
      isStackFrame: true,
      kind: 'function',
      variables: ['localVar'],
      children: [],
    };
    const outerClosureScope = {
      start: {line: 0, column: 0},
      end: {line: 10, column: 0},
      isStackFrame: true,
      kind: 'function',
      variables: ['closureVar'],
      children: [innerFunctionScope],
    };

    const innerEntry =
        new SDK.SourceMapScopeChainEntry.SourceMapScopeChainEntry(callFrame, innerFunctionScope, {
          start: {line: 0, column: 10},
          end: {line: 0, column: 50},
          isStackFrame: true,
          isHidden: false,
          values: ['localCompiled'],
          children: [],
        },
                                                                  /* isInnerMostFunction */ true, undefined);
    const outerEntry =
        new SDK.SourceMapScopeChainEntry.SourceMapScopeChainEntry(callFrame, outerClosureScope, {
          start: {line: 0, column: 0},
          end: {line: 0, column: 100},
          isStackFrame: true,
          isHidden: false,
          values: ['closureCompiled'],
          children: [],
        },
                                                                  /* isInnerMostFunction */ false, undefined);

    const scopeMappings = await Sources.DebuggerPlugin.computeScopeMappings(
        callFrame,
        async () => null,
        (line, col) => line * 10 + col,
        [innerEntry, outerEntry],
    );

    assert.strictEqual(Sources.DebuggerPlugin.findVariableInScopeMappings('localVar', 30, scopeMappings).value?.value,
                       10);
    assert.strictEqual(Sources.DebuggerPlugin.findVariableInScopeMappings('closureVar', 30, scopeMappings).value?.value,
                       20);
  });
});

describe('ScopeMappingsCache', () => {
  setupGlobalTestUniverseHooks();
  const scopeMappings: Sources.DebuggerPlugin.ScopeMapping[] = [{scopeStart: 0, scopeEnd: 10, variableMap: new Map()}];

  function setup() {
    const {uiSourceCode} = createContentProviderUISourceCode(
        {url: urlString`http://example.com/script.js`, mimeType: 'text/javascript', content: 'let x = 42;'});
    const cache = new Sources.DebuggerPlugin.ScopeMappingsCache(uiSourceCode);
    const compute = sinon.stub<[], Promise<Sources.DebuggerPlugin.ScopeMapping[]>>().resolves(scopeMappings);
    const sdkFrame = sinon.createStubInstance(SDK.DebuggerModel.CallFrame);
    const frame = StackTrace.StackTrace.DebuggableFrameFlavor.for(stubFrame<StackTrace.StackTrace.DebuggableFrame>(
                                                                      {sdkFrame, line: 0, column: 0}));
    return {uiSourceCode, cache, compute, sdkFrame, frame};
  }

  it('computes the scope mappings once per frame', async () => {
    const {cache, compute, frame} = setup();

    assert.strictEqual(await cache.get(frame, compute), scopeMappings);
    assert.strictEqual(await cache.get(frame, compute), scopeMappings);
    sinon.assert.calledOnce(compute);
  });

  it('re-computes the scope mappings when the same SDK CallFrame gets re-translated', async () => {
    const {cache, compute, sdkFrame, frame} = setup();
    await cache.get(frame, compute);

    // E.g. a source map got attached and the frame now points somewhere else.
    const retranslatedFrame =
        StackTrace.StackTrace.DebuggableFrameFlavor.for(stubFrame<StackTrace.StackTrace.DebuggableFrame>(
                                                            {sdkFrame, line: 5, column: 2}));
    assert.notStrictEqual(retranslatedFrame, frame);
    await cache.get(retranslatedFrame, compute);

    sinon.assert.calledTwice(compute);
  });

  it('does not provide scope mappings while the UISourceCode has unsaved edits', async () => {
    const {uiSourceCode, cache, compute, frame} = setup();
    await cache.get(frame, compute);

    uiSourceCode.setWorkingCopy('\n\n\nlet x = 42;');
    assert.isNull(cache.get(frame, compute));

    uiSourceCode.resetWorkingCopy();
    assert.strictEqual(await cache.get(frame, compute), scopeMappings);
    sinon.assert.calledOnce(compute);
  });

  it('re-computes the scope mappings after being cleared', async () => {
    const {cache, compute, frame} = setup();
    await cache.get(frame, compute);

    cache.clear();
    await cache.get(frame, compute);

    sinon.assert.calledTwice(compute);
  });
});

describe('DebuggerPlugin', () => {
  describe('computePopoverHighlightRange', () => {
    const {computePopoverHighlightRange} = Sources.DebuggerPlugin;

    it('correctly returns highlight range depending on cursor position and selection', () => {
      const doc = 'Hello World!';
      const selection = CodeMirror.EditorSelection.create([
        CodeMirror.EditorSelection.range(2, 5),
      ]);
      const state = CodeMirror.EditorState.create({doc, selection});
      assert.isNull(computePopoverHighlightRange(state, 'text/plain', 0));
      assert.deepInclude(computePopoverHighlightRange(state, 'text/plain', 2), {from: 2, to: 5});
      assert.deepInclude(computePopoverHighlightRange(state, 'text/plain', 5), {from: 2, to: 5});
      assert.isNull(computePopoverHighlightRange(state, 'text/plain', 10));
      assert.isNull(computePopoverHighlightRange(state, 'text/plain', doc.length - 1));
    });

    describe('in JavaScript files', () => {
      const extensions = [CodeMirror.javascript.javascript()];

      it('correctly returns highlight range for member assignments', () => {
        const doc = 'obj.foo = 42;';
        const state = CodeMirror.EditorState.create({doc, extensions});

        assert.deepInclude(computePopoverHighlightRange(state, 'text/javascript', 0), {from: 0, to: 3});
        assert.deepInclude(computePopoverHighlightRange(state, 'text/javascript', 4), {from: 0, to: 7});
      });

      it('correctly returns highlight range for member assignments involving `this`', () => {
        const doc = 'this.x = bar;';
        const state = CodeMirror.EditorState.create({doc, extensions});

        assert.deepInclude(computePopoverHighlightRange(state, 'text/javascript', 0), {from: 0, to: 4});
        assert.deepInclude(computePopoverHighlightRange(state, 'text/javascript', 5), {from: 0, to: 6});
      });

      it('correctly reports function calls as potentially side-effecting', () => {
        const doc = 'getRandomCoffee().name';
        const state = CodeMirror.EditorState.create({doc, extensions});

        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf('getRandomCoffee')),
            {containsSideEffects: false},
        );
        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.lastIndexOf('.')),
            {containsSideEffects: true},
        );
        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf('name')),
            {containsSideEffects: true},
        );
      });

      it('correctly reports method calls as potentially side-effecting', () => {
        const doc = 'utils.getRandomCoffee().name';
        const state = CodeMirror.EditorState.create({doc, extensions});

        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf('utils')),
            {containsSideEffects: false},
        );
        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf('getRandomCoffee')),
            {containsSideEffects: false},
        );
        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.lastIndexOf('.')),
            {containsSideEffects: true},
        );
        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf('name')),
            {containsSideEffects: true},
        );
      });

      it('correctly reports function calls in property accesses as potentially side-effecting', () => {
        const doc = 'bar[foo()]';
        const state = CodeMirror.EditorState.create({doc, extensions});

        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf('bar')),
            {containsSideEffects: false, from: 0, to: 'bar'.length},
        );
        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf('[')),
            {containsSideEffects: true, from: 0, to: doc.length},
        );
        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf(']')),
            {containsSideEffects: true, from: 0, to: doc.length},
        );
      });

      it('correct reports postfix increments in property accesses as potentially side-effecting', () => {
        const doc = 'a[i++]';
        const state = CodeMirror.EditorState.create({doc, extensions});

        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf('[')),
            {containsSideEffects: true, from: 0, to: doc.length},
        );
        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf(']')),
            {containsSideEffects: true, from: 0, to: doc.length},
        );
      });

      it('correctly reports postfix decrements in property accesses as potentially side-effecting', () => {
        const doc = 'a[i--]';
        const state = CodeMirror.EditorState.create({doc, extensions});

        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf('[')),
            {containsSideEffects: true, from: 0, to: doc.length},
        );
        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf(']')),
            {containsSideEffects: true, from: 0, to: doc.length},
        );
      });

      it('correctly reports prefix increments in property accesses as potentially side-effecting', () => {
        const doc = 'array[++index]';
        const state = CodeMirror.EditorState.create({doc, extensions});

        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf('[')),
            {containsSideEffects: true, from: 0, to: doc.length},
        );
        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf(']')),
            {containsSideEffects: true, from: 0, to: doc.length},
        );
      });

      it('correctly reports prefix decrements in property accesses as potentially side-effecting', () => {
        const doc = 'array[--index]';
        const state = CodeMirror.EditorState.create({doc, extensions});

        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf('[')),
            {containsSideEffects: true, from: 0, to: doc.length},
        );
        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf(']')),
            {containsSideEffects: true, from: 0, to: doc.length},
        );
      });

      it('correctly reports assignment expressions in property accesses as potentially side-effecting', () => {
        const doc = 'array[index *= 5]';
        const state = CodeMirror.EditorState.create({doc, extensions});

        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf('[')),
            {containsSideEffects: true, from: 0, to: doc.length},
        );
        assert.deepInclude(
            computePopoverHighlightRange(state, 'text/javascript', doc.indexOf(']')),
            {containsSideEffects: true, from: 0, to: doc.length},
        );
      });

      it('correctly reports potential side-effects within a larger script', () => {
        const doc = `var a = new Array();
var i = 0;
a[i++];
a[i--];
a[++i];
a[--i];
a[i *= 5];
a[foo()];`;
        const state = CodeMirror.EditorState.create({doc, extensions});

        for (let offset = 0; (offset = doc.indexOf('a[', offset) + 1) !== 0;) {
          assert.deepInclude(
              computePopoverHighlightRange(state, 'text/javascript', offset),
              {containsSideEffects: true},
          );
        }
      });

      it('correctly identifies side-effecting constructs (new, tagged template, import, delete)', () => {
        const {containsSideEffects} = Sources.DebuggerPlugin;

        const checkCode = (code: string) => {
          const state = CodeMirror.EditorState.create({doc: code, extensions});
          const tree = CodeMirror.ensureSyntaxTree(state, code.length, 5000);
          assert.exists(tree);
          return containsSideEffects(state.doc, tree.topNode);
        };

        assert.isTrue(checkCode('new Trap()'));
        assert.isTrue(checkCode('myTag`hello`'));
        assert.isTrue(checkCode('import("./mod.js")'));
        assert.isTrue(checkCode('delete obj.prop'));
        assert.isTrue(checkCode('x = 1'));
        assert.isTrue(checkCode('fn()'));
        assert.isFalse(checkCode('obj.prop'));
        assert.isFalse(checkCode('x'));
      });

      it('correctly reports new expressions, tagged templates, dynamic imports, and delete operators as side-effecting in popover range',
         () => {
           const checkHoverSideEffects = (doc: string, cursorOffset: number) => {
             const state = CodeMirror.EditorState.create({doc, extensions});
             const result = computePopoverHighlightRange(state, 'text/javascript', cursorOffset);
             return result?.containsSideEffects;
           };

           const code1 = 'let v = new Trap().status;';
           assert.isTrue(checkHoverSideEffects(code1, code1.indexOf('status')));

           const code2 = 'let v = myTag`test`.status;';
           assert.isTrue(checkHoverSideEffects(code2, code2.indexOf('status')));

           const code3 = 'let v = (import("./mod.js")).status;';
           assert.isTrue(checkHoverSideEffects(code3, code3.indexOf('status')));

           const code4 = 'let v = a[delete obj.prop];';
           assert.isTrue(checkHoverSideEffects(code4, code4.indexOf('[')));
         });
    });

    describe('in HTML files', () => {
      it('correctly returns highlight range for variables in inline <script>s', () => {
        const doc = `<!DOCTYPE html>
<script type="text/javascript">
globalThis.foo = bar + baz;
</script>`;
        const extensions = [CodeMirror.html.html()];
        const state = CodeMirror.EditorState.create({doc, extensions});
        for (const name of ['bar', 'baz']) {
          const from = doc.indexOf(name);
          const to = from + name.length;
          assert.deepInclude(
              computePopoverHighlightRange(state, 'text/html', from),
              {from, to},
              `did not correct highlight '${name}'`,
          );
        }
      });

      it('correctly returns highlight range for variables in inline event handlers', () => {
        const doc = `<!DOCTYPE html>
<button onclick="foo(bar, baz)">Click me!</button>`;
        const extensions = [CodeMirror.html.html()];
        const state = CodeMirror.EditorState.create({doc, extensions});
        for (const name of ['foo', 'bar', 'baz']) {
          const from = doc.indexOf(name);
          const to = from + name.length;
          assert.deepInclude(
              computePopoverHighlightRange(state, 'text/html', from),
              {from, to},
              `did not correct highlight '${name}'`,
          );
        }
      });
    });

    describe('in TSX files', () => {
      it('correctly returns highlight range for field accesses', () => {
        const doc = `function foo(obj: any): number {
  return obj.x + obj.y;
}`;
        const extensions = [CodeMirror.javascript.tsxLanguage];
        const state = CodeMirror.EditorState.create({doc, extensions});
        for (const name of ['x', 'y']) {
          const pos = doc.lastIndexOf(name);
          const from = pos - 4;
          const to = pos + name.length;
          assert.deepInclude(
              computePopoverHighlightRange(state, 'text/typescript-jsx', pos),
              {from, to},
              `did not correct highlight '${name}'`,
          );
        }
      });
    });

    describe('in non-JS languages with Lezer and StreamLanguage', () => {
      it('highlights variable identifiers and `this` while excluding `.` and `->` member fields', async () => {
        const cppDoc = 'int val = this->ptrField + obj.dotField + val;';
        const {cppLanguage} = await CodeMirror.cpp();
        const cppState = CodeMirror.EditorState.create({doc: cppDoc, extensions: [cppLanguage]});

        const valPos = cppDoc.indexOf('val');
        assert.deepEqual(
            computePopoverHighlightRange(cppState, 'text/x-c++src', valPos),
            {from: valPos, to: valPos + 3, containsSideEffects: false},
        );
        const thisPos = cppDoc.indexOf('this');
        assert.deepEqual(
            computePopoverHighlightRange(cppState, 'text/x-c++src', thisPos),
            {from: thisPos, to: thisPos + 4, containsSideEffects: false},
        );
        assert.isNull(computePopoverHighlightRange(cppState, 'text/x-c++src', cppDoc.indexOf('ptrField')));
        assert.isNull(computePopoverHighlightRange(cppState, 'text/x-c++src', cppDoc.indexOf('dotField')));
      });

      it('resolves hovered variables and shadowed null bindings via findVariableInScopeMappings', () => {
        const valueObj = {type: Protocol.Runtime.RemoteObjectType.Number, value: 99} as SDK.RemoteObject.RemoteObject;
        const scopeMappings: Sources.DebuggerPlugin.ScopeMapping[] = [
          {scopeStart: 20, scopeEnd: 40, variableMap: new Map([['x', null]])},
          {scopeStart: 0, scopeEnd: 100, variableMap: new Map([['x', valueObj]])},
        ];

        assert.deepEqual(
            Sources.DebuggerPlugin.findVariableInScopeMappings('x', 10, scopeMappings),
            {found: true, value: valueObj},
        );
        assert.deepEqual(
            Sources.DebuggerPlugin.findVariableInScopeMappings('x', 30, scopeMappings),
            {found: true, value: null},
        );
        assert.deepEqual(
            Sources.DebuggerPlugin.findVariableInScopeMappings('unknownVar', 10, scopeMappings),
            {found: false, value: null},
        );
      });
    });
  });

  describe('getPopoverRequest', () => {
    setupLocaleHooks();
    setupGlobalTestUniverseHooks();
    const source = ['function f(localVar) {', '  return localVar + obj.prop;', '}'].join('\n');
    const scopes = ['          {           ', '                             ', '}'].join('\n');

    /** Sets up a DebuggerPlugin for `source`, paused at the `return` with `localVar` being 42. */
    async function setupPausedPlugin() {
      const backend = new MockDebuggerBackend();
      const target = backend.createTarget();
      sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
          .returns(backend.universe.debuggerWorkspaceBinding);
      sinon.stub(SourceMapScopes.ScopeChainResolver.ScopeChainResolver, 'instance')
          .returns(backend.universe.scopeChainResolver);
      sinon.stub(SDK.PageResourceLoader.PageResourceLoader, 'instance').returns(backend.universe.pageResourceLoader);
      sinon.stub(Workspace.IgnoreListManager.IgnoreListManager, 'instance').returns(backend.universe.ignoreListManager);
      sinon.stub(UI.ShortcutRegistry.ShortcutRegistry, 'instance')
          .returns(sinon.createStubInstance(UI.ShortcutRegistry.ShortcutRegistry, {
            getShortcutListener: () => {},
          }));
      sinon.stub(Sources.SourcesPanel.SourcesPanel, 'instance')
          .returns(sinon.createStubInstance(Sources.SourcesPanel.SourcesPanel));
      sinon.stub(Breakpoints.BreakpointManager.BreakpointManager, 'instance')
          .returns(sinon.createStubInstance(Breakpoints.BreakpointManager.BreakpointManager, {
            breakpointLocationsForUISourceCode: [],
          }));
      const buildObjectPopover =
          sinon.stub(ObjectUI.ObjectPopoverHelper.ObjectPopoverHelper, 'buildObjectPopover')
              .resolves(sinon.createStubInstance(ObjectUI.ObjectPopoverHelper.ObjectPopoverHelper));

      const url = urlString`http://example.com/script.js`;
      const {uiSourceCode} = createContentProviderUISourceCode({url, mimeType: 'text/javascript', content: source});
      sinon.stub(backend.universe.debuggerWorkspaceBinding, 'rawLocationToUILocation')
          .callsFake(async loc =>
                         new Workspace.UISourceCode.UILocation(uiSourceCode, loc.lineNumber, loc.columnNumber));

      const scopeObject = backend.createSimpleRemoteObject([{name: 'localVar', value: 42}]);
      const callFrame = await backend.createCallFrame(target, {url, content: source}, scopes, null, [scopeObject]);
      const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel)!;
      const {scriptId} = callFrame.script;
      sinon.stub(callFrame, 'functionLocation').returns(new SDK.DebuggerModel.Location(debuggerModel, scriptId, 0, 9));
      sinon.stub(callFrame, 'location').returns(new SDK.DebuggerModel.Location(debuggerModel, scriptId, 1, 2));

      sinon.stub(debuggerModel, 'isPaused').returns(true);
      const pausedDetails = sinon.createStubInstance(SDK.DebuggerModel.DebuggerPausedDetails);
      pausedDetails.callFrames = [callFrame];
      sinon.stub(debuggerModel, 'debuggerPausedDetails').returns(pausedDetails);
      const frameFlavor =
          StackTrace.StackTrace.DebuggableFrameFlavor.for(stubFrame<StackTrace.StackTrace.DebuggableFrame>(
                                                              {sdkFrame: callFrame, uiSourceCode, line: 1, column: 2}));
      UI.Context.Context.instance().setFlavor(SDK.Target.Target, target);
      UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext,
                                              sinon.createStubInstance(SDK.RuntimeModel.ExecutionContext));
      UI.Context.Context.instance().setFlavor(StackTrace.StackTrace.DebuggableFrameFlavor, frameFlavor);

      const plugin = new Sources.DebuggerPlugin.DebuggerPlugin(uiSourceCode, {
        editorLocationToUILocation: (lineNumber: number, columnNumber?: number) =>
            ({lineNumber, columnNumber: columnNumber ?? 0}),
        uiLocationToEditorLocation: (lineNumber: number, columnNumber?: number) =>
            ({lineNumber, columnNumber: columnNumber ?? 0}),
      });
      const editor = new TextEditor.TextEditor.TextEditor(
          makeState(source, [CodeMirror.javascript.javascript(), plugin.editorExtension()]));
      sinon.stub(editor.editor, 'posAtCoords').callsFake(({x}) => x);
      sinon.stub(editor.editor, 'coordsAtPos').returns({left: 0, right: 50, top: 0, bottom: 20});
      plugin.editorInitialized(editor);

      /**
       * Simulates the user running `localVar = <value>` in the console: The scope object V8 reported with the
       * pause keeps the old value. The debugger marks the scope chains of the paused call frames stale and
       * notifies its listeners, like `DebuggerModel.invalidateScopeChains` does for a real pause.
       */
      const assignFromConsole = (value: number) => {
        const [scope] = callFrame.payload.scopeChain;
        const object = backend.createSimpleRemoteObject([{name: 'localVar', value}]);
        backend.cdpConnection.setSuccessHandler('Debugger.getScopeChain', () => ({scopeChain: [{...scope, object}]}));
        callFrame.markScopeChainStale();
        debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.ScopeChainsInvalidated, debuggerModel);
      };

      /** Hovers over the (last) occurrence of `text` and returns the value shown in the popover. */
      const hover = async (text: string) => {
        const request =
            plugin.getPopoverRequest(new MouseEvent('mousemove', {clientX: source.lastIndexOf(text), clientY: 10}));
        assert.isNotNull(request);
        assert.isTrue(await request.show(new UI.GlassPane.GlassPane()));
        const highlighted = editor.editor.contentDOM.querySelector('.cm-evaluatedExpression')?.textContent;
        request.hide?.();
        assert.isNull(editor.editor.contentDOM.querySelector('.cm-evaluatedExpression'));
        return {value: buildObjectPopover.lastCall.args[0].value, highlighted};
      };

      const inlineValues = () => editor.editor.contentDOM.querySelector('.cm-variableValues')?.textContent;
      const waitForInlineValues = async (expected: string) => {
        while (inlineValues() !== expected) {
          await spyCall(editor, 'dispatch');
        }
      };

      return {callFrame, plugin, assignFromConsole, hover, waitForInlineValues};
    }

    it('highlights the evaluated expression for both scoped variables and evaluated expressions', async () => {
      const {callFrame, plugin, hover} = await setupPausedPlugin();
      const evaluateStub =
          sinon.stub(callFrame, 'evaluate').resolves({object: new SDK.RemoteObject.LocalJSONObject(99)});

      // 1. Hover over `localVar` (resolved via scopeMappings without calling callFrame.evaluate).
      assert.deepEqual(await hover('localVar'), {value: 42, highlighted: 'localVar'});
      sinon.assert.notCalled(evaluateStub);

      // 2. Hover over `obj.prop` (falls back to callFrame.evaluate).
      assert.deepEqual(await hover('prop'), {value: 99, highlighted: 'obj.prop'});
      sinon.assert.calledOnce(evaluateStub);

      plugin.dispose();
    });

    // Regression tests for crbug.com/583942448.
    it('shows the current value of a variable that was assigned from the console while paused', async () => {
      const {plugin, assignFromConsole, hover} = await setupPausedPlugin();
      assert.strictEqual((await hover('localVar')).value, 42);

      assignFromConsole(9999);

      assert.strictEqual((await hover('localVar')).value, 9999);
      plugin.dispose();
    });

    it('updates the inline value of a variable that was assigned from the console while paused', async () => {
      const {plugin, assignFromConsole, waitForInlineValues} = await setupPausedPlugin();
      await waitForInlineValues('localVar = 42');

      assignFromConsole(9999);

      await waitForInlineValues('localVar = 9999');
      plugin.dispose();
    });
  });

  describe('breakpoint gutter markers', () => {
    setupLocaleHooks();
    setupGlobalTestUniverseHooks();
    it('updates the condition tooltip when the condition of a breakpoint is edited', async () => {
      const backend = new MockDebuggerBackend();
      const {breakpointManager} = backend.universe;
      sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
          .returns(backend.universe.debuggerWorkspaceBinding);
      sinon.stub(SourceMapScopes.ScopeChainResolver.ScopeChainResolver, 'instance')
          .returns(backend.universe.scopeChainResolver);
      sinon.stub(SDK.PageResourceLoader.PageResourceLoader, 'instance').returns(backend.universe.pageResourceLoader);
      sinon.stub(Workspace.IgnoreListManager.IgnoreListManager, 'instance').returns(backend.universe.ignoreListManager);
      sinon.stub(UI.ShortcutRegistry.ShortcutRegistry, 'instance')
          .returns(sinon.createStubInstance(UI.ShortcutRegistry.ShortcutRegistry, {
            getShortcutListener: () => {},
          }));
      sinon.stub(Sources.SourcesPanel.SourcesPanel, 'instance')
          .returns(sinon.createStubInstance(Sources.SourcesPanel.SourcesPanel));
      sinon.stub(Breakpoints.BreakpointManager.BreakpointManager, 'instance').returns(breakpointManager);

      const source = 'const x = 1;\nconsole.log(x);\n';
      const {uiSourceCode} = createContentProviderUISourceCode({
        url: urlString`http://example.com/script.js`,
        mimeType: 'text/javascript',
        content: source,
        universe: backend.universe,
      });
      const breakpoint = await breakpointManager.setBreakpoint(
          uiSourceCode, 1, 0, 'x === 1' as Breakpoints.BreakpointManager.UserCondition, /* enabled */ true,
          /* isLogpoint */ false, Breakpoints.BreakpointManager.BreakpointOrigin.USER_ACTION);
      assert.exists(breakpoint);

      const plugin = new Sources.DebuggerPlugin.DebuggerPlugin(uiSourceCode, {
        editorLocationToUILocation: (lineNumber: number, columnNumber?: number) =>
            ({lineNumber, columnNumber: columnNumber ?? 0}),
        uiLocationToEditorLocation: (lineNumber: number, columnNumber?: number) =>
            ({lineNumber, columnNumber: columnNumber ?? 0}),
      });
      const editor =
          new TextEditor.TextEditor.TextEditor(makeState(source, [CodeMirror.lineNumbers(), plugin.editorExtension()]));
      renderElementIntoDOM(editor);
      const conditionTooltipText = () =>
          editor.editor.dom.querySelector('.cm-breakpoint-conditional devtools-tooltip')?.textContent;

      let breakpointDecorationsDispatched = spyCall(editor, 'dispatch');
      plugin.editorInitialized(editor);
      await breakpointDecorationsDispatched;
      assert.strictEqual(conditionTooltipText(), 'x === 1');

      breakpointDecorationsDispatched = spyCall(editor, 'dispatch');
      breakpoint.setCondition('x === 2' as Breakpoints.BreakpointManager.UserCondition, /* isLogpoint */ false);
      await breakpointDecorationsDispatched;
      assert.strictEqual(conditionTooltipText(), 'x === 2');

      plugin.dispose();
    });
  });

  describe('dispose', () => {
    setupGlobalTestUniverseHooks();
    it('removes all event listeners it added', () => {
      const backend = new MockDebuggerBackend();
      backend.createTarget();
      sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
          .returns(backend.universe.debuggerWorkspaceBinding);
      sinon.stub(SourceMapScopes.ScopeChainResolver.ScopeChainResolver, 'instance')
          .returns(backend.universe.scopeChainResolver);
      sinon.stub(SDK.PageResourceLoader.PageResourceLoader, 'instance').returns(backend.universe.pageResourceLoader);
      sinon.stub(Workspace.IgnoreListManager.IgnoreListManager, 'instance').returns(backend.universe.ignoreListManager);
      sinon.stub(Sources.SourcesPanel.SourcesPanel, 'instance')
          .returns(sinon.createStubInstance(Sources.SourcesPanel.SourcesPanel));
      sinon.stub(Breakpoints.BreakpointManager.BreakpointManager, 'instance')
          .returns(sinon.createStubInstance(Breakpoints.BreakpointManager.BreakpointManager));
      const {uiSourceCode} = createContentProviderUISourceCode(
          {url: urlString`http://example.com/script.js`, mimeType: 'text/javascript', content: ''});
      const addSpy = sinon.spy(Common.ObjectWrapper.ObjectWrapper.prototype, 'addEventListener');
      const removeSpy = sinon.spy(Common.ObjectWrapper.ObjectWrapper.prototype, 'removeEventListener');

      const plugin = new Sources.DebuggerPlugin.DebuggerPlugin(uiSourceCode, {
        editorLocationToUILocation: (lineNumber: number, columnNumber?: number) =>
            ({lineNumber, columnNumber: columnNumber ?? 0}),
        uiLocationToEditorLocation: (lineNumber: number, columnNumber?: number) =>
            ({lineNumber, columnNumber: columnNumber ?? 0}),
      });
      plugin.dispose();

      const listenersOf = (spy: typeof addSpy|typeof removeSpy) =>
          spy.getCalls().filter(call => call.args[2] === plugin).map(call => [call.thisValue, ...call.args]);
      const added = listenersOf(addSpy);
      assert.isTrue(added.some(([target]) => target === backend.universe.pageResourceLoader));
      assert.sameDeepMembers(listenersOf(removeSpy), added);
    });
  });

  describe('BreakpointInlineMarker', () => {
    function createBreakpoint({condition = '', isLogpoint = false, enabled = true} = {}):
        Breakpoints.BreakpointManager.Breakpoint {
      return sinon.createStubInstance(Breakpoints.BreakpointManager.Breakpoint, {
        condition: condition as Breakpoints.BreakpointManager.UserCondition,
        isLogpoint,
        enabled,
      });
    }

    it('renders a span with classes reflecting the breakpoint state', () => {
      const parent = sinon.createStubInstance(Sources.DebuggerPlugin.DebuggerPlugin);
      const cases: Array<[Breakpoints.BreakpointManager.Breakpoint | null, string]> = [
        [createBreakpoint(), 'cm-inlineBreakpoint'],
        [createBreakpoint({condition: 'x > 1'}), 'cm-inlineBreakpoint cm-inlineBreakpoint-conditional'],
        [createBreakpoint({condition: 'x', isLogpoint: true}), 'cm-inlineBreakpoint cm-inlineBreakpoint-logpoint'],
        [createBreakpoint({enabled: false}), 'cm-inlineBreakpoint cm-inlineBreakpoint-disabled'],
        [null, 'cm-inlineBreakpoint cm-inlineBreakpoint-disabled'],
      ];
      for (const [breakpoint, expectedClassName] of cases) {
        const element = new Sources.DebuggerPlugin.BreakpointInlineMarker(breakpoint, parent).toDOM();
        assert.strictEqual(element.localName, 'span');
        assert.strictEqual(element.className, expectedClassName);
        assert.include(element.getAttribute('jslog'), 'BreakpointMarker');
      }
    });

    it('forwards click and contextmenu events to the plugin and stops their propagation', () => {
      const parent = sinon.createStubInstance(Sources.DebuggerPlugin.DebuggerPlugin);
      const breakpoint = createBreakpoint();
      const element = new Sources.DebuggerPlugin.BreakpointInlineMarker(breakpoint, parent).toDOM();
      const container = document.createElement('div');
      container.appendChild(element);
      const containerListener = sinon.spy();
      container.addEventListener('click', containerListener);
      container.addEventListener('contextmenu', containerListener);

      const click = new MouseEvent('click', {bubbles: true});
      element.dispatchEvent(click);
      sinon.assert.calledOnceWithExactly(parent.onInlineBreakpointMarkerClick, click, breakpoint);

      const contextmenu = new MouseEvent('contextmenu', {bubbles: true});
      element.dispatchEvent(contextmenu);
      sinon.assert.calledOnceWithExactly(parent.onInlineBreakpointMarkerContextMenu, contextmenu, breakpoint);

      sinon.assert.notCalled(containerListener);
    });
  });

  describe('BreakpointGutterMarker', () => {
    function createView(doc: string, extensions: CodeMirror.Extension = []): CodeMirror.EditorView {
      // Use a shadow root, as the text editor does. Otherwise CodeMirror adds
      // its styles to the head of the document that all tests share.
      const root = document.createElement('div').attachShadow({mode: 'open'});
      return new CodeMirror.EditorView({state: CodeMirror.EditorState.create({doc, extensions}), root});
    }

    it('renders the line number of its position', () => {
      const view = createView('a\nb\nc');
      const marker = new Sources.DebuggerPlugin.BreakpointGutterMarker('cm-breakpoint', view.state.doc.line(2).from);
      const element = marker.toDOM(view) as HTMLElement;
      assert.strictEqual(element.localName, 'div');
      assert.strictEqual(element.textContent, '2');
      assert.include(element.getAttribute('jslog'), 'BreakpointMarker');
      assert.isFalse(element.hasAttribute('aria-details'));
      assert.isNull(element.querySelector('devtools-tooltip'));
      view.destroy();
    });

    it('formats the line number using the LINE_NUMBER_FORMATTER facet', () => {
      const view = createView(
          'a\nb\nc', SourceFrame.SourceFrame.LINE_NUMBER_FORMATTER.of(lineNumber => `0x${lineNumber.toString(16)}`));
      const marker = new Sources.DebuggerPlugin.BreakpointGutterMarker('cm-breakpoint', view.state.doc.line(3).from);
      assert.strictEqual(marker.toDOM(view).textContent, '0x3');
      view.destroy();
    });

    it('renders a tooltip with the condition for conditional breakpoints', () => {
      const view = createView('a\nb\nc');
      const condition = 'x > 1' as Breakpoints.BreakpointManager.UserCondition;
      const marker = new Sources.DebuggerPlugin.BreakpointGutterMarker('cm-breakpoint cm-breakpoint-conditional',
                                                                       view.state.doc.line(2).from, condition);
      const container = marker.toDOM(view) as HTMLElement;
      assert.lengthOf(container.children, 2);
      const [lineNumber, tooltip] = container.children;
      assert.strictEqual(lineNumber.localName, 'div');
      assert.strictEqual(lineNumber.textContent, '2');
      assert.include(lineNumber.getAttribute('jslog'), 'BreakpointMarker');
      assert.strictEqual(tooltip.localName, 'devtools-tooltip');
      assert.isNotEmpty(tooltip.id);
      assert.strictEqual(lineNumber.getAttribute('aria-details'), tooltip.id);
      assert.strictEqual(tooltip.textContent, condition);
      view.destroy();
    });
  });

  describe('ValueDecoration', () => {
    it('renders comma separated name/value pairs', () => {
      const decoration = new Sources.DebuggerPlugin.ValueDecoration([
        ['a', new SDK.RemoteObject.LocalJSONObject(42)],
        ['b', new SDK.RemoteObject.LocalJSONObject(true)],
      ]);
      const element = decoration.toDOM();
      assert.strictEqual(element.localName, 'div');
      assert.strictEqual(element.className, 'cm-variableValues');
      assert.deepEqual([...element.children].map(child => child.textContent), ['a = 42', 'b = true']);
      assert.strictEqual(element.textContent, 'a = 42, b = true');
    });

    it('renders object previews for objects with few properties', () => {
      const preview: Protocol.Runtime.ObjectPreview = {
        type: Protocol.Runtime.ObjectPreviewType.Object,
        overflow: false,
        properties: [
          {name: 'x', type: Protocol.Runtime.PropertyPreviewType.Number, value: '1'},
          {name: 'y', type: Protocol.Runtime.PropertyPreviewType.Number, value: '2'},
        ],
      };
      const object = {preview} as unknown as SDK.RemoteObject.RemoteObject;
      const element = new Sources.DebuggerPlugin.ValueDecoration([['point', object]]).toDOM();
      assert.lengthOf(element.children, 1);
      assert.strictEqual(element.textContent, 'point = {x: 1, y: 2}');
    });
  });

  describe('missing debug info infobar', () => {
    setupLocaleHooks();
    setupGlobalTestUniverseHooks();
    it('lists missing debug files and offers to show loaded requests', async () => {
      const backend = new MockDebuggerBackend();
      backend.createTarget();
      sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(backend.universe.targetManager);
      sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
          .returns(backend.universe.debuggerWorkspaceBinding);
      sinon.stub(SourceMapScopes.ScopeChainResolver.ScopeChainResolver, 'instance')
          .returns(backend.universe.scopeChainResolver);
      sinon.stub(SDK.PageResourceLoader.PageResourceLoader, 'instance').returns(backend.universe.pageResourceLoader);
      sinon.stub(Workspace.IgnoreListManager.IgnoreListManager, 'instance').returns(backend.universe.ignoreListManager);
      sinon.stub(Sources.SourcesPanel.SourcesPanel, 'instance')
          .returns(sinon.createStubInstance(Sources.SourcesPanel.SourcesPanel));
      sinon.stub(Breakpoints.BreakpointManager.BreakpointManager, 'instance')
          .returns(sinon.createStubInstance(Breakpoints.BreakpointManager.BreakpointManager));
      const reveal = sinon.stub(Common.Revealer.RevealerRegistry.prototype, 'reveal').resolves();

      const {uiSourceCode} = createContentProviderUISourceCode(
          {url: urlString`http://example.com/app.wasm`, mimeType: 'application/wasm', content: ''});
      const initiator = {
        target: null,
        frameId: null,
        initiatorUrl: urlString`http://example.com/app.wasm`,
        extensionId: 'chrome-extension-id',
      };
      const loadedResource = {resourceUrl: urlString`http://example.com/app.dwp`, initiator};
      const missingResource = {resourceUrl: urlString`http://example.com/lib/other.dwp`, initiator};
      const loadedKey =
          SDK.PageResourceLoader.PageResourceLoader.makeExtensionKey(loadedResource.resourceUrl, initiator);
      sinon.stub(backend.universe.pageResourceLoader, 'getResourcesLoaded')
          .returns(new Map([[loadedKey, {} as SDK.PageResourceLoader.PageResource]]));
      const scriptFile = sinon.createStubInstance(Bindings.ResourceScriptMapping.ResourceScriptFile, {
        missingSymbolFiles: Promise.resolve([loadedResource, missingResource]),
        hasSourceMapURL: false,
      });
      Object.defineProperty(scriptFile, 'uiSourceCode', {value: uiSourceCode});
      sinon.stub(backend.universe.debuggerWorkspaceBinding, 'scriptFile').returns(scriptFile);
      const attachInfobar = sinon.stub(Sources.DebuggerPlugin.DebuggerPlugin.prototype, 'attachInfobar');

      const plugin = new Sources.DebuggerPlugin.DebuggerPlugin(uiSourceCode, {
        editorLocationToUILocation: (lineNumber: number, columnNumber?: number) =>
            ({lineNumber, columnNumber: columnNumber ?? 0}),
        uiLocationToEditorLocation: (lineNumber: number, columnNumber?: number) =>
            ({lineNumber, columnNumber: columnNumber ?? 0}),
      });
      const [infobar] = await expectCalled(attachInfobar);
      const shadowRoot = infobar.element.shadowRoot;
      assert.exists(shadowRoot);
      assert.strictEqual(shadowRoot.querySelector('.infobar-info-text')?.textContent,
                         'Failed to load any debug info for http://example.com/app.wasm');

      const rows = [...shadowRoot.querySelectorAll<HTMLElement>('.infobar-details-row .infobar-row-message')];
      assert.lengthOf(rows, 2);
      for (const row of rows) {
        assert.exists(row.closest('.infobar-selectable') ?? row.querySelector('.infobar-selectable'));
      }
      assert.include(rows[0].textContent, 'Failed to load debug file "app.dwp"');
      assert.include(rows[1].textContent, 'Failed to load debug file "other.dwp"');
      assert.isNull(rows[1].querySelector('devtools-button'));

      const showRequest = rows[0].querySelector('devtools-button');
      assert.exists(showRequest);
      assert.strictEqual(showRequest.textContent?.trim(), 'Show request');
      assert.strictEqual(showRequest.title, 'Opens the request in the Developer resources panel');
      showRequest.click();
      sinon.assert.calledOnce(reveal);
      const [revealed] = reveal.firstCall.args;
      assert.instanceOf(revealed, SDK.PageResourceLoader.ResourceKey);
      assert.strictEqual((revealed as SDK.PageResourceLoader.ResourceKey).key, loadedKey);

      plugin.dispose();
    });
  });

  describe('breakpoint edit dialog', () => {
    setupLocaleHooks();
    setupGlobalTestUniverseHooks();
    it('shows the dialog as a block widget below the line and removes it when editing finishes', async () => {
      const backend = new MockDebuggerBackend();
      backend.createTarget();
      sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
          .returns(backend.universe.debuggerWorkspaceBinding);
      sinon.stub(SourceMapScopes.ScopeChainResolver.ScopeChainResolver, 'instance')
          .returns(backend.universe.scopeChainResolver);
      sinon.stub(SDK.PageResourceLoader.PageResourceLoader, 'instance').returns(backend.universe.pageResourceLoader);
      sinon.stub(Workspace.IgnoreListManager.IgnoreListManager, 'instance').returns(backend.universe.ignoreListManager);
      sinon.stub(UI.ShortcutRegistry.ShortcutRegistry, 'instance')
          .returns(sinon.createStubInstance(UI.ShortcutRegistry.ShortcutRegistry, {
            getShortcutListener: () => {},
          }));
      sinon.stub(Sources.SourcesPanel.SourcesPanel, 'instance')
          .returns(sinon.createStubInstance(Sources.SourcesPanel.SourcesPanel));
      sinon.stub(Breakpoints.BreakpointManager.BreakpointManager, 'instance')
          .returns(sinon.createStubInstance(Breakpoints.BreakpointManager.BreakpointManager, {
            breakpointLocationsForUISourceCode: [],
          }));
      const breakpointsSidebarController =
          sinon.createStubInstance(Sources.BreakpointsView.BreakpointsSidebarController);
      sinon.stub(Sources.BreakpointsView.BreakpointsSidebarController, 'instance')
          .returns(breakpointsSidebarController);

      const source = 'let a = 1;\nlet b = 2;\nlet c = 3;\n';
      const {uiSourceCode} = createContentProviderUISourceCode(
          {url: urlString`http://example.com/script.js`, mimeType: 'text/javascript', content: source});
      const plugin = new Sources.DebuggerPlugin.DebuggerPlugin(uiSourceCode, {
        editorLocationToUILocation: (lineNumber: number, columnNumber?: number) =>
            ({lineNumber, columnNumber: columnNumber ?? 0}),
        uiLocationToEditorLocation: (lineNumber: number, columnNumber?: number) =>
            ({lineNumber, columnNumber: columnNumber ?? 0}),
      });
      const editor = new TextEditor.TextEditor.TextEditor(
          makeState(source, [CodeMirror.javascript.javascript(), plugin.editorExtension()]));
      const container = new UI.Widget.Widget();
      container.contentElement.appendChild(editor);
      renderElementIntoDOM(container);
      plugin.editorInitialized(editor);

      const breakpoint = sinon.createStubInstance(Breakpoints.BreakpointManager.Breakpoint, {
        condition: 'b > 1' as Breakpoints.BreakpointManager.UserCondition,
        isLogpoint: false,
        enabled: true,
      });
      plugin.editBreakpointLocation(
          {breakpoint, uiLocation: new Workspace.UISourceCode.UILocation(uiSourceCode, 1, 0)});

      const dialogElement = editor.editor.contentDOM.querySelector<HTMLElement>('.sources-edit-breakpoint-dialog');
      assert.exists(dialogElement);
      assert.isTrue(dialogElement.isConnected);
      const blockWidget = [...editor.editor.contentDOM.children].find(child => child.contains(dialogElement));
      assert.exists(blockWidget);
      assert.include(blockWidget.previousElementSibling?.textContent, 'let b = 2;');
      const dialog = UI.Widget.Widget.get(dialogElement);
      assert.instanceOf(dialog, Sources.BreakpointEditDialog.BreakpointEditDialog);
      assert.strictEqual(dialog.oldCondition, 'b > 1');
      assert.strictEqual(dialog.editorLineNumber, 1);
      await dialog.updateComplete;

      dialog.finishEditing(false, '');
      sinon.assert.calledOnceWithExactly(breakpointsSidebarController.breakpointEditFinished, breakpoint, false);
      assert.isNull(editor.editor.contentDOM.querySelector('.sources-edit-breakpoint-dialog'));
      assert.isFalse(dialogElement.isConnected);

      plugin.dispose();
    });
  });

  describe('infobar attachment', () => {
    setupLocaleHooks();
    setupGlobalTestUniverseHooks();
    it('attaches multiple infobars idempotently and removes them cleanly', () => {
      const backend = new MockDebuggerBackend();
      backend.createTarget();
      sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
          .returns(backend.universe.debuggerWorkspaceBinding);
      sinon.stub(SourceMapScopes.ScopeChainResolver.ScopeChainResolver, 'instance')
          .returns(backend.universe.scopeChainResolver);
      sinon.stub(SDK.PageResourceLoader.PageResourceLoader, 'instance').returns(backend.universe.pageResourceLoader);
      sinon.stub(Workspace.IgnoreListManager.IgnoreListManager, 'instance').returns(backend.universe.ignoreListManager);
      sinon.stub(UI.ShortcutRegistry.ShortcutRegistry, 'instance')
          .returns(sinon.createStubInstance(UI.ShortcutRegistry.ShortcutRegistry, {
            getShortcutListener: () => {},
          }));
      sinon.stub(Sources.SourcesPanel.SourcesPanel, 'instance')
          .returns(sinon.createStubInstance(Sources.SourcesPanel.SourcesPanel));
      sinon.stub(Breakpoints.BreakpointManager.BreakpointManager, 'instance')
          .returns(sinon.createStubInstance(Breakpoints.BreakpointManager.BreakpointManager, {
            breakpointLocationsForUISourceCode: [],
          }));

      const infobarPanelState = CodeMirror.StateField.define<SourceFrame.SourceFrame.SourceFrameInfobar[]>({
        create: () => [],
        update(current, tr) {
          for (const effect of tr.effects) {
            if (effect.is(SourceFrame.SourceFrame.addSourceFrameInfobar)) {
              current = current.concat(effect.value);
            } else if (effect.is(SourceFrame.SourceFrame.removeSourceFrameInfobar)) {
              current = current.filter(b => b.element !== effect.value.element);
            }
          }
          return current;
        },
        provide: field =>
            CodeMirror.showPanel.computeN([field], state => state.field(field).map(bar => () => ({dom: bar.element}))),
      });

      const source = 'let a = 1;\n';
      const {uiSourceCode} = createContentProviderUISourceCode(
          {url: urlString`http://example.com/script.js`, mimeType: 'text/javascript', content: source});
      const plugin = new Sources.DebuggerPlugin.DebuggerPlugin(uiSourceCode, {
        editorLocationToUILocation: (lineNumber: number, columnNumber?: number) =>
            ({lineNumber, columnNumber: columnNumber ?? 0}),
        uiLocationToEditorLocation: (lineNumber: number, columnNumber?: number) =>
            ({lineNumber, columnNumber: columnNumber ?? 0}),
      });
      const editor = new TextEditor.TextEditor.TextEditor(
          makeState(source, [CodeMirror.javascript.javascript(), plugin.editorExtension(), infobarPanelState]));
      const container = new UI.Widget.Widget();
      container.contentElement.appendChild(editor);
      renderElementIntoDOM(container);
      plugin.editorInitialized(editor);

      const bar1 = new UI.Infobar.Infobar(UI.Infobar.Type.INFO, 'First infobar');
      const bar2 = new UI.Infobar.Infobar(UI.Infobar.Type.WARNING, 'Second infobar');

      plugin.attachInfobar(bar1);
      plugin.attachInfobar(bar2);
      plugin.attachInfobar(bar1);

      assert.isTrue(bar1.isShowing());
      assert.isTrue(bar2.isShowing());
      assert.isTrue(bar1.element.isConnected);
      assert.isTrue(bar2.element.isConnected);
      assert.lengthOf(editor.editor.dom.querySelectorAll('.cm-panels > div'), 2);

      plugin.removeInfobar(bar1);
      assert.isFalse(bar1.isShowing());
      assert.isFalse(bar1.element.isConnected);
      assert.isTrue(bar2.isShowing());
      assert.isTrue(bar2.element.isConnected);
      assert.lengthOf(editor.editor.dom.querySelectorAll('.cm-panels > div'), 1);

      plugin.removeInfobar(bar2);
      assert.isFalse(bar2.isShowing());
      assert.isFalse(bar2.element.isConnected);
      assert.lengthOf(editor.editor.dom.querySelectorAll('.cm-panels > div'), 0);

      plugin.dispose();
    });
  });
});
