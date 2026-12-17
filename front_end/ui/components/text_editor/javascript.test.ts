// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';

import * as ProtocolClient from '../../../core/protocol_client/protocol_client.js';
import * as SDK from '../../../core/sdk/sdk.js';
import * as Protocol from '../../../generated/protocol.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {type CommandHandlerResponse, MockCDPConnection} from '../../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {expectConsoleLogs} from '../../../testing/TrackConsoleLogs.js';
import * as CodeMirror from '../../../third_party/codemirror.next/codemirror.next.js';
import * as UI from '../../legacy/legacy.js';

import * as TextEditor from './text_editor.js';

describe('argumentsList', () => {
  const {argumentsList} = TextEditor.JavaScript;

  it('handles functions with no parameters', () => {
    assert.isEmpty(argumentsList('function() {}'));
    assert.isEmpty(argumentsList('function foo() {}'));
    assert.isEmpty(argumentsList('function bar() { return 42; }'));
    assert.isEmpty(argumentsList('() => {}'));
    assert.isEmpty(argumentsList('() => 42'));
  });

  it('handles classes whose constructor has no parameters', () => {
    assert.isEmpty(argumentsList('class{constructor(){}}'));
    assert.isEmpty(argumentsList('class Klass { constructor() {} }'));
  });

  it('handles methods with no parameters', () => {
    assert.isEmpty(argumentsList('foo() {}'));
  });

  it('handles accessors with no parameters', () => {
    assert.isEmpty(argumentsList('get x() {}'));
  });

  it('handles functions with simple parameters', () => {
    assert.deepEqual(argumentsList('function(x){}'), ['x']);
    assert.deepEqual(argumentsList('function foo(x, y){}'), ['x', 'y']);
    assert.deepEqual(argumentsList('async function foo(abc){}'), ['abc']);
    assert.deepEqual(argumentsList('async function(abc, def){}'), ['abc', 'def']);
  });

  it('handles functions with non-simple parameters', () => {
    assert.deepEqual(argumentsList('function(...args){}'), ['...args']);
    assert.deepEqual(argumentsList('function(a, b, ...c){}'), ['a', 'b', '...c']);
    assert.deepEqual(argumentsList('function(x = 1){}'), ['x']);
    assert.deepEqual(argumentsList('function(x, y = 1){}'), ['x', 'y']);
    assert.deepEqual(argumentsList('function *bar(x = 1, y){}'), ['x', 'y']);
    assert.deepEqual(argumentsList('async function bar(x = {window}, y = [document]){}'), ['x', 'y']);
    assert.deepEqual(argumentsList('function([x, y], z){}'), ['arr', 'z']);
    assert.deepEqual(argumentsList('async function *foo([x, [y]], z){}'), ['arr', 'z']);
    assert.deepEqual(argumentsList('function *bar({x, y}, z){}'), ['obj', 'z']);
    assert.deepEqual(argumentsList('async function({x, y: {something}}, z){}'), ['obj', 'z']);
  });

  it('handles arrow functions with simple parameters', () => {
    assert.deepEqual(argumentsList('x => x'), ['x']);
    assert.deepEqual(argumentsList('(x, y) => x + y'), ['x', 'y']);
    assert.deepEqual(argumentsList('async (abc) => {}'), ['abc']);
    assert.deepEqual(argumentsList('async (abc, def) => {}'), ['abc', 'def']);
  });

  it('handles arrow functions with non-simple parameters', () => {
    assert.deepEqual(argumentsList('(...args) => args'), ['...args']);
    assert.deepEqual(argumentsList('(a, b, ...c)=>{}'), ['a', 'b', '...c']);
    assert.deepEqual(argumentsList('(x = 1)=>{}'), ['x']);
    assert.deepEqual(argumentsList('(x, y = 1)=>{}'), ['x', 'y']);
    assert.deepEqual(argumentsList('(x = 1, y)=>{}'), ['x', 'y']);
    assert.deepEqual(argumentsList('async(x = {window}, y = [document]) => {}'), ['x', 'y']);
    assert.deepEqual(argumentsList('([x, y], z) => z'), ['arr', 'z']);
    assert.deepEqual(argumentsList('async([x, [something]], z) => {}'), ['arr', 'z']);
    assert.deepEqual(argumentsList('({x, y}, z) => {}'), ['obj', 'z']);
    assert.deepEqual(argumentsList('async ({x, y: {something}}, z)=>z+x'), ['obj', 'z']);
  });

  it('handles classes with implicit constructors correctly', () => {
    assert.deepEqual(argumentsList('class A{}'), []);
    assert.deepEqual(argumentsList('class A extends B{}'), []);
    assert.deepEqual(argumentsList('class {}'), []);
    assert.deepEqual(argumentsList('class extends B{}'), []);
  });

  it('handles classes with explicit constructors correctly', () => {
    assert.deepEqual(argumentsList('class A{constructor(){}}'), []);
    assert.deepEqual(argumentsList('class A{constructor(x){}}'), ['x']);
    assert.deepEqual(argumentsList('class A{constructor(x, y = 1){}}'), ['x', 'y']);
    assert.deepEqual(argumentsList('class A extends B {constructor(){}}'), []);
    assert.deepEqual(argumentsList('class A extends B {constructor(x){}}'), ['x']);
    assert.deepEqual(argumentsList('class A extends B {constructor(x, y = 1){}}'), ['x', 'y']);
    assert.deepEqual(argumentsList('class{constructor(){}}'), []);
    assert.deepEqual(argumentsList('class{constructor(x){}}'), ['x']);
    assert.deepEqual(argumentsList('class{constructor(x, y = 1){}}'), ['x', 'y']);
    assert.deepEqual(argumentsList('class extends B {constructor(){}}'), []);
    assert.deepEqual(argumentsList('class extends B {constructor(x){}}'), ['x']);
    assert.deepEqual(argumentsList('class extends B {constructor(x, y = 1){}}'), ['x', 'y']);
  });

  it('handles methods correctly', () => {
    assert.deepEqual(argumentsList('foo(){}'), []);
    assert.deepEqual(argumentsList('foo(x){}'), ['x']);
    assert.deepEqual(argumentsList('*foo(){}'), []);
    assert.deepEqual(argumentsList('*foo(x){}'), ['x']);
    assert.deepEqual(argumentsList('async foo(){}'), []);
    assert.deepEqual(argumentsList('async foo(x = 1, y){}'), ['x', 'y']);
    assert.deepEqual(argumentsList('async *foo(){}'), []);
    assert.deepEqual(argumentsList('async *foo(abc, [def]){}'), ['abc', 'arr']);
  });

  it('handles methods with computed names correctly', () => {
    assert.deepEqual(argumentsList('[0](x){}'), ['x']);
    assert.deepEqual(argumentsList('async ["some name"](x){}'), ['x']);
    assert.deepEqual(argumentsList('[x => x](z,y){}'), ['z', 'y']);
    assert.deepEqual(argumentsList('async [x => x](z,y){}'), ['z', 'y']);
  });

  it('handles private methods correctly', () => {
    assert.deepEqual(argumentsList('#foo(){}'), []);
    assert.deepEqual(argumentsList('#foo(x){}'), ['x']);
    assert.deepEqual(argumentsList('*#foo(){}'), []);
    assert.deepEqual(argumentsList('*#foo(x){}'), ['x']);
    assert.deepEqual(argumentsList('async #foo(){}'), []);
    assert.deepEqual(argumentsList('async #foo(x = 1, y){}'), ['x', 'y']);
    assert.deepEqual(argumentsList('async *#foo(){}'), []);
    assert.deepEqual(argumentsList('async *#foo(abc, [def]){}'), ['abc', 'arr']);
  });
});

