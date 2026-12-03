// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Platform from '../../../core/platform/platform.js';
import * as SDK from '../../../core/sdk/sdk.js';
import * as AiAssistance from '../ai_assistance.js';

const {urlString} = Platform.DevToolsPath;

describe('Tool origin helpers', () => {
  describe('isOriginAllowedByLock', () => {
    it('returns false when origin lock is uninitialized', () => {
      const targetOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      assert.isFalse(AiAssistance.Tool.isOriginAllowedByLock({status: 'UNINITIALIZED'}, targetOrigin));
    });

    it('returns false when origin lock is blocked', () => {
      const targetOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      assert.isFalse(AiAssistance.Tool.isOriginAllowedByLock({status: 'BLOCKED_BY_NAVIGATION'}, targetOrigin));
    });

    it('returns false when established origin is opaque', () => {
      const opaqueEstablished = SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
      const targetOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      assert.isFalse(AiAssistance.Tool.isOriginAllowedByLock({status: 'ESTABLISHED_ORIGIN', origin: opaqueEstablished},
                                                             targetOrigin));
    });

    it('returns false when target origin is undefined', () => {
      const established = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      assert.isFalse(
          AiAssistance.Tool.isOriginAllowedByLock({status: 'ESTABLISHED_ORIGIN', origin: established}, undefined));
    });

    it('returns false when target origin is null', () => {
      const established = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      assert.isFalse(
          AiAssistance.Tool.isOriginAllowedByLock({status: 'ESTABLISHED_ORIGIN', origin: established}, null));
    });

    it('returns false when target origin is opaque', () => {
      const established = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      const opaqueTarget = SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
      assert.isFalse(
          AiAssistance.Tool.isOriginAllowedByLock({status: 'ESTABLISHED_ORIGIN', origin: established}, opaqueTarget));
    });

    it('returns false when target origin does not match established origin', () => {
      const established = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      const crossOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://attacker.com');
      assert.isFalse(
          AiAssistance.Tool.isOriginAllowedByLock({status: 'ESTABLISHED_ORIGIN', origin: established}, crossOrigin));
    });

    it('returns true when target origin matches established origin', () => {
      const established = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      const sameOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      assert.isTrue(
          AiAssistance.Tool.isOriginAllowedByLock({status: 'ESTABLISHED_ORIGIN', origin: established}, sameOrigin));
    });
  });

  describe('resolveOriginFromLock', () => {
    it('returns error when origin lock is uninitialized', () => {
      const result = AiAssistance.Tool.resolveOriginFromLock({status: 'UNINITIALIZED'});
      assert.deepEqual(result, {error: 'No origin established for this conversation.'});
    });

    it('returns error when origin lock is blocked by navigation', () => {
      const result = AiAssistance.Tool.resolveOriginFromLock({status: 'BLOCKED_BY_NAVIGATION'});
      assert.deepEqual(result, {error: 'Cross-origin access blocked due to navigation.'});
    });

    it('returns error when established origin is opaque', () => {
      const opaqueEstablished = SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
      const result = AiAssistance.Tool.resolveOriginFromLock({
        status: 'ESTABLISHED_ORIGIN',
        origin: opaqueEstablished,
      });
      assert.deepEqual(result, {error: 'No origin available or not allowed.'});
    });

    it('returns established origin when valid', () => {
      const established = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      const result = AiAssistance.Tool.resolveOriginFromLock({
        status: 'ESTABLISHED_ORIGIN',
        origin: established,
      });
      assert.deepEqual(result, {origin: established});
    });
  });

  function createTargetStub(options: {
    inspectedOrigin?: SDK.SecurityOrigin.SecurityOrigin,
    mainFrame?: {url: string, securityOrigin: SDK.SecurityOrigin.SecurityOrigin},
  }): sinon.SinonStubbedInstance<SDK.Target.Target> {
    const target = sinon.createStubInstance(SDK.Target.Target);
    target.inspectedSecurityOrigin.returns(options.inspectedOrigin ??
                                           SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));
    if (options.mainFrame) {
      const mainFrame = sinon.createStubInstance(SDK.ResourceTreeModel.ResourceTreeFrame);
      sinon.stub(mainFrame, 'url').get(() => urlString`${options.mainFrame?.url}`);
      mainFrame.securityOrigin.returns(options.mainFrame.securityOrigin);
      const resourceTreeModel = sinon.createStubInstance(SDK.ResourceTreeModel.ResourceTreeModel);
      resourceTreeModel.mainFrame = mainFrame;
      target.model.withArgs(SDK.ResourceTreeModel.ResourceTreeModel).returns(resourceTreeModel);
    }
    return target;
  }

  describe('resolveTargetSecurityOrigin', () => {
    it('falls back to target.inspectedSecurityOrigin() when mainFrame is absent', () => {
      const expected = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      const target = createTargetStub({inspectedOrigin: expected});
      assert.isTrue(AiAssistance.Tool.resolveTargetSecurityOrigin(target).isSameOriginWith(expected));
    });

    it('returns mainFrame.securityOrigin() for standard HTTP(S) frames, keeping CSP-sandboxed frames opaque', () => {
      const opaque = SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
      const target = createTargetStub({
        inspectedOrigin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
        mainFrame: {url: 'https://example.com/sandboxed', securityOrigin: opaque},
      });
      const resolved = AiAssistance.Tool.resolveTargetSecurityOrigin(target);
      assert.isTrue(resolved.isOpaque());
    });

    it('returns the path-scoped file:// origin when mainFrame.url is a file:// URL and CDP securityOrigin is opaque',
       () => {
         const target = createTargetStub({
           inspectedOrigin: SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/page.html'),
           mainFrame: {
             url: 'file:///tmp/page.html',
             securityOrigin: SDK.SecurityOrigin.SecurityOrigin.create('file://'),
           },
         });
         const resolved = AiAssistance.Tool.resolveTargetSecurityOrigin(target);
         assert.isFalse(resolved.isOpaque());
         assert.isTrue(resolved.isFile());
         assert.isTrue(resolved.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/page.html')));
       });
  });

  describe('resolveLiveTargetForOriginLock', () => {
    const establishedOrigin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    const defaultOriginLock: AiAssistance.Tool.OriginLockState = {
      status: 'ESTABLISHED_ORIGIN',
      origin: establishedOrigin,
    };

    it('rejects when origin lock is blocked, uninitialized, or opaque', () => {
      const target = createTargetStub({});
      assert.deepEqual(
          AiAssistance.Tool.resolveLiveTargetForOriginLock(
              {getOriginLock: () => ({status: 'BLOCKED_BY_NAVIGATION'}), getTarget: () => target}, 'run action'),
          {error: 'Cross-origin access blocked due to navigation.'},
      );
      assert.deepEqual(
          AiAssistance.Tool.resolveLiveTargetForOriginLock(
              {getOriginLock: () => ({status: 'UNINITIALIZED'}), getTarget: () => target}, 'run action'),
          {error: 'No origin established for this conversation.'},
      );
      assert.deepEqual(
          AiAssistance.Tool.resolveLiveTargetForOriginLock(
              {
                getOriginLock: () => ({
                  status: 'ESTABLISHED_ORIGIN',
                  origin: SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque(),
                }),
                getTarget: () => target,
              },
              'run action',
              ),
          {error: 'No origin available or not allowed.'},
      );
    });

    it('rejects imported artifact origins', () => {
      const target = createTargetStub({});
      const importedOrigins = [
        SDK.SecurityOrigin.SecurityOrigin.createForImportedLighthouse('https://example.com'),
        SDK.SecurityOrigin.SecurityOrigin.createForImportedTrace('https://example.com'),
        SDK.SecurityOrigin.SecurityOrigin.create('imported-har://example.com'),
      ];
      for (const origin of importedOrigins) {
        assert.deepEqual(
            AiAssistance.Tool.resolveLiveTargetForOriginLock(
                {getOriginLock: () => ({status: 'ESTABLISHED_ORIGIN', origin}), getTarget: () => target}, 'run action'),
            {error: 'Error: Cannot run action on an imported file.'},
        );
      }
    });

    it('fails closed when no active page target is available', () => {
      assert.deepEqual(
          AiAssistance.Tool.resolveLiveTargetForOriginLock(
              {getOriginLock: () => defaultOriginLock, getTarget: () => null}, 'run action'),
          {error: 'Error: Cannot run action because no active page target was found.'},
      );
    });

    it('rejects cross-origin and opaque mainFrame targets', () => {
      const crossOriginTarget = createTargetStub({
        inspectedOrigin: SDK.SecurityOrigin.SecurityOrigin.create('https://victim.example'),
      });
      assert.deepEqual(
          AiAssistance.Tool.resolveLiveTargetForOriginLock(
              {getOriginLock: () => defaultOriginLock, getTarget: () => crossOriginTarget}, 'run action'),
          {error: 'Error: Cannot run action on a cross-origin page.'},
      );

      const sandboxedTarget = createTargetStub({
        inspectedOrigin: establishedOrigin,
        mainFrame: {
          url: 'https://example.com/sandboxed',
          securityOrigin: SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque(),
        },
      });
      assert.deepEqual(
          AiAssistance.Tool.resolveLiveTargetForOriginLock(
              {getOriginLock: () => defaultOriginLock, getTarget: () => sandboxedTarget}, 'run action'),
          {error: 'Error: Cannot run action on a cross-origin page.'},
      );
    });

    it('allows same-origin HTTP(S) and same-file file:// targets', () => {
      const sameOriginTarget = createTargetStub({inspectedOrigin: establishedOrigin});
      assert.deepEqual(
          AiAssistance.Tool.resolveLiveTargetForOriginLock(
              {getOriginLock: () => defaultOriginLock, getTarget: () => sameOriginTarget}, 'run action'),
          {target: sameOriginTarget},
      );

      const fileOrigin = SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/page.html');
      const fileTarget = createTargetStub({
        inspectedOrigin: fileOrigin,
        mainFrame: {
          url: 'file:///tmp/page.html',
          securityOrigin: SDK.SecurityOrigin.SecurityOrigin.create('file://'),
        },
      });
      assert.deepEqual(
          AiAssistance.Tool.resolveLiveTargetForOriginLock(
              {
                getOriginLock: () => ({status: 'ESTABLISHED_ORIGIN', origin: fileOrigin}),
                getTarget: () => fileTarget,
              },
              'run action',
              ),
          {target: fileTarget},
      );
    });
  });
});
