// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Host from '../../core/host/host.js';
import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {beforeEachWithTeardown} from '../../testing/TestTeardown.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import {html, render} from '../lit/lit.js';

import * as UI from './legacy.js';

describe('RootView', () => {
  let rootView: UI.RootView.RootView|undefined;

  beforeEachWithTeardown(
      () => {
        UI.ZoomManager.ZoomManager.instance({
          forceNew: true,
          win: window,
          frontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
        });
      },
      () => {
        UI.ZoomManager.ZoomManager.removeInstance();
      },
  );

  afterEach(() => {
    rootView?.detach();
    rootView = undefined;
  });

  it('renders initial state synchronously on construction', () => {
    const universe = new TestUniverse();
    const view = createViewFunctionStub(UI.RootView.RootView);

    rootView = new UI.RootView.RootView(universe, view);

    sinon.assert.calledOnce(view);
    assert.strictEqual(view.input.universe, universe);
    assert.isUndefined(view.input.marginRight);
    assert.isUndefined(view.input.marginBottom);
    assert.strictEqual(view.firstCall.args[2], rootView.contentElement);
  });

  it('schedules a view update when universe changes', async () => {
    const initialUniverse = new TestUniverse();
    const nextUniverse = new TestUniverse();
    const view = createViewFunctionStub(UI.RootView.RootView);
    rootView = new UI.RootView.RootView(undefined, initialUniverse, view);

    const nextInputPromise = view.nextInput;
    rootView.universe = nextUniverse;
    const nextInput = await nextInputPromise;

    assert.strictEqual(nextInput.universe, nextUniverse);
  });

  it('computes negative margins from minimum constraints and zoom factor when attached', () => {
    sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'zoomFactor').returns(2);
    UI.ZoomManager.ZoomManager.instance({
      forceNew: true,
      win: window,
      frontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
    });
    sinon.stub(window, 'innerWidth').value(300);
    sinon.stub(window, 'innerHeight').value(200);
    const universe = new TestUniverse();
    const view = createViewFunctionStub(UI.RootView.RootView);
    rootView = new UI.RootView.RootView(universe, view);
    rootView.setMinimumSize(1000, 600);

    rootView.attachToDocument(document);

    assert.isTrue(rootView.isShowing());
    assert.strictEqual(view.input.marginRight, -200);
    assert.strictEqual(view.input.marginBottom, -100);
  });

  it('clamps margins to zero when the window exceeds minimum constraints', () => {
    sinon.stub(window, 'innerWidth').value(1200);
    sinon.stub(window, 'innerHeight').value(900);
    const view = createViewFunctionStub(UI.RootView.RootView);
    rootView = new UI.RootView.RootView(new TestUniverse(), view);
    rootView.setMinimumSize(800, 600);

    rootView.attachToDocument(document);

    assert.strictEqual(view.input.marginRight, 0);
    assert.strictEqual(view.input.marginBottom, 0);
  });

  it('recomputes margins on window resize until detached', () => {
    let width = 800;
    let height = 600;
    sinon.stub(window, 'innerWidth').get(() => width);
    sinon.stub(window, 'innerHeight').get(() => height);
    const view = createViewFunctionStub(UI.RootView.RootView);
    rootView = new UI.RootView.RootView(new TestUniverse(), view);
    rootView.setMinimumSize(500, 400);
    rootView.attachToDocument(document);
    assert.strictEqual(view.input.marginRight, 0);
    assert.strictEqual(view.input.marginBottom, 0);

    width = 350;
    height = 250;
    window.dispatchEvent(new Event('resize'));
    assert.strictEqual(view.input.marginRight, -150);
    assert.strictEqual(view.input.marginBottom, -150);

    const callCountBeforeDetach = view.callCount;
    rootView.detach();
    width = 100;
    height = 100;
    window.dispatchEvent(new Event('resize'));
    sinon.assert.callCount(view, callCountBeforeDetach);
  });

  it('projects light DOM renders through the shadow root slot', () => {
    const universe = new TestUniverse();
    rootView = new UI.RootView.RootView(universe);
    render(html`<span class="screencast-child">Child</span>`, rootView.element);
    rootView.attachToDocument(document);

    assert.isTrue(rootView.element.classList.contains('root-view'));
    assert.strictEqual(rootView.element.getAttribute('spellcheck'), 'false');
    const child = rootView.element.querySelector('.screencast-child');
    assert.strictEqual(child?.textContent, 'Child');
    const slot = rootView.contentElement.querySelector('slot');
    assert.deepEqual(slot?.assignedElements(), [child]);

    const event = new UI.UniverseRequestEvent.UniverseRequestEvent();
    child?.dispatchEvent(event);
    assert.strictEqual(event.universe, universe);
  });

  describe('view', () => {
    it('renders initial container configuration and slot', () => {
      const host = renderElementIntoDOM(document.createElement('div'));
      const shadowRoot = host.attachShadow({mode: 'open'});

      UI.RootView.DEFAULT_VIEW({}, undefined, shadowRoot);

      assert.isTrue(host.classList.contains('root-view'));
      assert.strictEqual(host.getAttribute('spellcheck'), 'false');
      assert.isNull(host.getAttribute('style'));
      assert.isOk(shadowRoot.querySelector('style'));
      assert.isOk(shadowRoot.querySelector('slot'));
    });

    it('updates margin styles on the container across re-renders', () => {
      const host = renderElementIntoDOM(document.createElement('div'));
      const shadowRoot = host.attachShadow({mode: 'open'});

      UI.RootView.DEFAULT_VIEW({marginRight: -120, marginBottom: -40}, undefined, shadowRoot);
      assert.strictEqual(host.style.marginRight, '-120px');
      assert.strictEqual(host.style.marginBottom, '-40px');

      UI.RootView.DEFAULT_VIEW({marginRight: 0, marginBottom: 0}, undefined, shadowRoot);
      assert.strictEqual(host.style.marginRight, '0px');
      assert.strictEqual(host.style.marginBottom, '0px');
    });

    it('populates UniverseRequestEvent without propagating to ancestors', () => {
      const outer = renderElementIntoDOM(document.createElement('div'));
      const outerListener = sinon.spy();
      outer.addEventListener(UI.UniverseRequestEvent.UniverseRequestEvent.eventName, outerListener);
      const host = document.createElement('div');
      const shadowRoot = host.attachShadow({mode: 'open'});
      const child = document.createElement('div');
      host.appendChild(child);
      outer.appendChild(host);
      const universe = new TestUniverse();

      UI.RootView.DEFAULT_VIEW({universe}, undefined, shadowRoot);

      const event = new UI.UniverseRequestEvent.UniverseRequestEvent();
      child.dispatchEvent(event);
      assert.strictEqual(event.universe, universe);
      sinon.assert.notCalled(outerListener);
    });
  });
});