interface MockPropertySpec {
  name: string;
  isOwn?: boolean;
  enumerable?: boolean;
  valueType?: Protocol.Runtime.RemoteObjectType;
}

type CompactPropertySpec = MockPropertySpec|[string, Protocol.Runtime.RemoteObjectType];

interface MockCompletionFixture {
  evaluateRequests: Protocol.Runtime.EvaluateRequest[];
  mapKeyRequests: string[];
  globalNamesRequested: boolean;
}

function propDescriptor(spec: CompactPropertySpec): Protocol.Runtime.PropertyDescriptor {
  const [name, valueType, isOwn, enumerable] = 'name' in spec ?
      [spec.name, spec.valueType, spec.isOwn ?? true, spec.enumerable ?? true] :
      [spec[0], spec[1], true, true];
  return {
    name,
    configurable: true,
    enumerable,
    isOwn,
    value: {type: valueType ?? Protocol.Runtime.RemoteObjectType.Undefined},
  };
}

function createMockCompletionFixture(target: SDK.Target.Target, connection: MockCDPConnection): MockCompletionFixture {
  const evaluateRequests: Protocol.Runtime.EvaluateRequest[] = [];
  const mapKeyRequests: string[] = [];
  let globalNamesRequested = false;

  const ObjType = Protocol.Runtime.RemoteObjectType.Object;
  const FnType = Protocol.Runtime.RemoteObjectType.Function;
  const NumType = Protocol.Runtime.RemoteObjectType.Number;
  const BoolType = Protocol.Runtime.RemoteObjectType.Boolean;
  const StrType = Protocol.Runtime.RemoteObjectType.String;
  const ArrSubType = Protocol.Runtime.RemoteObjectSubtype.Array;
  const ErrSubType = Protocol.Runtime.RemoteObjectSubtype.Error;

  const objects = new Map<string, {
    remoteObject: Protocol.Runtime.RemoteObject,
    properties: CompactPropertySpec[],
  }>();
  const addObject =
      (objectId: string, properties: CompactPropertySpec[], type: Protocol.Runtime.RemoteObjectType = ObjType,
       subtype?: Protocol.Runtime.RemoteObjectSubtype, description?: string): Protocol.Runtime.RemoteObject => {
        const remoteObject: Protocol.Runtime.RemoteObject = {
          type,
          ...(subtype ? {subtype} : {}),
          ...(description ? {description} : {}),
          objectId: objectId as Protocol.Runtime.RemoteObjectId,
        };
        objects.set(objectId, {remoteObject, properties});
        return remoteObject;
      };

  const globalThisObj = addObject('obj:globalThis', [
    ['window', ObjType],
    ['document', ObjType],
    ['Image', FnType],
    ['Infinity', NumType],
    ['NodeList', FnType],
    ['AudioNode', FnType],
    ['GainNode', FnType],
    ['Float32Array', FnType],
    ['Int32Array', FnType],
    ['getComputedStyle', FnType],
    ['shouldNotFindThisFunction', FnType],
    ['shouldFindThisFunction', FnType],
    ['should not find this', BoolType],
    ['_foo', BoolType],
    ['myMap', ObjType],
    ['complicatedObject', ObjType],
    ['cantTouchThis', BoolType],
    ['dontRunThis', FnType],
    ['stall', FnType],
    ['templateString', FnType],
    ['Date', FnType],
  ]);
  const documentObj = addObject('obj:document', [['body', ObjType]]);
  const bodyObj = addObject('obj:body', [
    ['innerText', StrType],
    ['innerHTML', StrType],
    ['textContent', StrType],
    ['childNodes', ObjType],
    ['children', ObjType],
  ]);
  const textNodeObj = addObject('obj:textNode', [['textContent', StrType]]);
  const childrenObj = addObject('obj:children', [['length', NumType]]);
  const complicatedObj = addObject('obj:complicatedObject', [
    ['foo-bar', BoolType],
    ['"double-qouted"', BoolType],
    ['\'single-qouted\'', BoolType],
    ['notDangerous();', BoolType],
  ]);
  const templateStringObj = addObject('obj:templateStringResult', [['shouldNotFindThis', NumType]]);
  const stringProtoObj = addObject('obj:stringProto', [['charAt', FnType], ['toString', FnType], ['anchor', FnType]]);
  const numberProtoObj = addObject('obj:numberProto', [['toExponential', FnType]]);
  const arrayObj = addObject('obj:array', [['join', FnType]]);
  const dateCtorObj = addObject('obj:dateConstructor', [['UTC', FnType]], FnType);
  const dateInstObj = addObject('obj:dateInstance', [['toUTCString', FnType]]);
  const dontRunThisFnObj = addObject('obj:dontRunThisFn', [['name', StrType], ['call', FnType]], FnType);
  const abcObj = addObject('obj:abcObject', [['abc', NumType]]);
  const objWithMethodObj = addObject('obj:objWithMethod', [
    {name: 'method', isOwn: false, enumerable: false, valueType: FnType},
    {name: 'methodWithSuffix', isOwn: true, enumerable: true, valueType: BoolType},
  ]);
  const errorObj = addObject('obj:error', [['name', StrType], ['message', StrType]], ObjType, ErrSubType);
  const mapKeysObj = addObject('obj:mapKeys', [], ObjType, ArrSubType, 'Array(4)');

  const remoteObjectResults: Array<readonly[string, Protocol.Runtime.RemoteObject]> = [
    ['globalThis', globalThisObj],
    ['window', globalThisObj],
    ['document', documentObj],
    ['window.document', documentObj],
    ['window["document"]', documentObj],
    ['document.body', bodyObj],
    ['document["body"]', bodyObj],
    ['window["document"]["body"]', bodyObj],
    ['window["document"].body.childNodes[0]', textNodeObj],
    ['document.body[{abc: "children"}.abc]', childrenObj],
    ['complicatedObject', complicatedObj],
    ['String.prototype', stringProtoObj],
    ['Number.prototype', numberProtoObj],
    ['"stringwithscary!@#$%^&*()\\"\'`~+-="', {type: StrType, value: 'x'}],
    ['("hello" + "goodbye")', {type: StrType, value: 'hellogoodbye'}],
    ['({7: "string"})[3 + 4]', {type: StrType, value: 'string'}],
    ['"string"', {type: StrType, value: 'string'}],
    ['["length"]["length"]', {type: NumType, value: 1}],
    ['[1,2,3]', arrayObj],
    ['Date', dateCtorObj],
    ['new Date()', dateInstObj],
    ['dontRunThis', dontRunThisFnObj],
    ['({abc: 123})', abcObj],
    // Unparenthesized `{abc: 123}` evaluates as a labeled block in V8, yielding the number 123.
    ['{abc: 123}', {type: NumType, value: 123}],
    // Returned only if templateString`asdf` were mistakenly evaluated.
    ['templateString`asdf`', templateStringObj],
    ['objWithMethod', objWithMethodObj],
  ];

  const expressionMap = new Map<string, () => CommandHandlerResponse<'Runtime.evaluate'>>(
      remoteObjectResults.map(([expr, remoteObject]) => [expr, () => ({result: {result: remoteObject}})]),
  );
  expressionMap.set(
      '{7: "hi"}[3+4]',
      () => ({
        result: {
          result: errorObj,
          exceptionDetails: {exceptionId: 1, text: 'Uncaught SyntaxError', lineNumber: 0, columnNumber: 0},
        },
      }),
  );
  expressionMap.set(
      '[...Map.prototype.keys.call(myMap)]',
      () => {
        mapKeyRequests.push('[...Map.prototype.keys.call(myMap)]');
        return {result: {result: mapKeysObj}};
      },
  );
  expressionMap.set(
      'stall()',
      () => ({
        error: {
          code: ProtocolClient.CDPConnection.CDPErrorStatus.INTERNAL_ERROR,
          message: 'Internal error',
        },
      }),
  );
  for (const sideEffectExpr of ['(++cantTouchThis)',
                                '(cantTouchThis -= 2)',
                                'new dontRunThis()',
                                '(new dontRunThis)',
                                '(dontRunThis`asdf`)',
                                'dontRunThis()',
                                '(await "no completions")',
  ]) {
    expressionMap.set(sideEffectExpr, () => ({
                                        result: {
                                          result: errorObj,
                                          exceptionDetails: {
                                            exceptionId: 1,
                                            text: 'Uncaught',
                                            lineNumber: 0,
                                            columnNumber: 0,
                                            exception: {
                                              type: ObjType,
                                              subtype: ErrSubType,
                                              className: 'EvalError',
                                              description: 'EvalError: Possible side-effect in debug-evaluate',
                                            },
                                          },
                                        },
                                      }));
  }

  connection.setHandler('Runtime.evaluate', params => {
    assert.strictEqual(params.objectGroup, 'completion');
    assert.isTrue(params.includeCommandLineAPI);
    assert.isTrue(params.silent);
    assert.isFalse(params.returnByValue);
    assert.isFalse(params.generatePreview);
    assert.isTrue(params.throwOnSideEffect);
    assert.strictEqual(params.timeout, 500);
    assert.isTrue(params.replMode);
    evaluateRequests.push(params);
    const handler = expressionMap.get(params.expression);
    assert.exists(handler, `Unexpected Runtime.evaluate expression: ${params.expression}`);
    return handler();
  });

  connection.setSuccessHandler('Runtime.getProperties', params => {
    const entry = objects.get(params.objectId);
    assert.exists(entry, `Unexpected Runtime.getProperties objectId: ${params.objectId}`);
    return {result: entry.properties.map(propDescriptor)};
  });

  connection.setSuccessHandler('Runtime.callFunctionOn', params => {
    assert.strictEqual(params.objectId, 'obj:mapKeys');
    const keys = ['first', 'second', 'third', 'shouldNotFindThis'];
    const index = params.arguments?.[0]?.value as number;
    return {result: {type: StrType, value: keys[index]}};
  });

  connection.setSuccessHandler('Runtime.globalLexicalScopeNames', () => {
    globalNamesRequested = true;
    return {names: ['thePrefix', 'thePrefixAndTheSuffix', 'objWithMethod']};
  });

  connection.setSuccessHandler('Runtime.releaseObjectGroup', () => ({}));

  const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
  assert.exists(runtimeModel);

  connection.dispatchEvent(
      'Runtime.executionContextCreated',
      {
        context: {
          id: 1 as Protocol.Runtime.ExecutionContextId,
          origin: 'https://example.com',
          name: 'top',
          uniqueId: 'ctx-1',
          auxData: {isDefault: true, type: 'default'},
        },
      },
      target.sessionId,
  );
  const executionContext = runtimeModel.defaultExecutionContext();
  assert.exists(executionContext);
  UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext, executionContext);

  return {
    evaluateRequests,
    mapKeyRequests,
    get globalNamesRequested() {
      return globalNamesRequested;
    },
  };
}

