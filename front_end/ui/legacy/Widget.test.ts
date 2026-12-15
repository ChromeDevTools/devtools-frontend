// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import {renderElementIntoDOM, setTestUniverseForWidgets} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import * as Lit from '../../ui/lit/lit.js';
import * as RenderCoordinator from '../components/render_coordinator/render_coordinator.js';

import * as UI from './legacy.js';

const {html, render} = Lit;
const {Widget} = UI.Widget;

function checkFocus(id: string) {
  const focused = UI.DOMUtilities.deepActiveElement(document);
  const focusedId = focused ? focused.id : '';
  assert.strictEqual(focusedId, id);
}

describe('Widget', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('monkey-patches `Element#appendChild()` to sanity-check that widgets are properly attached', () => {
    const div = document.createElement('div');
    renderElementIntoDOM(div);

    const widget = new Widget();
    widget.markAsRoot();

    assert.throws(
        () => div.appendChild(widget.element), /Attempt to modify widget with native DOM method `appendChild`/);
  });

  it('monkey-patches `Element#insertBefore()` to sanity-check that widgets are properly attached', () => {
    const div = document.createElement('div');
    renderElementIntoDOM(div);
    const child = document.createElement('span');
    div.appendChild(child);

    const widget = new Widget();
    widget.markAsRoot();

    assert.throws(
        () => div.insertBefore(widget.element, child),
        /Attempt to modify widget with native DOM method `insertBefore`/);
  });

  it('monkey-patches `Element#removeChild()` to sanity-check that widgets are properly detached', () => {
    const div = document.createElement('div');
    renderElementIntoDOM(div);

    const widget = new Widget();
    widget.markAsRoot();
    widget.show(div);

    assert.throws(
        () => div.removeChild(widget.element), /Attempt to modify widget with native DOM method `removeChild`/);
  });

  it('monkey-patches `Element#removeChildren()` to sanity-check that widgets are properly detached', () => {
    const div = document.createElement('div');
    renderElementIntoDOM(div);

    const widget = new Widget();
    widget.markAsRoot();
    widget.show(div);

    assert.throws(() => div.removeChildren(), /Attempt to modify widget with native DOM method `removeChildren`/);
  });

  describe('constructor', () => {
    it('doesn\'t create a shadow DOM if `useShadowDom` is set to `false`', () => {
      const widget = new Widget({useShadowDom: false});

      assert.isNull(widget.element.shadowRoot);
      assert.strictEqual(widget.element, widget.contentElement);
    });

    it('doesn\'t create a shadow DOM if `useShadowDom` is unspecified', () => {
      const widget = new Widget();

      assert.isNull(widget.element.shadowRoot);
      assert.strictEqual(widget.element, widget.contentElement);
    });

    it('correctly sets the `jslog` attribute of the `contentElement`', () => {
      const widget = new Widget({jslog: 'Panel; context: foo'});

      assert.strictEqual(
          widget.contentElement.getAttribute('jslog'),
          'Panel; context: foo',
      );
    });

    it('correctly sets the `jslog` attribute of the `contentElement` in the presence of Shadow DOM', () => {
      const widget = new Widget({jslog: 'Section; context: bar', useShadowDom: true});

      assert.isNull(widget.contentElement.getAttribute('jslog'));
      assert.strictEqual(
          widget.element.getAttribute('jslog'),
          'Section; context: bar',
      );
    });

    it('does not add `vbox` or `flex-auto` to `element` when `useShadowDom` is `\'pure\'`', () => {
      const widget = new Widget<ShadowRoot>({useShadowDom: 'pure'});
      assert.isTrue(widget.element.classList.contains('widget'));
      assert.isFalse(widget.element.classList.contains('vbox'));
      assert.isFalse(widget.element.classList.contains('flex-auto'));

      const vbox = new UI.Widget.VBox<ShadowRoot>({useShadowDom: 'pure'});
      assert.isTrue(vbox.element.classList.contains('widget'));
      assert.isTrue(vbox.element.classList.contains('vbox'));
      assert.isFalse(vbox.element.classList.contains('flex-auto'));

      const hbox = new UI.Widget.HBox<ShadowRoot>({useShadowDom: 'pure'});
      assert.isTrue(hbox.element.classList.contains('widget'));
      assert.isTrue(hbox.element.classList.contains('hbox'));
      assert.isFalse(hbox.element.classList.contains('vbox'));
      assert.isFalse(hbox.element.classList.contains('flex-auto'));
    });
  });

  describe('parentWidget', () => {
    it('returns the immediate parent widget', () => {
      const parentWidget = new Widget();
      const childWidget = new Widget();
      childWidget.show(parentWidget.contentElement);
      assert.strictEqual(childWidget.parentWidget(), parentWidget);
    });

    it('returns the distant parent widget', () => {
      const parentWidget = new Widget();
      const div = document.createElement('div');
      parentWidget.contentElement.appendChild(div);
      const childWidget = new Widget();
      childWidget.show(div);
      assert.strictEqual(childWidget.parentWidget(), parentWidget);
    });
  });

  describe('show', () => {
    it('calls `wasShown` and `onResize` in order', () => {
      const parentWidget = new Widget();
      const parentOnResize = sinon.spy(parentWidget, 'onResize');
      const parentWasShown = sinon.spy(parentWidget, 'wasShown');
      const childWidget = new Widget();
      const childOnResize = sinon.spy(childWidget, 'onResize');
      const childWasShown = sinon.spy(childWidget, 'wasShown');
      childWidget.show(parentWidget.contentElement);
      const div = document.createElement('div');
      renderElementIntoDOM(div);
      parentWidget.markAsRoot();

      parentWidget.show(div);

      sinon.assert.callOrder(parentWasShown, childWasShown, parentOnResize, childOnResize);
      sinon.assert.calledOnce(childWasShown);
      sinon.assert.calledOnce(parentWasShown);
      sinon.assert.calledOnce(childOnResize);
      sinon.assert.calledOnce(parentOnResize);
    });

    it('calls `wasShown` once in parent-before-child order for pre-created declarative child widgets', () => {
      class ChildWidget extends Widget {}

      const parentWidget = new Widget();
      const parentWasShown = sinon.spy(parentWidget, 'wasShown');
      let childWidget!: ChildWidget;
      render(html`<devtools-widget ${UI.Widget.widget(ChildWidget)} ${UI.Widget.widgetRef(ChildWidget, w => {
               childWidget = w;
             })}></devtools-widget>`, parentWidget.contentElement);
      assert.instanceOf(childWidget, ChildWidget);
      const childWasShown = sinon.spy(childWidget, 'wasShown');

      renderElementIntoDOM(parentWidget);

      sinon.assert.calledOnce(parentWasShown);
      sinon.assert.calledOnce(childWasShown);
      sinon.assert.callOrder(parentWasShown, childWasShown);
    });

    it('automatically detaches from any previous parent', () => {
      const parentWidget1 = new Widget();
      const parentWidget2 = new Widget();
      const childWidget = new Widget();
      const childWidgetOnDetach = sinon.spy(childWidget, 'onDetach');
      const div = document.createElement('div');
      renderElementIntoDOM(div);
      parentWidget1.markAsRoot();
      parentWidget1.show(div);
      parentWidget2.markAsRoot();
      parentWidget2.show(div);
      childWidget.show(parentWidget1.contentElement);

      childWidget.show(parentWidget2.contentElement);

      sinon.assert.calledOnce(childWidgetOnDetach);
    });
  });

  describe('detach', () => {
    it('calls `willHide`, `onDetach`, and `wasHidden` in order', () => {
      const parentWidget = new Widget();
      const parentOnDetach = sinon.spy(parentWidget, 'onDetach');
      const parentWillHide = sinon.spy(parentWidget, 'willHide');
      const parentWasHidden = sinon.spy(parentWidget, 'wasHidden');
      const childWidget = new Widget();
      const childOnDetach = sinon.spy(childWidget, 'onDetach');
      const childWillHide = sinon.spy(childWidget, 'willHide');
      const childWasHidden = sinon.spy(childWidget, 'wasHidden');
      childWidget.show(parentWidget.contentElement);
      const div = document.createElement('div');
      renderElementIntoDOM(div);
      parentWidget.markAsRoot();
      parentWidget.show(div);

      parentWidget.detach();

      sinon.assert.callOrder(childWillHide, parentWillHide, parentOnDetach, childWasHidden, parentWasHidden);
      sinon.assert.notCalled(childOnDetach);
      sinon.assert.calledOnce(childWasHidden);
      sinon.assert.calledOnce(childWillHide);
      sinon.assert.calledOnce(parentOnDetach);
      sinon.assert.calledOnce(parentWasHidden);
      sinon.assert.calledOnce(parentWillHide);
    });

    it('cancels pending updates', async () => {
      const cancelAnimationFrameSpy = sinon.spy(window, 'cancelAnimationFrame');
      const widget = new Widget();
      const performUpdate = sinon.spy(widget, 'performUpdate');
      widget.markAsRoot();
      widget.show(renderElementIntoDOM(document.createElement('main')));
      widget.requestUpdate();
      const allUpdates = Widget.allUpdatesComplete;

      widget.detach();

      await widget.updateComplete;
      await allUpdates;
      assert.strictEqual(performUpdate.callCount, 0, 'Expected no calls to `performUpdate`');
      sinon.assert.calledOnce(cancelAnimationFrameSpy);
    });

    it('flushes updates stuck behind a stalled requestAnimationFrame via flushPendingUpdatesForTesting', async () => {
      const rafStub = sinon.stub(window, 'requestAnimationFrame').returns(42);
      const cancelStub = sinon.stub(window, 'cancelAnimationFrame');
      const widget = new Widget();
      const performUpdate = sinon.spy(widget, 'performUpdate');
      renderElementIntoDOM(widget);

      widget.requestUpdate();
      sinon.assert.notCalled(performUpdate);

      await Widget.flushPendingUpdatesForTesting();
      rafStub.restore();
      cancelStub.restore();

      sinon.assert.calledOnce(performUpdate);
      sinon.assert.calledWith(cancelStub, 42);
    });

    it('cancels native animation frames scheduled before sinon.useFakeTimers without warning', async () => {
      const widget = new Widget();
      const performUpdate = sinon.spy(widget, 'performUpdate');
      renderElementIntoDOM(widget);
      widget.requestUpdate();

      const clock = sinon.useFakeTimers();
      try {
        widget.detach();
      } finally {
        clock.restore();
      }

      await widget.updateComplete;
      sinon.assert.notCalled(performUpdate);
    });
  });

  describe('performUpdate', () => {
    it('passes an AbortSignal that is aborted on a subsequent requestUpdate()', async () => {
      let capturedSignal: AbortSignal|undefined;
      const widget = new (class extends Widget {
        override async performUpdate(signal?: AbortSignal): Promise<void> {
          capturedSignal = signal;
        }
      })();
      widget.markAsRoot();
      widget.show(renderElementIntoDOM(document.createElement('main')));

      widget.requestUpdate();
      await widget.updateComplete;

      assert.isDefined(capturedSignal);
      assert.isFalse(capturedSignal?.aborted);

      widget.requestUpdate();
      assert.isTrue(capturedSignal?.aborted);
    });

    it('passes an AbortSignal that is aborted when the widget is detached', async () => {
      let capturedSignal: AbortSignal|undefined;
      const widget = new (class extends Widget {
        override async performUpdate(signal?: AbortSignal): Promise<void> {
          capturedSignal = signal;
        }
      })();
      widget.markAsRoot();
      widget.show(renderElementIntoDOM(document.createElement('main')));

      widget.requestUpdate();
      await widget.updateComplete;

      assert.isDefined(capturedSignal);
      assert.isFalse(capturedSignal?.aborted);

      widget.detach();
      assert.isTrue(capturedSignal?.aborted);
    });

    it('can safely use the `RenderCoordinator` primitives', async () => {
      const widget = new (class extends Widget {
        override async performUpdate(): Promise<void> {
          const clientHeight = await RenderCoordinator.read(() => this.contentElement.clientHeight);
          const clientWidth = await RenderCoordinator.read(() => this.contentElement.clientWidth);
          await RenderCoordinator.write(() => {
            this.contentElement.style.width = `${clientWidth + 1}px`;
            this.contentElement.style.height = `${clientHeight + 1}px`;
          });
        }
      })();
      widget.markAsRoot();
      widget.show(renderElementIntoDOM(document.createElement('main')));

      widget.requestUpdate();

      await widget.updateComplete;
    });
  });

  describe('requestUpdate', () => {
    it('deduplicates subsequent update requests', async () => {
      const widget = new Widget();
      const performUpdate = sinon.stub(widget, 'performUpdate');

      widget.requestUpdate();
      widget.requestUpdate();
      await widget.updateComplete;

      assert.strictEqual(performUpdate.callCount, 1, 'Expected exactly one call to `performUpdate`');
    });

    it('runs nested updates in the same update cycle', async () => {
      const parentWidget = new Widget();
      const childWidget = new Widget();
      childWidget.show(parentWidget.contentElement);

      const parentPerformUpdate = sinon.stub(parentWidget, 'performUpdate');
      parentPerformUpdate.callsFake(childWidget.requestUpdate.bind(childWidget));
      const childPerformUpdate = sinon.stub(childWidget, 'performUpdate');

      const animationFrame = sinon.spy();
      requestAnimationFrame(animationFrame);

      parentWidget.requestUpdate();
      await parentWidget.updateComplete;

      assert.strictEqual(parentPerformUpdate.callCount, 1, 'Expected exactly one call to `parentWidget.performUpdate`');
      assert.strictEqual(childPerformUpdate.callCount, 1, 'Expected exactly one call to `childWidget.performUpdate`');
      assert.strictEqual(animationFrame.callCount, 1, 'Expected exactly one call to `requestAnimationFrame`');
    });

    it('runs microtask updates in the same update cycle', async () => {
      const parentWidget = new Widget();
      const childWidget = new Widget();
      childWidget.show(parentWidget.contentElement);

      const parentPerformUpdate = sinon.stub(parentWidget, 'performUpdate');
      parentPerformUpdate.callsFake(() => {
        queueMicrotask(childWidget.requestUpdate.bind(childWidget));
      });
      const childPerformUpdate = sinon.stub(childWidget, 'performUpdate');

      const animationFrame = sinon.spy();
      requestAnimationFrame(animationFrame);

      parentWidget.requestUpdate();
      await parentWidget.updateComplete;

      assert.strictEqual(parentPerformUpdate.callCount, 1, 'Expected exactly one call to `parentWidget.performUpdate`');
      assert.strictEqual(childPerformUpdate.callCount, 1, 'Expected exactly one call to `childWidget.performUpdate`');
      assert.strictEqual(animationFrame.callCount, 1, 'Expected exactly one call to `requestAnimationFrame`');
    });

    it('prevents starvation by shielding the next update from being aborted', async () => {
      let callCount = 0;
      let firstUpdateResolve = () => {};
      let secondUpdateResolve = () => {};
      let firstSignal: AbortSignal|undefined;
      let secondSignal: AbortSignal|undefined;
      const secondUpdateStarted = Promise.withResolvers<void>();

      const widget = new (class extends Widget {
        override async performUpdate(signal?: AbortSignal): Promise<void> {
          callCount++;
          if (callCount === 1) {
            firstSignal = signal;
            await new Promise<void>(resolve => {
              firstUpdateResolve = resolve;
            });
          } else if (callCount === 2) {
            secondSignal = signal;
            secondUpdateStarted.resolve();
            await new Promise<void>(resolve => {
              secondUpdateResolve = resolve;
            });
          }
        }
      })();

      widget.requestUpdate();

      // Wait for the first performUpdate to start
      await new Promise(resolve => requestAnimationFrame(resolve));
      assert.strictEqual(callCount, 1);
      assert.isFalse(firstSignal?.aborted);

      // This requestUpdate will abort firstSignal.
      widget.requestUpdate();
      assert.isTrue(firstSignal?.aborted);

      // Resolve the first update so the second update is scheduled
      firstUpdateResolve?.();

      // Wait for the second update to start
      await secondUpdateStarted.promise;
      assert.strictEqual(callCount, 2);
      assert.isFalse(secondSignal?.aborted);

      // This requestUpdate should be shielded and NOT abort the second signal
      widget.requestUpdate();
      assert.isFalse(secondSignal?.aborted);

      // Resolve the second update
      secondUpdateResolve?.();

      await widget.updateComplete;

      assert.strictEqual(callCount, 3);
    });
  });

  describe('secondary window scheduling', () => {
    let mountedWidget: UI.Widget.Widget|undefined;

    afterEach(() => {
      if (mountedWidget?.isShowing()) {
        mountedWidget.detach();
      }
      mountedWidget = undefined;
    });

    function installDOMExtensions(frameWindow: Window): void {
      const frameRealm = frameWindow as Window & typeof globalThis;
      const prototypes = [
        [Node.prototype, frameRealm.Node.prototype],
        [Element.prototype, frameRealm.Element.prototype],
        [DocumentFragment.prototype, frameRealm.DocumentFragment.prototype],
        [Event.prototype, frameRealm.Event.prototype],
      ];
      for (const [prototype, framePrototype] of prototypes) {
        for (const name of Object.getOwnPropertyNames(prototype)) {
          const descriptor = Object.getOwnPropertyDescriptor(prototype, name);
          if (!(name in framePrototype) && descriptor) {
            Object.defineProperty(framePrototype, name, descriptor);
          }
        }
      }
    }

    function createWidgetInIframe(): {widget: UI.Widget.Widget, iframeWindow: Window, iframeDocument: Document} {
      const iframe = document.createElement('iframe');
      renderElementIntoDOM(iframe);
      const iframeWindow = iframe.contentWindow;
      const iframeDocument = iframe.contentDocument;
      assert.exists(iframeWindow);
      assert.exists(iframeDocument);
      installDOMExtensions(iframeWindow);

      const container = iframeDocument.createElement('div');
      iframeDocument.body.appendChild(container);

      const widget = new Widget();
      widget.markAsRoot();
      widget.show(container);
      mountedWidget = widget;
      assert.strictEqual(widget.contentElement.window(), iframeWindow);
      return {widget, iframeWindow, iframeDocument};
    }

    it('schedules on the secondary window when it is visible', async () => {
      const {widget, iframeWindow} = createWidgetInIframe();
      const mainRafSpy = sinon.spy(window, 'requestAnimationFrame');
      const iframeRafSpy = sinon.spy(iframeWindow, 'requestAnimationFrame');
      const performUpdate = sinon.spy(widget, 'performUpdate');

      widget.requestUpdate();
      await widget.updateComplete;

      sinon.assert.calledOnce(performUpdate);
      sinon.assert.calledOnce(iframeRafSpy);
      sinon.assert.notCalled(mainRafSpy);
    });

    it('falls back to the main window when the secondary window is hidden', async () => {
      const {widget, iframeWindow, iframeDocument} = createWidgetInIframe();
      sinon.stub(iframeDocument, 'visibilityState').get(() => 'hidden');
      // Simulate Chromium suspending requestAnimationFrame on a hidden secondary window.
      const iframeRafStub = sinon.stub(iframeWindow, 'requestAnimationFrame').returns(1);
      const mainRafSpy = sinon.spy(window, 'requestAnimationFrame');
      const performUpdate = sinon.spy(widget, 'performUpdate');

      widget.requestUpdate();
      await Widget.allUpdatesComplete;

      sinon.assert.calledOnce(performUpdate);
      sinon.assert.notCalled(iframeRafStub);
      sinon.assert.calledOnce(mainRafSpy);
    });

    it('falls back to the main window when the secondary window is closed', async () => {
      const {widget, iframeWindow} = createWidgetInIframe();
      sinon.stub(iframeWindow, 'closed').get(() => true);
      const iframeRafStub = sinon.stub(iframeWindow, 'requestAnimationFrame').returns(1);
      const mainRafSpy = sinon.spy(window, 'requestAnimationFrame');
      const performUpdate = sinon.spy(widget, 'performUpdate');

      widget.requestUpdate();
      await Widget.allUpdatesComplete;

      sinon.assert.calledOnce(performUpdate);
      sinon.assert.notCalled(iframeRafStub);
      sinon.assert.calledOnce(mainRafSpy);
    });

    it('cancels the originally scheduled window frame when visibility changes before detach', async () => {
      const {widget, iframeWindow, iframeDocument} = createWidgetInIframe();
      let visibilityState: DocumentVisibilityState = 'hidden';
      sinon.stub(iframeDocument, 'visibilityState').get(() => visibilityState);
      const mainCancelSpy = sinon.spy(window, 'cancelAnimationFrame');
      const iframeCancelSpy = sinon.spy(iframeWindow, 'cancelAnimationFrame');
      const performUpdate = sinon.spy(widget, 'performUpdate');

      widget.requestUpdate();
      const allUpdates = Widget.allUpdatesComplete;

      // Flip visibility back before detaching so cancelUpdate must use the recorded frameWindow.
      visibilityState = 'visible';
      widget.detach();

      await widget.updateComplete;
      await allUpdates;

      sinon.assert.notCalled(performUpdate);
      sinon.assert.calledOnce(mainCancelSpy);
      sinon.assert.notCalled(iframeCancelSpy);
    });

    it('falls back to the main window when a visible secondary window becomes hidden while an update is pending',
       async () => {
         const {widget, iframeWindow, iframeDocument} = createWidgetInIframe();
         let visibilityState: DocumentVisibilityState = 'visible';
         sinon.stub(iframeDocument, 'visibilityState').get(() => visibilityState);
         // Simulate Chromium suspending requestAnimationFrame once the secondary window becomes hidden.
         const iframeRafStub = sinon.stub(iframeWindow, 'requestAnimationFrame').returns(1);
         const iframeCancelSpy = sinon.spy(iframeWindow, 'cancelAnimationFrame');
         const mainRafSpy = sinon.spy(window, 'requestAnimationFrame');
         const performUpdate = sinon.spy(widget, 'performUpdate');

         widget.requestUpdate();
         sinon.assert.calledOnce(iframeRafStub);
         sinon.assert.notCalled(mainRafSpy);

         visibilityState = 'hidden';
         iframeDocument.dispatchEvent(new Event('visibilitychange'));

         await Widget.allUpdatesComplete;

         sinon.assert.calledOnce(performUpdate);
         sinon.assert.calledOnceWithExactly(iframeCancelSpy, 1);
         sinon.assert.calledOnce(mainRafSpy);
       });

    it('falls back to the main window when a visible secondary window emits pagehide while an update is pending',
       async () => {
         const {widget, iframeWindow} = createWidgetInIframe();
         const iframeRafStub = sinon.stub(iframeWindow, 'requestAnimationFrame').returns(1);
         const iframeCancelSpy = sinon.spy(iframeWindow, 'cancelAnimationFrame');
         const mainRafSpy = sinon.spy(window, 'requestAnimationFrame');
         const performUpdate = sinon.spy(widget, 'performUpdate');

         widget.requestUpdate();
         sinon.assert.calledOnce(iframeRafStub);
         sinon.assert.notCalled(mainRafSpy);

         iframeWindow.dispatchEvent(new Event('pagehide'));

         await Widget.allUpdatesComplete;

         sinon.assert.calledOnce(performUpdate);
         sinon.assert.calledOnceWithExactly(iframeCancelSpy, 1);
         sinon.assert.calledOnce(mainRafSpy);
       });
  });

  describe('updateComplete', () => {
    it('resolves to `true` when there\'s no pending update', async () => {
      const widget = new Widget();

      await widget.updateComplete;
    });

    it('resolves to `true` when update cycles ends without scheduling another update', async () => {
      const widget = new Widget();

      widget.requestUpdate();

      await widget.updateComplete;
    });

    it('resolves when another update is requested during an update cycle', async () => {
      const widget = new Widget();
      sinon.stub(widget, 'performUpdate').onFirstCall().callsFake(widget.requestUpdate.bind(widget));

      widget.requestUpdate();

      await widget.updateComplete;
      await widget.updateComplete;
    });

    it('yields the same promise for the same update cycle', async () => {
      const widget = new Widget();

      widget.requestUpdate();
      const updateComplete = widget.updateComplete;
      widget.requestUpdate();

      assert.strictEqual(updateComplete, widget.updateComplete);
      await widget.updateComplete;
    });

    it('yields a new promise for each update cycle', async () => {
      const widget = new Widget();

      widget.requestUpdate();
      const updateComplete = widget.updateComplete;
      await updateComplete;
      widget.requestUpdate();

      assert.notStrictEqual(updateComplete, widget.updateComplete);
      await widget.updateComplete;
    });

    it('resolves when performUpdate throws an error', async () => {
      const widget = new (class extends Widget {
        override async performUpdate(): Promise<void> {
          throw new DOMException('AbortError', 'AbortError');
        }
      })();

      // Prevent the test from failing due to the unhandled rejection
      const originalHandler = window.onunhandledrejection;
      window.onunhandledrejection = e => {
        if (e.reason?.name === 'AbortError') {
          e.preventDefault();
        }
      };

      try {
        widget.requestUpdate();
        // This should not hang
        await widget.updateComplete;
      } finally {
        window.onunhandledrejection = originalHandler;
      }
    });
  });

  describe('focus', () => {
    it('does nothing if the widget is not showing', () => {
      const div = document.createElement('div');
      renderElementIntoDOM(div);
      const widget = new Widget();
      const input = document.createElement('input');
      widget.setDefaultFocusedElement(input);
      widget.contentElement.appendChild(input);
      widget.markAsRoot();

      widget.focus();

      assert.notStrictEqual(document.activeElement, input);
    });

    it('gives focus to the default focused element', () => {
      const div = document.createElement('div');
      renderElementIntoDOM(div);
      const widget = new Widget();
      const input = document.createElement('input');
      widget.setDefaultFocusedElement(input);
      widget.contentElement.appendChild(input);
      widget.markAsRoot();
      widget.show(div);

      widget.focus();

      assert.strictEqual(document.activeElement, input);
    });

    it('gives focus to the default focused child widget', () => {
      const div = document.createElement('div');
      renderElementIntoDOM(div);
      const parent = new Widget();
      const child = new Widget();
      child.show(parent.contentElement);
      const input = document.createElement('input');
      child.setDefaultFocusedElement(input);
      child.contentElement.appendChild(input);
      parent.setDefaultFocusedChild(child);
      parent.markAsRoot();
      parent.show(div);
      child.show(parent.contentElement);

      parent.focus();

      assert.strictEqual(document.activeElement, input);
    });

    it('gives focus to the first visible child if no default is set', () => {
      const div = document.createElement('div');
      renderElementIntoDOM(div);
      const parent = new Widget();
      const child1 = new Widget();
      const input1 = document.createElement('input');
      child1.setDefaultFocusedElement(input1);
      child1.contentElement.appendChild(input1);
      const child2 = new Widget();
      const input2 = document.createElement('input');
      child2.setDefaultFocusedElement(input2);
      child2.contentElement.appendChild(input2);
      parent.markAsRoot();
      parent.show(div);
      child1.show(parent.contentElement);
      child2.show(parent.contentElement);

      parent.focus();

      assert.strictEqual(document.activeElement, input1);
    });

    it('gives focus to its own element with an autofocus attribute', () => {
      const div = document.createElement('div');
      renderElementIntoDOM(div);
      const parent = new Widget();
      const parentInput = document.createElement('input');
      parentInput.setAttribute('autofocus', '');
      parent.contentElement.appendChild(parentInput);

      const child = new Widget();
      const childInput = document.createElement('input');
      child.setDefaultFocusedElement(childInput);
      child.contentElement.appendChild(childInput);

      parent.markAsRoot();
      parent.show(div);
      child.show(parent.contentElement);

      parent.focus();

      // parent.getDefaultFocusedElement() should find parentInput and focus it,
      // ignoring the child.
      assert.strictEqual(document.activeElement, parentInput);
    });

    it('does not directly focus an autofocus element in a child widget', () => {
      const div = document.createElement('div');
      renderElementIntoDOM(div);
      const parent = new Widget();
      const child1 = new Widget();
      const child1Input = document.createElement('input');
      child1.setDefaultFocusedElement(child1Input);
      child1.contentElement.appendChild(child1Input);

      const child2 = new Widget();
      const child2Input = document.createElement('input');
      child2.contentElement.appendChild(child2Input);

      parent.markAsRoot();
      parent.show(div);
      child1.show(parent.contentElement);
      child2.show(parent.contentElement);

      parent.focus();

      // parent.getDefaultFocusedElement() should be null because child2's autofocus
      // is not its own. Then it should focus the first child (child1).
      // child1 will then focus its default element.
      assert.strictEqual(document.activeElement, child1Input);
    });

    it('should remember focus correctly on widgets.', () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      const outerInput = document.createElement('input');
      outerInput.id = 'Outer';
      const input1 = document.createElement('input');
      input1.id = 'Input1';
      const input2 = document.createElement('input');
      input2.id = 'Input2';
      const input3 = document.createElement('input');
      input3.id = 'Input3';
      const input4 = document.createElement('input');
      input4.id = 'Input4';

      container.appendChild(outerInput);

      const mainWidget = new Widget();
      mainWidget.markAsRoot();
      mainWidget.show(container);

      const widget1 = new Widget();
      widget1.show(mainWidget.element);
      widget1.element.appendChild(input1);
      widget1.setDefaultFocusedElement(input1);

      const widget2 = new Widget();
      widget2.show(mainWidget.element);
      widget2.element.appendChild(input2);
      widget2.setDefaultFocusedElement(input2);

      outerInput.focus();
      checkFocus(outerInput.id);

      widget1.focus();
      checkFocus(input1.id);

      input2.focus();
      checkFocus(input2.id);

      outerInput.focus();
      checkFocus(outerInput.id);

      mainWidget.focus();
      checkFocus(input2.id);

      outerInput.focus();
      checkFocus(outerInput.id);

      widget2.hideWidget();
      mainWidget.focus();
      checkFocus(input1.id);

      const splitWidget = new UI.SplitWidget.SplitWidget(false, false);
      splitWidget.show(mainWidget.element);

      const widget3 = new Widget();
      widget3.element.appendChild(input3);
      widget3.setDefaultFocusedElement(input3);
      splitWidget.setSidebarWidget(widget3);

      const widget4 = new Widget();
      widget4.element.appendChild(input4);
      widget4.setDefaultFocusedElement(input4);
      splitWidget.setMainWidget(widget4);
      splitWidget.setDefaultFocusedChild(widget4);

      splitWidget.focus();
      checkFocus(input4.id);

      widget3.focus();
      checkFocus(input3.id);

      mainWidget.focus();
      checkFocus(input3.id);

      container.remove();
    });

    it('gives focus an autofocus element of a child widget', () => {
      const parent = new Widget();
      const child1 = new Widget();
      const child1Input = document.createElement('input');
      child1.setDefaultFocusedElement(child1Input);
      child1.contentElement.appendChild(child1Input);

      const child2 = new Widget();
      child2.element.setAttribute('autofocus', '');
      child2.element.tabIndex = 0;

      renderElementIntoDOM(parent);
      child1.show(parent.contentElement);
      child2.show(parent.contentElement);

      parent.focus();

      assert.strictEqual(document.activeElement, child2.element);
    });

    it('does not recursively call focus when the widget element has autofocus', () => {
      class FocusableWidget extends UI.Widget.Widget {
        override performUpdate(): void {
          // no-op
        }
      }

      const container = document.createElement('div');
      renderElementIntoDOM(container);
      Lit.render(
          html`<devtools-widget autofocus tabindex="-1" ${UI.Widget.widget(FocusableWidget)}></devtools-widget>`,
          container);

      const widgetElement = container.querySelector('devtools-widget') as UI.Widget.WidgetElement<FocusableWidget>;

      const widget = widgetElement.getWidget();
      assert.exists(widget);

      widget!.focus();

      assert.strictEqual(document.activeElement, widgetElement);
    });
  });

  describe('WidgetDirective', () => {
    let attachedCount = 0;
    let detachedCount = 0;
    let onDetachCount = 0;
    let fooSetterCount = 0;
    let barSetterCount = 0;

    class TestWidget extends UI.Widget.Widget {
      params?: {foo: string};

      override wasShown(): void {
        super.wasShown();
        attachedCount++;
      }

      override wasHidden(): void {
        detachedCount++;
      }

      override onDetach(): void {
        onDetachCount++;
      }

      set foo(_value: string) {
        fooSetterCount++;
      }

      set bar(_value: string) {
        barSetterCount++;
      }
    }

    beforeEach(() => {
      attachedCount = 0;
      detachedCount = 0;
      onDetachCount = 0;
      fooSetterCount = 0;
      barSetterCount = 0;
    });

    it('creates a new Widget when the widget class changes in a ternary operator', () => {
      class WidgetA extends UI.Widget.Widget {}
      class WidgetB extends UI.Widget.Widget {}

      const container = document.createElement('div');
      renderElementIntoDOM(container);

      const renderTernary = (condition: boolean) =>
          Lit.render(html`${condition ? UI.Widget.widget(WidgetA) : UI.Widget.widget(WidgetB)}`, container);

      renderTernary(true);
      const widgetElement1 = container.querySelector('devtools-widget') as UI.Widget.WidgetElement<WidgetA>;
      const widget1 = widgetElement1.getWidget();
      assert.instanceOf(widget1, WidgetA);

      renderTernary(false);
      const widgetElement2 = container.querySelector('devtools-widget') as UI.Widget.WidgetElement<WidgetB>;
      const widget2 = widgetElement2.getWidget();
      assert.instanceOf(widget2, WidgetB);
      assert.notStrictEqual(widgetElement1, widgetElement2);
    });

    it('instantiates widget on a child directive', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      Lit.render(html`${UI.Widget.widget(TestWidget)}`, container);

      assert.strictEqual(attachedCount, 1);
      const widget = UI.Widget.Widget.get(container.firstElementChild!);
      assert.instanceOf(widget, TestWidget);
    });

    it('instantiates widget on an element directive', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      Lit.render(html`<devtools-widget ${UI.Widget.widget(TestWidget)}></devtools-widget>`, container);

      assert.strictEqual(attachedCount, 1);
      const devtoolsWidget = container.querySelector('devtools-widget');
      assert.exists(devtoolsWidget);
      const widget = UI.Widget.Widget.get(devtoolsWidget!);
      assert.instanceOf(widget, TestWidget);
    });

    it('passes and updates widget parameters', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      Lit.render(
          html`<devtools-widget ${UI.Widget.widget(TestWidget, {params: {foo: 'bar'}})}></devtools-widget>`, container);

      const devtoolsWidget = container.querySelector('devtools-widget');
      assert.exists(devtoolsWidget);
      const widget = UI.Widget.Widget.get(devtoolsWidget!) as TestWidget;
      assert.deepEqual(widget.params, {foo: 'bar'});

      Lit.render(
          html`<devtools-widget ${UI.Widget.widget(TestWidget, {params: {foo: 'baz'}})}></devtools-widget>`, container);

      const devtoolsWidget2 = container.querySelector('devtools-widget');
      const widget2 = UI.Widget.Widget.get(devtoolsWidget2!) as TestWidget;
      assert.deepEqual(widget2.params, {foo: 'baz'});
    });

    it('detaches the widget when the Lit template re-renders and removes it', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      Lit.render(html`<devtools-widget ${UI.Widget.widget(TestWidget)}></devtools-widget>`, container);
      assert.strictEqual(attachedCount, 1);
      assert.strictEqual(detachedCount, 0);
      assert.strictEqual(onDetachCount, 0);

      const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
      Lit.render(html`<div></div>`, container);
      clock.tick(0);
      clock.restore();
      assert.strictEqual(detachedCount, 1);
      assert.strictEqual(onDetachCount, 1, 'expected onDetach() to be called when Lit removes the widget element');
    });

    it('only calls setters for changed widget parameters', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      const renderWidget = (foo: string, bar: string) => {
        Lit.render(html`<devtools-widget ${UI.Widget.widget(TestWidget, {foo, bar})}></devtools-widget>`, container);
      };

      renderWidget('1', '1');

      assert.strictEqual(fooSetterCount, 1, 'fooSetterCount 1st');
      assert.strictEqual(barSetterCount, 1, 'barSetterCount 1st');

      renderWidget('2', '1');

      assert.strictEqual(fooSetterCount, 2, 'fooSetterCount 2nd');
    });

    it('removes the element from the DOM when the widget itself is detached', () => {
      const parent = renderElementIntoDOM(new UI.Widget.Widget());
      Lit.render(html`<devtools-widget ${UI.Widget.widget(TestWidget)}></devtools-widget>`, parent.contentElement);
      const element = parent.contentElement.querySelector('devtools-widget');
      assert.exists(element);
      const child = UI.Widget.Widget.get(element);
      assert.instanceOf(child, TestWidget);

      child.detach();

      assert.isNull(child.parentWidget());
      assert.isFalse(element.isConnected);
    });

    it('keeps the element in the DOM when the parent widget detaches its child widgets', () => {
      const parent = renderElementIntoDOM(new UI.Widget.Widget());
      const renderChild = () => {
        Lit.render(html`<devtools-widget ${UI.Widget.widget(TestWidget)}></devtools-widget>`, parent.contentElement);
      };
      renderChild();
      const element = parent.contentElement.querySelector('devtools-widget');
      assert.exists(element);
      const child = UI.Widget.Widget.get(element);
      assert.instanceOf(child, TestWidget);
      assert.strictEqual(child.parentWidget(), parent);

      parent.detachChildWidgets();

      assert.isNull(child.parentWidget());
      assert.strictEqual(element.parentElement, parent.contentElement);
      assert.strictEqual(detachedCount, 1);
      assert.isFalse(parent.shouldHideOnDetach());

      renderChild();
      assert.strictEqual(parent.contentElement.querySelector('devtools-widget'), element);
      assert.strictEqual(child.parentWidget(), parent);
      assert.isTrue(child.isShowing());
      assert.isFalse(element.classList.contains('hidden'));
      assert.strictEqual(attachedCount, 2);
    });

    it('shows the widget again when its detached element is connected again', () => {
      const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
      try {
        const parent = renderElementIntoDOM(new UI.Widget.Widget());
        const section = document.createElement('div');
        Lit.render(html`<devtools-widget ${UI.Widget.widget(TestWidget)}></devtools-widget>`, section);
        parent.contentElement.appendChild(section);
        const element = section.querySelector('devtools-widget');
        assert.exists(element);
        const child = UI.Widget.Widget.get(element);
        assert.instanceOf(child, TestWidget);
        assert.strictEqual(attachedCount, 1);

        parent.detachChildWidgets();
        parent.contentElement.removeChildren();
        clock.tick(0);
        assert.strictEqual(element.parentElement, section);

        parent.contentElement.appendChild(section);

        assert.strictEqual(child.parentWidget(), parent);
        assert.isTrue(child.isShowing());
        assert.isFalse(element.classList.contains('hidden'));
        assert.strictEqual(attachedCount, 2);
      } finally {
        clock.restore();
      }
    });
  });

  describe('WidgetElement', () => {
    it('renders WidgetElement into DOM without a root element', async () => {
      class WidgetInstance extends UI.Widget.Widget {
        override performUpdate(): void {
          // no-op
        }
      }
      const container = document.createElement('div');
      Lit.render(html`<devtools-widget ${UI.Widget.widget(WidgetInstance)}></devtools-widget>`, container);

      const devtoolsWidget = container.firstElementChild as UI.Widget.WidgetElement<WidgetInstance>;
      assert.exists(devtoolsWidget);
      renderElementIntoDOM(devtoolsWidget);
    });
  });

  describe('WidgetDirective (non-devtools-widget elements)', () => {
    let attachedCount = 0;
    let detachedCount = 0;
    let onDetachCount = 0;
    let fooSetterCount = 0;
    let barSetterCount = 0;

    class TestWidget extends UI.Widget.Widget {
      params?: {foo: string};

      override wasShown(): void {
        super.wasShown();
        attachedCount++;
      }

      override wasHidden(): void {
        detachedCount++;
      }

      override onDetach(): void {
        onDetachCount++;
      }

      set foo(_value: string) {
        fooSetterCount++;
      }

      set bar(_value: string) {
        barSetterCount++;
      }
    }

    beforeEach(() => {
      attachedCount = 0;
      detachedCount = 0;
      onDetachCount = 0;
      fooSetterCount = 0;
      barSetterCount = 0;
    });

    it('instantiates widget on a child directive', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      Lit.render(html`${UI.Widget.widget(TestWidget)}`, container);

      assert.strictEqual(attachedCount, 1);
      const widget = UI.Widget.Widget.get(container.firstElementChild!);
      assert.instanceOf(widget, TestWidget);
    });

    it('instantiates widget on an element directive', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      Lit.render(html`<span ${UI.Widget.widget(TestWidget)}></span>`, container);

      assert.strictEqual(attachedCount, 1);
      const span = container.querySelector('span');
      assert.exists(span);
      const widget = UI.Widget.Widget.get(span!);
      assert.instanceOf(widget, TestWidget);
    });

    it('instantiates the parent widget before child widgets inside a non-devtools-widget element', () => {
      const events: string[] = [];
      class ParentVBox extends UI.Widget.VBox {
        constructor(element?: HTMLElement) {
          super(element);
          events.push('parent:construct');
        }

        override wasShown(): void {
          super.wasShown();
          events.push('parent:wasShown');
        }
      }
      class ChildWidget extends UI.Widget.Widget {
        constructor(element?: HTMLElement) {
          super(element);
          events.push('child:construct');
        }

        override wasShown(): void {
          super.wasShown();
          events.push('child:wasShown');
        }
      }

      const outer = renderElementIntoDOM(new UI.Widget.Widget());
      Lit.render(html`<div ${UI.Widget.widget(ParentVBox)}><devtools-widget ${
                     UI.Widget.widget(ChildWidget)}></devtools-widget></div>`,
                 outer.contentElement);

      const div = outer.contentElement.querySelector('div');
      assert.exists(div);
      const parentVBox = UI.Widget.Widget.get(div);
      assert.instanceOf(parentVBox, ParentVBox);
      const childElement = div.lastElementChild;
      assert.exists(childElement);
      const childWidget = UI.Widget.Widget.get(childElement);
      assert.instanceOf(childWidget, ChildWidget);

      assert.strictEqual(childWidget.parentWidget(), parentVBox);
      assert.strictEqual(parentVBox.parentWidget(), outer);
      assert.deepEqual(events, ['parent:construct', 'parent:wasShown', 'child:construct', 'child:wasShown']);
    });

    it('passes and updates widget parameters', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      Lit.render(html`<span ${UI.Widget.widget(TestWidget, {params: {foo: 'bar'}})}></span>`, container);

      const span = container.querySelector('span');
      assert.exists(span);
      const widget = UI.Widget.Widget.get(span!) as TestWidget;
      assert.deepEqual(widget.params, {foo: 'bar'});

      Lit.render(html`<span ${UI.Widget.widget(TestWidget, {params: {foo: 'baz'}})}></span>`, container);

      const span2 = container.querySelector('span');
      const widget2 = UI.Widget.Widget.get(span2!) as TestWidget;
      assert.deepEqual(widget2.params, {foo: 'baz'});
    });

    const testWidgetReuse = (template: () => Lit.TemplateResult) => async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      Lit.render(template(), container);
      assert.strictEqual(attachedCount, 1);
      assert.strictEqual(detachedCount, 0);

      Lit.render(template(), container);

      assert.strictEqual(detachedCount, 0);
      assert.strictEqual(attachedCount, 1);
    };

    it('reuses the widget if the factory reference changes at child directive',
       testWidgetReuse(() => html`${UI.Widget.widget(e => new TestWidget(e))}`));

    it('reuses the widget if the factory reference changes at <devtools-widget>',
       testWidgetReuse(() => html`<devtools-widget ${UI.Widget.widget(e => new TestWidget(e))}></devtools-widget>`));

    it('reuses the widget if the factory reference changes at <span>',
       testWidgetReuse(() => html`<span ${UI.Widget.widget(e => new TestWidget(e))}></span>`));

    it('detaches the widget when the Lit template re-renders and removes it', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      Lit.render(html`<span ${UI.Widget.widget(TestWidget)}></span>`, container);
      assert.strictEqual(attachedCount, 1);
      assert.strictEqual(detachedCount, 0);
      assert.strictEqual(onDetachCount, 0);

      const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
      Lit.render(html`<div></div>`, container);
      clock.tick(0);
      clock.restore();
      assert.strictEqual(detachedCount, 1);
      assert.strictEqual(onDetachCount, 1, 'expected onDetach() to be called when Lit removes the widget element');
    });

    it('only calls setters for changed widget parameters', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      const renderWidget = (foo: string, bar: string) => {
        Lit.render(html`<span ${UI.Widget.widget(TestWidget, {foo, bar})}></span>`, container);
      };

      renderWidget('1', '1');

      assert.strictEqual(fooSetterCount, 1, 'fooSetterCount 1st');
      assert.strictEqual(barSetterCount, 1, 'barSetterCount 1st');

      renderWidget('2', '1');

      assert.strictEqual(fooSetterCount, 2, 'fooSetterCount 2nd');
      assert.strictEqual(barSetterCount, 1, 'barSetterCount 2nd');
    });

    it('detaches the widget when an ancestor is imperatively removed from the DOM', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      // Create a legacy widget hierarchy
      const legacyParent = new UI.Widget.Widget();
      legacyParent.markAsRoot();
      legacyParent.show(container);

      // Render a lit template inside the legacy widget
      Lit.render(html`<span ${UI.Widget.widget(TestWidget)}></span>`, legacyParent.contentElement);

      assert.strictEqual(attachedCount, 1);
      assert.strictEqual(detachedCount, 0);

      // Imperatively detach the legacy parent, which removes the DOM nodes outside of Lit's knowledge
      legacyParent.detach();

      // The tracker should trigger disconnectedCallback and a setTimeout

      assert.strictEqual(detachedCount, 1);
    });

    it('does not propagate hideOnDetach to ancestor widgets across disconnect and reconnect', () => {
      const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
      try {
        const container = document.createElement('div');
        renderElementIntoDOM(container);

        const parent = new UI.Widget.Widget();
        parent.markAsRoot();
        parent.show(container);

        Lit.render(html`<devtools-widget ${UI.Widget.widget(TestWidget)}></devtools-widget>`, parent.contentElement);
        assert.strictEqual(attachedCount, 1);
        assert.isFalse(parent.shouldHideOnDetach());

        parent.detach();
        clock.tick(0);
        assert.isFalse(parent.element.isConnected);
        assert.isNotNull(parent.contentElement.querySelector('devtools-widget'));

        parent.show(container);
        assert.isTrue(parent.element.isConnected);
        assert.isFalse(parent.shouldHideOnDetach());

        parent.detach();
        assert.isFalse(parent.element.isConnected);
      } finally {
        clock.restore();
      }
    });

    it('detaches the widget in a shadow root when the owner element is removed', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      const ownerElement = document.createElement('div');
      const shadowRoot = ownerElement.attachShadow({mode: 'open'});
      container.appendChild(ownerElement);

      Lit.render(html`<span ${UI.Widget.widget(TestWidget)}></span>`, shadowRoot);

      assert.strictEqual(attachedCount, 1);
      assert.strictEqual(detachedCount, 0);

      const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
      // The owner element is removed, which removes the shadow root containing the lit template
      ownerElement.remove();

      // The tracker should trigger disconnectedCallback and a setTimeout
      clock.tick(0);
      clock.restore();

      assert.strictEqual(detachedCount, 1);

      // Remove the container before teardown.
      // Since ownerElement was removed *before* detach, decrementWidgetCounter couldn't reach `container`.
      // By resetting the container's innerHTML manually here, we prevent the removeChildren() check from failing in teardown.
      container.innerHTML = '';
      container.remove();
    });

    it('dispatches DOM events through eventMixin', async () => {
      interface EventTypes {
        'test-event': string;
      }

      const EventWidgetBase: Common.ObjectWrapper.EventMixin<EventTypes, typeof UI.Widget.Widget> =
          Common.ObjectWrapper.eventMixin(
              UI.Widget.Widget,
          );

      class EventWidget extends EventWidgetBase {
        trigger() {
          this.dispatchEventToListeners('test-event', 'payload');
        }
      }

      const container = document.createElement('div');
      renderElementIntoDOM(container);

      const stub = sinon.stub();

      Lit.render(
          html`<devtools-widget ${UI.Widget.widget(EventWidget)} @test-event=${stub}></devtools-widget>`, container);

      const widget = (container.firstElementChild as unknown as UI.Widget.WidgetElement<EventWidget>)?.getWidget();
      assert.isOk(widget);

      widget.trigger();
      sinon.assert.calledOnce(stub);
      assert.strictEqual(stub.firstCall.firstArg.detail, 'payload');
    });
  });

  describe('Shadow DOM', () => {
    it('throws error when using DocumentFragment.appendChild with a widget', () => {
      const fragment = document.createDocumentFragment();
      const widget = new Widget();
      widget.markAsRoot();
      assert.throws(
          () => fragment.appendChild(widget.element), /Attempt to modify widget with native DOM method `appendChild`/);
    });

    it('keeps child widget in the Shadow Root when using pure shadow DOM', () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      const parentWidget = new Widget<ShadowRoot>({useShadowDom: 'pure'});
      parentWidget.markAsRoot();
      parentWidget.show(container);

      const childWidget = new Widget();
      const shadowRoot = parentWidget.contentElement;
      assert.instanceOf(shadowRoot, ShadowRoot);

      childWidget.show(shadowRoot);

      assert.strictEqual(
          childWidget.element.parentNode, shadowRoot, 'Child widget should be a child of the Shadow Root');
      assert.isNull(
          childWidget.element.parentElement,
          'Child widget should have no parentElement (since it is in a Shadow Root)');
    });

    it('keeps child widget in the Shadow Root when attached via WidgetDirective', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      class ParentWidget extends Widget<ShadowRoot> {
        constructor() {
          super({useShadowDom: 'pure'});
        }
      }

      class ChildWidget extends Widget {
        constructor(element?: HTMLElement) {
          super(element);
          this.element.classList.add('child-widget');
        }

        override performUpdate(): void {
        }
      }

      const parentWidget = new ParentWidget();
      parentWidget.markAsRoot();
      parentWidget.show(container);

      const shadowRoot = parentWidget.contentElement;

      Lit.render(html`<devtools-widget ${UI.Widget.widget(ChildWidget)}></devtools-widget>`, shadowRoot);

      const childElement = shadowRoot.querySelector('devtools-widget');
      assert.exists(childElement, 'Child widget element should exist in the Shadow Root');
      assert.strictEqual(childElement?.parentNode, shadowRoot, 'Widget element should remain in the Shadow Root');
      assert.isNull(childElement?.parentElement, 'Widget element should not be moved to the host (Light DOM)');
    });
  });

  describe('Universe dependency injection', () => {
    it('passes injected dependencies to child widgets instantiated via RootView when static INJECT is defined', () => {
      let passedTargetManager: SDK.TargetManager.TargetManager|null = null;
      let passedSettings: Common.Settings.Settings|null = null;

      class ChildWidget extends Widget {
        static override readonly INJECT = [SDK.TargetManager.TargetManager, Common.Settings.Settings] as const;

        constructor(element: HTMLElement, [targetManager, settings]: UI.Widget.WidgetDependencies<typeof ChildWidget>) {
          super(element);
          passedTargetManager = targetManager;
          passedSettings = settings;
        }
      }

      const testUniverse = new TestUniverse();
      const rootView = new UI.RootView.RootView(testUniverse);
      const container = document.createElement('div');
      renderElementIntoDOM(container);
      rootView.attachToDocument(document);

      const childElement = document.createElement('devtools-widget');
      UI.Widget.registerWidgetConfig(childElement, UI.Widget.widgetConfig(ChildWidget));
      rootView.element.appendChild(childElement);

      assert.strictEqual(passedTargetManager, testUniverse.targetManager);
      assert.strictEqual(passedSettings, testUniverse.settings);
      rootView.detach();
    });

    it('automatically resolves dependencies via TestUniverse when rendered into DOM', () => {
      let passedTargetManager: SDK.TargetManager.TargetManager|null = null;

      class ChildWidget extends Widget {
        static override readonly INJECT = [SDK.TargetManager.TargetManager] as const;

        constructor(element: HTMLElement, [targetManager]: UI.Widget.WidgetDependencies<typeof ChildWidget>) {
          super(element);
          passedTargetManager = targetManager;
        }
      }

      const container = document.createElement('div');
      renderElementIntoDOM(container);

      const childElement = document.createElement('devtools-widget');
      UI.Widget.registerWidgetConfig(childElement, UI.Widget.widgetConfig(ChildWidget));
      container.appendChild(childElement);

      assert.exists(passedTargetManager);
    });

    it('allows tests to override Universe via setTestUniverseForWidgets for static INJECT', () => {
      let passedTargetManager: SDK.TargetManager.TargetManager|null = null;

      class ChildWidget extends Widget {
        static override readonly INJECT = [SDK.TargetManager.TargetManager] as const;

        constructor(element: HTMLElement, [targetManager]: UI.Widget.WidgetDependencies<typeof ChildWidget>) {
          super(element);
          passedTargetManager = targetManager;
        }
      }

      const customUniverse = new TestUniverse();
      setTestUniverseForWidgets(customUniverse);

      const container = document.createElement('div');
      renderElementIntoDOM(container);

      const childElement = document.createElement('devtools-widget');
      UI.Widget.registerWidgetConfig(childElement, UI.Widget.widgetConfig(ChildWidget));
      container.appendChild(childElement);

      assert.strictEqual(passedTargetManager, customUniverse.targetManager);
    });

    it('does not pass dependencies to constructor when static INJECT is empty array by default', () => {
      let passedSecondArg: unknown = 'sentinel';

      class DefaultWidget extends Widget {
        constructor(element: HTMLElement, secondArg?: unknown) {
          super(element);
          passedSecondArg = secondArg;
        }
      }

      assert.deepEqual(Widget.INJECT, []);
      assert.deepEqual(DefaultWidget.INJECT, []);

      const container = document.createElement('div');
      renderElementIntoDOM(container);

      const childElement = document.createElement('devtools-widget');
      UI.Widget.registerWidgetConfig(childElement, UI.Widget.widgetConfig(DefaultWidget));
      container.appendChild(childElement);

      assert.isUndefined(passedSecondArg);
    });

    it('throws an error if widget requests dependencies via INJECT but no Universe is found', () => {
      class DependentWidget extends Widget {
        static override readonly INJECT = [SDK.TargetManager.TargetManager] as const;

        constructor(element: HTMLElement, _deps: UI.Widget.WidgetDependencies<typeof DependentWidget>) {
          super(element);
        }
      }

      const childElement = document.createElement('div');
      const config = UI.Widget.widgetConfig(DependentWidget);

      assert.throws(() => {
        UI.Widget.instantiateWidget(childElement, config);
      }, /No Universe found for widget DependentWidget requesting dependencies via INJECT\./);
    });
  });

  describe('isHidden', () => {
    it('returns the opposite of isShowing across show, hide, and detach', () => {
      const widget = new Widget();

      assert.isTrue(widget.isHidden());
      assert.isFalse(widget.isShowing());

      renderElementIntoDOM(widget);
      assert.isFalse(widget.isHidden());
      assert.isTrue(widget.isShowing());

      widget.hideWidget();
      assert.isTrue(widget.isHidden());
      assert.isFalse(widget.isShowing());

      widget.showWidget();
      assert.isFalse(widget.isHidden());
      assert.isTrue(widget.isShowing());

      widget.detach();
      assert.isTrue(widget.isHidden());
      assert.isFalse(widget.isShowing());
    });
  });

  describe('disposable lifecycle management', () => {
    it('disposes mount-scoped disposables on hide/detach and prevents duplicate listeners across panel switches',
       () => {
         const emitter = new Common.ObjectWrapper.ObjectWrapper<{ping: void}>();
         const mountPingStub = sinon.stub();
         const mountCleanupStub = sinon.stub();

         class SubscribingWidget extends Widget {
           override wasShown(): void {
             super.wasShown();
             this.registerMountDisposable(emitter.addEventListener('ping', mountPingStub));
             this.registerMountDeferred(mountCleanupStub);
           }
         }

         const widget = new SubscribingWidget();

         // First show: registers 1 mount listener.
         renderElementIntoDOM(widget);
         assert.isTrue(emitter.hasEventListeners('ping'));
         emitter.dispatchEventToListeners('ping');
         sinon.assert.calledOnce(mountPingStub);

         // Hide widget (simulating panel switch away): mount disposables disposed.
         widget.hideWidget();
         assert.isFalse(emitter.hasEventListeners('ping'));
         sinon.assert.calledOnce(mountCleanupStub);
         emitter.dispatchEventToListeners('ping');
         sinon.assert.calledOnce(mountPingStub);

         // Re-show widget (simulating panel switch back): registers exactly 1 fresh mount listener (no duplicates).
         widget.showWidget();
         assert.isTrue(emitter.hasEventListeners('ping'));
         emitter.dispatchEventToListeners('ping');
         sinon.assert.calledTwice(mountPingStub);

         // Detach widget: mount disposables disposed again.
         widget.detach();
         assert.isFalse(emitter.hasEventListeners('ping'));
         sinon.assert.calledTwice(mountCleanupStub);
       });

    it('throws when registerMountDisposable or registerMountDeferred is called while the widget is not showing', () => {
      const emitter = new Common.ObjectWrapper.ObjectWrapper<{ping: void}>();

      class InvalidWidget extends Widget {
        registerDisposableNow(): void {
          this.registerMountDisposable(emitter.addEventListener('ping', () => {}));
        }

        registerDeferredNow(): void {
          this.registerMountDeferred(() => {});
        }
      }

      const widget = new InvalidWidget();
      assert.throws(() => widget.registerDisposableNow(),
                    /registerMountDisposable\(\) must only be called while the widget is showing/);
      assert.throws(() => widget.registerDeferredNow(),
                    /registerMountDeferred\(\) must only be called while the widget is showing/);

      renderElementIntoDOM(widget);
      widget.hideWidget();
      assert.throws(() => widget.registerDisposableNow(),
                    /registerMountDisposable\(\) must only be called while the widget is showing/);
      assert.throws(() => widget.registerDeferredNow(),
                    /registerMountDeferred\(\) must only be called while the widget is showing/);
      widget.detach();
    });

    it('disposes mount disposables even if wasHidden() throws', () => {
      const mountCleanup = sinon.stub();

      class ThrowingWasHiddenWidget extends Widget {
        override wasShown(): void {
          super.wasShown();
          this.registerMountDeferred(mountCleanup);
        }

        override wasHidden(): void {
          throw new Error('wasHidden failed');
        }
      }

      const widget = new ThrowingWasHiddenWidget();
      renderElementIntoDOM(widget);

      assert.throws(() => widget.hideWidget(), /wasHidden failed/);
      sinon.assert.calledOnce(mountCleanup);
      widget.detach();
    });

    it('disposes sibling and parent mount disposables when a child throws during hide or detach', () => {
      const parentMountCleanup = sinon.stub();
      const throwingChildMountCleanup = sinon.stub();
      const siblingMountCleanup = sinon.stub();

      class ParentWidget extends Widget {
        override wasShown(): void {
          super.wasShown();
          this.registerMountDeferred(parentMountCleanup);
        }
      }

      class ThrowingChildWidget extends Widget {
        override wasShown(): void {
          super.wasShown();
          this.registerMountDeferred(throwingChildMountCleanup);
        }

        override wasHidden(): void {
          throw new Error('child wasHidden failed');
        }
      }

      class SiblingChildWidget extends Widget {
        override wasShown(): void {
          super.wasShown();
          this.registerMountDeferred(siblingMountCleanup);
        }
      }

      const parent = new ParentWidget();
      renderElementIntoDOM(parent);

      const throwingChild = new ThrowingChildWidget();
      throwingChild.show(parent.contentElement);

      const siblingChild = new SiblingChildWidget();
      siblingChild.show(parent.contentElement);

      // Hide: child throws in wasHidden(), but its own, its sibling's, and the parent's mount disposables all run.
      assert.throws(() => parent.hideWidget(), /child wasHidden failed/);
      sinon.assert.calledOnce(throwingChildMountCleanup);
      sinon.assert.calledOnce(siblingMountCleanup);
      sinon.assert.calledOnce(parentMountCleanup);

      // Re-show and detach: same guarantee on detach().
      parent.showWidget();
      assert.throws(() => parent.detach(), /child wasHidden failed/);
      sinon.assert.calledTwice(throwingChildMountCleanup);
      sinon.assert.calledTwice(siblingMountCleanup);
      sinon.assert.calledTwice(parentMountCleanup);
    });

    it('disposes mount disposables when willHide() throws during detach', () => {
      const parentMountCleanup = sinon.stub();
      const childMountCleanup = sinon.stub();

      class ThrowingWillHideParent extends Widget {
        override wasShown(): void {
          super.wasShown();
          this.registerMountDeferred(parentMountCleanup);
        }

        override willHide(): void {
          super.willHide();
          throw new Error('willHide failed');
        }
      }

      class ChildWidget extends Widget {
        override wasShown(): void {
          super.wasShown();
          this.registerMountDeferred(childMountCleanup);
        }
      }

      const parent = new ThrowingWillHideParent();
      renderElementIntoDOM(parent);
      const child = new ChildWidget();
      child.show(parent.contentElement);

      assert.throws(() => parent.detach(), /willHide failed/);
      sinon.assert.calledOnce(parentMountCleanup);
      sinon.assert.calledOnce(childMountCleanup);
    });

    it('chains errors into a SuppressedError when both wasHidden() and a mount disposer throw', () => {
      const wasHiddenError = new Error('wasHidden failed');
      const disposerError = new Error('mount disposer failed');

      class DoubleThrowingWidget extends Widget {
        override wasShown(): void {
          super.wasShown();
          this.registerMountDeferred(() => {
            throw disposerError;
          });
        }

        override wasHidden(): void {
          throw wasHiddenError;
        }
      }

      const widget = new DoubleThrowingWidget();
      renderElementIntoDOM(widget);

      let caught: unknown;
      try {
        widget.hideWidget();
      } catch (error) {
        caught = error;
      }

      assert.instanceOf(caught, SuppressedError);
      assert.strictEqual((caught as SuppressedError).suppressed, wasHiddenError);
      assert.strictEqual((caught as SuppressedError).error, disposerError);
      widget.detach();
    });

    it('keeps fresh mount disposables if a mount disposer re-entrantly calls showWidget()', () => {
      const cleanupStubs: sinon.SinonStub[] = [];
      let shouldReenter = true;

      class ReentrantWidget extends Widget {
        override wasShown(): void {
          super.wasShown();
          const cleanupStub = sinon.stub();
          cleanupStubs.push(cleanupStub);
          this.registerMountDeferred(cleanupStub);
          this.registerMountDeferred(() => {
            if (shouldReenter) {
              shouldReenter = false;
              this.showWidget();
            }
          });
        }
      }

      const widget = new ReentrantWidget();
      renderElementIntoDOM(widget);
      assert.lengthOf(cleanupStubs, 1);

      // Hiding triggers the mount disposer which re-shows the widget; the old cleanup runs,
      // while the fresh cleanup registered during re-show must remain undisposed.
      widget.hideWidget();
      assert.isTrue(widget.isShowing());
      assert.lengthOf(cleanupStubs, 2);
      sinon.assert.calledOnce(cleanupStubs[0]);
      sinon.assert.notCalled(cleanupStubs[1]);

      // A second hide now cleanly disposes the fresh mount stack.
      widget.hideWidget();
      assert.isFalse(widget.isShowing());
      sinon.assert.calledOnce(cleanupStubs[0]);
      sinon.assert.calledOnce(cleanupStubs[1]);
      widget.detach();
    });

    it('disposes mount disposables on detach when setHideOnDetach() is enabled', () => {
      const emitter = new Common.ObjectWrapper.ObjectWrapper<{ping: void}>();
      const pingStub = sinon.stub();

      class HideOnDetachWidget extends Widget {
        constructor() {
          super();
          this.setHideOnDetach();
        }

        override wasShown(): void {
          super.wasShown();
          this.registerMountDisposable(emitter.addEventListener('ping', pingStub));
        }
      }

      const container = document.createElement('div');
      renderElementIntoDOM(container);
      const widget = new HideOnDetachWidget();
      widget.markAsRoot();
      widget.show(container);
      assert.isTrue(emitter.hasEventListeners('ping'));

      // Detach keeps the element in the DOM due to hideOnDetach, but must still dispose mount disposables.
      widget.detach();
      assert.isTrue(widget.element.isConnected);
      assert.isFalse(emitter.hasEventListeners('ping'));

      // Re-showing registers a fresh listener without duplicates.
      widget.show(container);
      assert.isTrue(emitter.hasEventListeners('ping'));
      emitter.dispatchEventToListeners('ping');
      sinon.assert.calledOnce(pingStub);

      widget.detach(/* overrideHideOnDetach= */ true);
      assert.isFalse(emitter.hasEventListeners('ping'));
    });

    it('disposes and re-registers mount disposables across TabbedPane tab switches and tab close', () => {
      const emitter = new Common.ObjectWrapper.ObjectWrapper<{ping: void}>();
      const tab1PingStub = sinon.stub();
      const tab2PingStub = sinon.stub();

      class TabWidget extends Widget {
        readonly #stub: sinon.SinonStub;

        constructor(stub: sinon.SinonStub) {
          super();
          this.#stub = stub;
        }

        override wasShown(): void {
          super.wasShown();
          this.registerMountDisposable(emitter.addEventListener('ping', this.#stub));
        }
      }

      const tabbedPane = new UI.TabbedPane.TabbedPane();
      renderElementIntoDOM(tabbedPane);

      const tab1 = new TabWidget(tab1PingStub);
      const tab2 = new TabWidget(tab2PingStub);
      tabbedPane.appendTab('tab1', 'Tab 1', tab1);
      tabbedPane.appendTab('tab2', 'Tab 2', tab2);
      tabbedPane.selectTab('tab1');

      emitter.dispatchEventToListeners('ping');
      sinon.assert.calledOnce(tab1PingStub);
      sinon.assert.notCalled(tab2PingStub);

      // Switch to tab2: tab1 mount disposable is disposed, tab2 registers its listener.
      tabbedPane.selectTab('tab2');
      emitter.dispatchEventToListeners('ping');
      sinon.assert.calledOnce(tab1PingStub);
      sinon.assert.calledOnce(tab2PingStub);

      // Switch back to tab1: tab2 disposed, tab1 gets a single fresh listener.
      tabbedPane.selectTab('tab1');
      emitter.dispatchEventToListeners('ping');
      sinon.assert.calledTwice(tab1PingStub);
      sinon.assert.calledOnce(tab2PingStub);

      // Close tab1: tab1's mount disposable is disposed and tab2 is automatically selected.
      tabbedPane.closeTab('tab1');
      emitter.dispatchEventToListeners('ping');
      sinon.assert.calledTwice(tab1PingStub);
      sinon.assert.calledTwice(tab2PingStub);

      // Close tab2: all mount disposables are disposed.
      tabbedPane.closeTab('tab2');
      assert.isFalse(emitter.hasEventListeners('ping'));
      tabbedPane.detach();
    });

    it('disposes and re-registers mount disposables across SplitWidget sidebar hide and show', () => {
      const emitter = new Common.ObjectWrapper.ObjectWrapper<{ping: void}>();
      const sidebarPingStub = sinon.stub();

      class SidebarWidget extends Widget {
        override wasShown(): void {
          super.wasShown();
          this.registerMountDisposable(emitter.addEventListener('ping', sidebarPingStub));
        }
      }

      const splitWidget = new UI.SplitWidget.SplitWidget(true, false);
      splitWidget.setMainWidget(new Widget());
      splitWidget.setSidebarWidget(new SidebarWidget());
      renderElementIntoDOM(splitWidget);

      assert.isTrue(emitter.hasEventListeners('ping'));
      emitter.dispatchEventToListeners('ping');
      sinon.assert.calledOnce(sidebarPingStub);

      splitWidget.hideSidebar();
      assert.isFalse(emitter.hasEventListeners('ping'));

      splitWidget.showBoth();
      assert.isTrue(emitter.hasEventListeners('ping'));
      emitter.dispatchEventToListeners('ping');
      sinon.assert.calledTwice(sidebarPingStub);

      splitWidget.detach();
      assert.isFalse(emitter.hasEventListeners('ping'));
    });

    it('disposes and re-registers mount disposables on a Lit <devtools-widget> across parent detach and reconnect',
       () => {
         const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
         const emitter = new Common.ObjectWrapper.ObjectWrapper<{ping: void}>();
         const pingStub = sinon.stub();

         class LitChildWidget extends Widget {
           override wasShown(): void {
             super.wasShown();
             this.registerMountDisposable(emitter.addEventListener('ping', pingStub));
           }
         }

         const container = document.createElement('div');
         renderElementIntoDOM(container);

         const parent = new Widget();
         parent.markAsRoot();
         parent.show(container);

         Lit.render(html`<devtools-widget ${UI.Widget.widget(LitChildWidget)}></devtools-widget>`,
                    parent.contentElement);
         assert.isTrue(emitter.hasEventListeners('ping'));
         emitter.dispatchEventToListeners('ping');
         sinon.assert.calledOnce(pingStub);

         // Detach parent and flush WidgetElement's 0ms disconnect timer.
         parent.detach();
         clock.tick(0);
         assert.isFalse(emitter.hasEventListeners('ping'));

         // Re-show parent: Lit child reconnects and registers exactly 1 fresh listener.
         parent.show(container);
         assert.isTrue(emitter.hasEventListeners('ping'));
         emitter.dispatchEventToListeners('ping');
         sinon.assert.calledTwice(pingStub);

         parent.detach();
         clock.tick(0);
         assert.isFalse(emitter.hasEventListeners('ping'));
       });

    it('avoids unnecessary DisposableStack allocations for lazy init, leaf widgets, and hidden parents', () => {
      const stackSpy = sinon.spy(globalThis, 'DisposableStack');

      // Construction does not eagerly allocate a DisposableStack.
      const parent = new Widget();
      const children = Array.from({length: 5}, () => new Widget());
      sinon.assert.notCalled(stackSpy);

      renderElementIntoDOM(parent);
      for (const child of children) {
        child.show(parent.contentElement);
      }
      sinon.assert.notCalled(stackSpy);

      // Hiding a parent with 5 leaf children (no mount disposables) allocates only 2 stacks:
      // 1 in #hideWidget() + 1 in parent.processWasHidden(), and 0 for the 5 leaf children.
      parent.hideWidget();
      sinon.assert.calledTwice(stackSpy);

      // Detaching or hiding a child inside an already-hidden parent allocates 0 stacks.
      stackSpy.resetHistory();
      children[0].hideWidget();
      children[1].detach();
      parent.detach();
      sinon.assert.notCalled(stackSpy);

      // Lazily allocates 1 stack on first mount registration, not on subsequent registrations.
      class MountSubscribingWidget extends Widget {
        override wasShown(): void {
          super.wasShown();
          this.registerMountDeferred(() => {});
          this.registerMountDeferred(() => {});
        }
      }

      const subscribingWidget = new MountSubscribingWidget();
      sinon.assert.notCalled(stackSpy);
      renderElementIntoDOM(subscribingWidget);
      sinon.assert.calledOnce(stackSpy);

      subscribingWidget.detach();
    });
  });
});
