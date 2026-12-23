// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Formatter from '../../models/formatter/formatter.js';
import * as TextUtils from '../text_utils/text_utils.js';

import * as SDK from './sdk.js';

describe('ScopeTreeCache', () => {
  describe('scopeTreeForScript', () => {
    const {scopeTreeForScript} = SDK.ScopeTreeCache;
    let javaScriptScopeTreeStub: sinon.SinonStub;
    let script: SDK.Script.Script;

    beforeEach(() => {
      javaScriptScopeTreeStub = sinon.stub(Formatter.FormatterWorkerPool.formatterWorkerPool(), 'javaScriptScopeTree');
      script = sinon.createStubInstance(
          SDK.Script.Script,
          {requestContentData: Promise.resolve(new TextUtils.ContentData.ContentData('', false, 'text/javascript'))});
    });

    it('requests the scope tree once for a script', async () => {
      const scopeTree =
          {start: 0, end: 20, kind: Formatter.FormatterWorkerPool.ScopeKind.GLOBAL, variables: [], children: []};
      javaScriptScopeTreeStub.returns(Promise.resolve(scopeTree));

      const actualScopeTree1 = await scopeTreeForScript(script);
      const actualScopeTree2 = await scopeTreeForScript(script);

      sinon.assert.calledOnce(javaScriptScopeTreeStub);
      assert.strictEqual(actualScopeTree1?.scopeTree, scopeTree);
      assert.strictEqual(actualScopeTree2?.scopeTree, scopeTree);
    });

    it('requests the scope tree once for a script that fails to parse', async () => {
      javaScriptScopeTreeStub.returns(Promise.reject('some error'));

      const actualScopeTree1 = await scopeTreeForScript(script);
      const actualScopeTree2 = await scopeTreeForScript(script);

      sinon.assert.calledOnce(javaScriptScopeTreeStub);
      assert.isNull(actualScopeTree1);
      assert.isNull(actualScopeTree2);
    });

    it('requests the scope tree once for a script, even if the first request is not done yet', async () => {
      const scopeTree =
          {start: 0, end: 20, kind: Formatter.FormatterWorkerPool.ScopeKind.GLOBAL, variables: [], children: []};
      const {promise: scopeTreePromise, resolve: scopeTreeResolve} =
          Promise.withResolvers<Formatter.FormatterWorkerPool.ScopeTreeNode|null>();
      javaScriptScopeTreeStub.returns(scopeTreePromise);

      const scopeTreePromise1 = scopeTreeForScript(script);
      const scopeTreePromise2 = scopeTreeForScript(script);

      scopeTreeResolve(scopeTree);
      const [actualScopeTree1, actualScopeTree2] = await Promise.all([scopeTreePromise1, scopeTreePromise2]);

      sinon.assert.calledOnce(javaScriptScopeTreeStub);
      assert.strictEqual(actualScopeTree1?.scopeTree, scopeTree);
      assert.strictEqual(actualScopeTree2?.scopeTree, scopeTree);
    });

    it('does not request the scope tree for wasm scripts', async () => {
      const script = sinon.createStubInstance(SDK.Script.Script, {isWasm: true});

      const scopeTree = await scopeTreeForScript(script);

      assert.isNull(scopeTree);
      sinon.assert.notCalled(javaScriptScopeTreeStub);
    });

    it('shares and coalesces the scope tree across scripts with the same content promise', async () => {
      const contentPromise =
          Promise.resolve(new TextUtils.ContentData.ContentData('const x = 1;', false, 'text/javascript'));
      const script1 = sinon.createStubInstance(SDK.Script.Script, {requestContentData: contentPromise});
      const script2 = sinon.createStubInstance(SDK.Script.Script, {requestContentData: contentPromise});
      const scopeTree =
          {start: 0, end: 12, kind: Formatter.FormatterWorkerPool.ScopeKind.GLOBAL, variables: [], children: []};
      const {promise: scopeTreePromise, resolve: scopeTreeResolve} =
          Promise.withResolvers<Formatter.FormatterWorkerPool.ScopeTreeNode|null>();
      javaScriptScopeTreeStub.returns(scopeTreePromise);

      const pending1 = scopeTreeForScript(script1);
      const pending2 = scopeTreeForScript(script2);
      scopeTreeResolve(scopeTree);
      const [actual1, actual2] = await Promise.all([pending1, pending2]);
      const actual3 = await scopeTreeForScript(script2);

      sinon.assert.calledOnce(javaScriptScopeTreeStub);
      assert.strictEqual(actual1?.scopeTree, scopeTree);
      assert.strictEqual(actual2?.scopeTree, scopeTree);
      assert.strictEqual(actual3?.scopeTree, scopeTree);
    });

    it('parses separately for distinct content promises and for module vs classic scripts', async () => {
      const contentPromise1 =
          Promise.resolve(new TextUtils.ContentData.ContentData('const x = 1;', false, 'text/javascript'));
      const contentPromise2 =
          Promise.resolve(new TextUtils.ContentData.ContentData('const y = 2;', false, 'text/javascript'));
      const classicScript = sinon.createStubInstance(SDK.Script.Script, {requestContentData: contentPromise1});
      Object.defineProperty(classicScript, 'isModule', {value: false});
      const moduleScript = sinon.createStubInstance(SDK.Script.Script, {requestContentData: contentPromise1});
      Object.defineProperty(moduleScript, 'isModule', {value: true});
      const otherScript = sinon.createStubInstance(SDK.Script.Script, {requestContentData: contentPromise2});
      Object.defineProperty(otherScript, 'isModule', {value: false});

      const classicTree =
          {start: 0, end: 12, kind: Formatter.FormatterWorkerPool.ScopeKind.GLOBAL, variables: [], children: []};
      const moduleTree =
          {start: 0, end: 12, kind: Formatter.FormatterWorkerPool.ScopeKind.GLOBAL, variables: [], children: []};
      const otherTree =
          {start: 0, end: 12, kind: Formatter.FormatterWorkerPool.ScopeKind.GLOBAL, variables: [], children: []};
      javaScriptScopeTreeStub.withArgs('const x = 1;', 'script').returns(Promise.resolve(classicTree));
      javaScriptScopeTreeStub.withArgs('const x = 1;', 'module').returns(Promise.resolve(moduleTree));
      javaScriptScopeTreeStub.withArgs('const y = 2;', 'script').returns(Promise.resolve(otherTree));

      assert.strictEqual((await scopeTreeForScript(classicScript))?.scopeTree, classicTree);
      assert.strictEqual((await scopeTreeForScript(moduleScript))?.scopeTree, moduleTree);
      assert.strictEqual((await scopeTreeForScript(otherScript))?.scopeTree, otherTree);
      sinon.assert.calledThrice(javaScriptScopeTreeStub);
    });
  });
});