async function completeResult(textWithCursor: string, force = false): Promise<CodeMirror.CompletionResult|null> {
  const cursorIndex = textWithCursor.indexOf('|');
  const doc = textWithCursor.replace('|', '');
  const state = CodeMirror.EditorState.create({
    doc,
    extensions: CodeMirror.javascript.javascriptLanguage,
  });
  const cursorPos = cursorIndex < 0 ? state.doc.length : state.toText(textWithCursor.slice(0, cursorIndex)).length;
  return await TextEditor.JavaScript.javascriptCompletionSource(
      new CodeMirror.CompletionContext(state, cursorPos, force));
}

async function complete(textWithCursor: string, force = false): Promise<CodeMirror.CompletionResult> {
  const result = await completeResult(textWithCursor, force);
  assert.exists(result, `Expected non-null CompletionResult for "${textWithCursor}"`);
  return result;
}

function assertUnquotedOption(
    options: readonly CodeMirror.Completion[],
    expectedLabel: string,
    input: string,
    ): void {
  const match = options.find(option => option.label === expectedLabel || option.apply === expectedLabel);
  assert.exists(match, `Expected completion "${expectedLabel}" for "${input}"`);
  assert.isUndefined(match.apply, `Unexpected apply override for "${input}"`);
  assert.strictEqual(match.label, expectedLabel, `Unexpected label for "${input}"`);
}

function assertQuotedOption(
    options: readonly CodeMirror.Completion[],
    expectedApply: string,
    expectedLabel: string,
    input: string,
    ): void {
  const match = options.find(option => option.label === expectedLabel || option.apply === expectedApply);
  assert.exists(match, `Expected completion "${expectedApply}" for "${input}"`);
  assert.strictEqual(match.apply, expectedApply, `Unexpected apply for "${input}"`);
  assert.strictEqual(match.label, expectedLabel, `Unexpected display label for "${input}"`);
}

function assertAbsentOption(
    options: readonly CodeMirror.Completion[],
    unexpected: string,
    input: string,
    ): void {
  const match = options.find(option => option.label === unexpected || option.apply === unexpected);
  assert.isUndefined(match, `Did not expect completion "${unexpected}" for "${input}"`);
}

async function expectCompletions(
    input: string,
    expectedFrom: number,
    expectedLabels: string[],
    options?: {force?: boolean, excluded?: string[]},
    ): Promise<CodeMirror.CompletionResult> {
  const result = await complete(input, options?.force ?? false);
  assert.strictEqual(result.from, expectedFrom, `Unexpected from offset for "${input}"`);
  for (const expectedLabel of expectedLabels) {
    assertUnquotedOption(result.options, expectedLabel, input);
  }
  for (const excluded of options?.excluded ?? []) {
    assertAbsentOption(result.options, excluded, input);
  }
  return result;
}

async function expectBracketCompletion(
    input: string,
    expectedFrom: number,
    expectedApply: string,
    expectedLabel: string,
    ): Promise<CodeMirror.CompletionResult> {
  const result = await complete(input);
  assert.strictEqual(result.from, expectedFrom, `Unexpected from offset for "${input}"`);
  assertQuotedOption(result.options, expectedApply, expectedLabel, input);
  return result;
}

async function expectEmptyCompletion(input: string, expectedFrom: number): Promise<void> {
  const result = await complete(input);
  assert.strictEqual(result.from, expectedFrom, `Unexpected from offset for "${input}"`);
  assert.isEmpty(result.options, `Expected empty completions for "${input}"`);
}

describe('javascriptCompletionSource', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  const env = setupGlobalTestUniverseHooks();
  let fixture: MockCompletionFixture;

  beforeEach(() => {
    const connection = new MockCDPConnection();
    const target = env.universe.createTarget({connection});
    fixture = createMockCompletionFixture(target, connection);
  });

  describe('suppressed contexts', () => {
    it('returns null inside non-member string literals', async () => {
      assert.isNull(await completeResult('"string g', false));
      assert.isNull(await completeResult('["should', false));
    });

    it('returns null inside template strings and incomplete interpolations', async () => {
      assert.isNull(await completeResult('`template string docu', false));
      assert.isNull(await completeResult('`template string docu', true));
      assert.isNull(await completeResult('`${do', false));
      assert.isNull(await completeResult('`${do', true));
    });

    it('returns null inside line comments', async () => {
      assert.isNull(await completeResult('// do', false));
      assert.isNull(await completeResult('// do', true));
    });

    it('returns null for numeric literals', async () => {
      assert.isNull(await completeResult('32', false));
    });

    it('returns null after a dot on a numeric member access', async () => {
      assert.isNull(await completeResult('window.32', false));
    });

    it('returns null inside variable and parameter declaration bindings', async () => {
      assert.isNull(await completeResult('function hey(should', false));
      assert.isNull(await completeResult('var should', false));
    });

    it('returns null for quoted string arguments in method calls', async () => {
      assert.isNull(await completeResult('myMap.get(\'', false));
      assert.isNull(await completeResult('myMap.set(\'firs', false));
      assert.isNull(await completeResult('myMap.delete(\'', false));
    });

    it('returns null for malformed double-quoted escaped string member expressions', async () => {
      assert.isNull(await completeResult('complicatedObject["\\"double-qouted\\"', false));
    });

    it('skips evaluating tagged template receivers', async () => {
      await expectCompletions(
          'templateString`asdf`should',
          20,
          ['shouldFindThisFunction'],
          {excluded: ['shouldNotFindThis']},
      );
      assert.isEmpty(fixture.evaluateRequests.filter(req => req.expression.includes('templateString')));
    });

    it('ignores block statement labels before property access', async () => {
      await expectCompletions('{dontFindLabels: 123}.dont', 22, ['dontRunThis'], {excluded: ['dontFindLabels']});
      await expectCompletions(
          'const x = 5; {dontFindLabels: 123}.dont',
          35,
          ['dontRunThis'],
          {excluded: ['dontFindLabels']},
      );
      assert.isEmpty(fixture.evaluateRequests.filter(req => req.expression.includes('dontFindLabels')));
    });

    it('evaluates unparenthesized brace blocks after statements as numbers instead of objects', async () => {
      await expectCompletions('const x = {abc: 123}.a', 21, ['toExponential'], {excluded: ['abc']});
      await expectCompletions('x = {abc: 123}.', 15, ['toExponential'], {excluded: ['abc']});
      assert.includeMembers(fixture.evaluateRequests.map(req => req.expression), ['{abc: 123}']);
    });
  });

  describe('side-effecting and failing receivers', () => {
    it('completes constructor properties for uncalled new references without invoking constructor', async () => {
      await expectCompletions('new dontRunThis.', 16, ['call']);
      assert.includeMembers(fixture.evaluateRequests.map(req => req.expression), ['dontRunThis']);
    });

    it('returns empty completions on syntax error in brace indexing receiver', async () => {
      await expectEmptyCompletion('const x = {7: "hi"}[3+4].', 25);
      assert.includeMembers(fixture.evaluateRequests.map(req => req.expression), ['{7: "hi"}[3+4]']);
    });

    it('returns empty completions on side-effecting top-level await receiver', async () => {
      await expectEmptyCompletion('(await "no completions").', 25);
      assert.includeMembers(fixture.evaluateRequests.map(req => req.expression), ['(await "no completions")']);
    });

    it('returns empty completions on side-effecting increment and assignment receivers', async () => {
      await expectEmptyCompletion('(++cantTouchThis).', 18);
      await expectEmptyCompletion('(cantTouchThis -= 2).', 21);
      assert.includeMembers(
          fixture.evaluateRequests.map(req => req.expression),
          ['(++cantTouchThis)', '(cantTouchThis -= 2)'],
      );
    });

    it('returns empty completions on side-effecting constructor call receivers', async () => {
      await expectEmptyCompletion('new dontRunThis().', 18);
      await expectEmptyCompletion('(new dontRunThis).', 18);
      assert.includeMembers(
          fixture.evaluateRequests.map(req => req.expression),
          ['new dontRunThis()', '(new dontRunThis)'],
      );
    });

    it('returns empty completions on side-effecting function call receivers', async () => {
      await expectEmptyCompletion('dontRunThis().', 14);
      assert.includeMembers(fixture.evaluateRequests.map(req => req.expression), ['dontRunThis()']);
    });

    it('returns empty completions on side-effecting tagged template receivers', async () => {
      await expectEmptyCompletion('(dontRunThis`asdf`).', 20);
      assert.includeMembers(fixture.evaluateRequests.map(req => req.expression), ['(dontRunThis`asdf`)']);
    });

    describe('on CDP timeout error', () => {
      expectConsoleLogs({
        error: [
          'Request Runtime.evaluate failed. {"code":-32603,"message":"Internal error"}',
          'Internal error',
        ],
      });

      it('returns empty completions without throwing when Runtime.evaluate fails with Internal error', async () => {
        await expectEmptyCompletion('stall().', 8);
        assert.strictEqual(fixture.evaluateRequests.at(-1)?.expression, 'stall()');
      });
    });
  });

  describe('globals and property chains', () => {
    it('completes global identifiers alongside lexical scope names', async () => {
      await expectCompletions('win', 0, ['window']);
      await expectCompletions('thePrefix', 0, ['thePrefix', 'thePrefixAndTheSuffix']);
      assert.isTrue(fixture.globalNamesRequested);
    });

    it('excludes non-identifier global property keys from unquoted completions', async () => {
      await expectCompletions('shou', 0, ['shouldFindThisFunction'], {excluded: ['should not find this']});
    });

    it('completes Console Command Line API built-in functions', async () => {
      await expectCompletions('queryOb', 0, ['queryObjects']);
    });

    it('completes JavaScript keywords as expression suggestions', async () => {
      await expectCompletions('fun', 0, ['function']);
    });

    it('completes globals on empty input without requiring explicit trigger', async () => {
      await expectCompletions('', 0, ['window'], {force: false});
      await expectCompletions('', 0, ['window'], {force: true});
    });

    it('completes dotted property chains', async () => {
      await expectCompletions('window.do', 7, ['document']);
      await expectCompletions('window["document"].bo', 19, ['body']);
      await expectCompletions('window["document"]["body"].textC', 27, ['textContent']);
      await expectCompletions('document.body.inner', 14, ['innerText', 'innerHTML']);
    });

    it('completes double-quoted bracket property names with closing bracket apply override', async () => {
      await expectBracketCompletion('window["doc', 7, '"document"]', '"document"');
    });

    it('completes computed property index sub-expressions', async () => {
      await expectCompletions('document["body"][window.do', 24, ['document']);
      await expectCompletions('document["body"][window["document"].body.childNodes[0].text', 55, ['textContent']);
    });

    it('returns candidate property names regardless of typed letter case', async () => {
      await expectCompletions('window.document.BODY', 16, ['body']);
      await expectCompletions('window.dOcUmE', 7, ['document']);
      await expectCompletions('window.node', 7, ['NodeList', 'AudioNode', 'GainNode']);
    });
  });

  describe('cursor offsets inside identifiers', () => {
    it('completes member prefix up to cursor inside existing member identifier', async () => {
      await expectCompletions('window.|foo', 7, ['_foo']);
      await expectCompletions('window._|foo', 7, ['_foo'], {force: false});
      await expectCompletions('window._|foo', 7, ['_foo'], {force: true});
    });

    it('completes global prefix up to cursor inside existing identifier', async () => {
      await expectCompletions('I|mag', 0, ['Image', 'Infinity']);
      await expectCompletions('I|mage', 0, ['Image', 'Infinity'], {force: false});
      await expectCompletions('I|mage', 0, ['Image', 'Infinity'], {force: true});
      await expectCompletions('shouldNot|FindThisFunction()', 0, ['shouldNotFindThisFunction']);
    });

    it('completes global prefix inside parenthesized expression before closing paren', async () => {
      await expectCompletions('var x = (do|);', 9, ['document']);
    });
  });

  describe('whitespace separators', () => {
    it('completes properties after spaces, tabs, LF, and CRLF newlines following a dot', async () => {
      await expectCompletions('document.   bo', 12, ['body']);
      await expectCompletions('document.\tbo', 10, ['body']);
      await expectCompletions('document.\nbo', 10, ['body']);
      // CodeMirror normalizes CRLF to LF on document creation, so state.doc.length is 12 and `from` is 10.
      await expectCompletions('document.\r\nbo', 10, ['body']);
    });

    it('completes single-quoted bracket properties with whitespace around the bracket', async () => {
      await expectBracketCompletion('document   [    \'bo', 16, '\'body\']', '\'body\'');
    });

    it('completes identifiers inside nested open brackets with whitespace', async () => {
      await expectCompletions('document[[win', 10, ['window']);
      await expectCompletions('document[   [win', 13, ['window']);
      await expectCompletions('document[   [  win', 15, ['window']);
    });
  });

  describe('validFor span patterns', () => {
    it('uses identifier pattern for dotted property completions', async () => {
      const result = await complete('window.|foo');
      assert.instanceOf(result.validFor, RegExp);
      assert.isTrue(result.validFor.test('_foo'));
      assert.isFalse(result.validFor.test('"foo"'));
    });

    it('uses single-quote pattern for single-quoted bracket completions', async () => {
      const result = await complete('document   [    \'bo');
      assert.instanceOf(result.validFor, RegExp);
      assert.isTrue(result.validFor.test('\'body\''));
      assert.isFalse(result.validFor.test('"body"'));
    });

    it('uses double-quote pattern for double-quoted bracket completions', async () => {
      const result = await complete('window["doc');
      assert.instanceOf(result.validFor, RegExp);
      assert.isTrue(result.validFor.test('"document"'));
      assert.isFalse(result.validFor.test('\'document\''));
    });
  });

  describe('Map key completions', () => {
    it('completes string keys inside Map.get() calls', async () => {
      await expectCompletions('myMap.get(', 10, ['"first")', '"second")', '"third")']);
      assert.deepEqual(fixture.mapKeyRequests, ['[...Map.prototype.keys.call(myMap)]']);
    });

    it('falls back to identifier completions for Map.set()', async () => {
      await expectCompletions(
          'myMap.set(should',
          10,
          ['shouldFindThisFunction'],
          {excluded: ['shouldNotFindThis', '"shouldNotFindThis")']},
      );
      assert.isEmpty(fixture.mapKeyRequests);
    });
  });

  describe('bracket quote escaping', () => {
    it('completes double-quoted hyphenated property across prefix lengths', async () => {
      await expectBracketCompletion('complicatedObject["foo', 18, '"foo-bar"]', '"foo-bar"');
      await expectBracketCompletion('complicatedObject["foo-', 18, '"foo-bar"]', '"foo-bar"');
      await expectBracketCompletion('complicatedObject["foo-bar', 18, '"foo-bar"]', '"foo-bar"');
    });

    it('keeps unescaped single quotes inside double-quoted bracket completions', async () => {
      await expectBracketCompletion('complicatedObject["\'sing', 18, '"\'single-qouted\'"]', '"\'single-qouted\'"');
      await expectBracketCompletion('complicatedObject["\'single-qou', 18, '"\'single-qouted\'"]',
                                    '"\'single-qouted\'"');
    });

    it('escapes nested single quotes inside single-quoted bracket completions', async () => {
      await expectBracketCompletion('complicatedObject[\'\\\'sing', 18, '\'\\\'single-qouted\\\'\']',
                                    '\'\\\'single-qouted\\\'\'');
    });

    it('completes property names containing call punctuation without evaluating them', async () => {
      await expectBracketCompletion('complicatedObject["notDangerous();', 18, '"notDangerous();"]',
                                    '"notDangerous();"');
      assert.isEmpty(fixture.evaluateRequests.filter(req => req.expression.includes('notDangerous')));
    });
  });

  describe('receiver expression evaluation', () => {
    it('completes String.prototype methods for punctuation-heavy string literals', async () => {
      await expectCompletions('"stringwithscary!@#$%^&*()\\"\'`~+-=".char', 36, ['charAt']);
    });

    it('completes String.prototype methods for parenthesized and computed string expressions', async () => {
      await expectCompletions('("hello" + "goodbye").char', 22, ['charAt']);
      await expectCompletions('({7: "string"})[3 + 4].char', 23, ['charAt']);
    });

    it('completes String.prototype methods on receivers after semicolon, binary, and var contexts', async () => {
      await expectCompletions('cantTouchThis++; "string".char', 26, ['charAt']);
      await expectCompletions('cantTouchThis++ + "string".char', 27, ['charAt']);
      await expectCompletions('var x = "string".char', 17, ['charAt']);
    });

    it('completes properties on parenthesized object literals', async () => {
      await expectCompletions('({abc: 123}).a', 13, ['abc']);
      assert.includeMembers(fixture.evaluateRequests.map(req => req.expression), ['({abc: 123})']);
    });

    it('completes Array methods on array literals', async () => {
      await expectCompletions('[1,2,3].j', 8, ['join']);
    });

    it('completes properties on nested computed member receivers', async () => {
      await expectCompletions('document.body[{abc: "children"}.abc].', 37, ['length']);
    });

    it('completes Number.prototype methods for chained numeric expressions', async () => {
      await expectCompletions('["length"]["length"].', 21, ['toExponential']);
    });

    it('completes static Date properties for uncalled new Date constructor access', async () => {
      await expectCompletions('new Date.', 9, ['UTC'], {excluded: ['toUTCString']});
      assert.includeMembers(fixture.evaluateRequests.map(req => req.expression), ['Date']);
    });

    it('completes Date instance methods after constructor invocation', async () => {
      await expectCompletions('new Date().', 11, ['toUTCString'], {excluded: ['UTC']});
      assert.includeMembers(fixture.evaluateRequests.map(req => req.expression), ['new Date()']);
    });
  });

  describe('completion boost ranking', () => {
    it('ranks own enumerable properties ahead of inherited non-enumerable properties', async () => {
      const result = await expectCompletions('objWithMethod.method', 14, ['method', 'methodWithSuffix']);
      const defaultSuggestion = result.options.reduce((a, b) => (a.boost ?? 0) >= (b.boost ?? 0) ? a : b);
      assert.strictEqual(defaultSuggestion.label, 'methodWithSuffix');
      assert.isUndefined(defaultSuggestion.apply);
    });
  });
});
