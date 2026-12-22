// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import {assertScreenshot, doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {getVeHash} from '../../testing/VisualLoggingHelpers.js';
import {html, render} from '../../ui/lit/lit.js';
import * as VisualLogging from '../visual_logging/visual_logging.js';

import * as UI from './legacy.js';

describe('Dialog', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  describe('Dialog stacking', () => {
    it('should hide an existing dialog when a new one is shown without stacking', () => {
      const dialog1 = new UI.Dialog.Dialog();
      dialog1.show();
      assert.isTrue(dialog1.isShowing(), 'dialog1 should be showing');

      const dialog2 = new UI.Dialog.Dialog();
      dialog2.show();
      assert.isTrue(dialog2.isShowing(), 'dialog2 should be showing');
      assert.isFalse(dialog1.isShowing(), 'dialog1 should be hidden');
      assert.strictEqual(UI.Dialog.Dialog.getInstance(), dialog2, 'dialog2 should be the current instance');
    });

    it('should keep the first dialog visible when a second one is stacked on top', () => {
      const dialog1 = new UI.Dialog.Dialog();
      dialog1.show();
      assert.isTrue(dialog1.isShowing(), 'dialog1 should be showing');

      const dialog2 = new UI.Dialog.Dialog();
      // Show the second dialog stacked on top of the first one.
      dialog2.show(undefined, /* stack */ true);
      assert.isTrue(dialog1.isShowing(), 'dialog1 should still be showing');
      assert.isTrue(dialog2.isShowing(), 'dialog2 should be showing');
      assert.strictEqual(UI.Dialog.Dialog.getInstance(), dialog2, 'dialog2 should be the current instance');
    });

    it('should only hide the top-most dialog on an outside click when stacked', () => {
      const dialog1 = new UI.Dialog.Dialog();
      dialog1.show();

      const dialog2 = new UI.Dialog.Dialog();
      dialog2.show(undefined, /* stack */ true);

      // We are clicking on the document body, which should be considered
      // an outside click for the top-most dialog.
      dialog2.element.ownerDocument.body.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, cancelable: true}));

      assert.isFalse(dialog2.isShowing(), 'dialog2 should be hidden after outside click');
      assert.isTrue(dialog1.isShowing(), 'dialog1 should still be showing');
      assert.strictEqual(UI.Dialog.Dialog.getInstance(), dialog1, 'dialog1 should now be the current instance');
    });

    it('should only hide the top-most dialog on Escape key press when stacked', () => {
      const dialog1 = new UI.Dialog.Dialog();
      dialog1.show();

      const dialog2 = new UI.Dialog.Dialog();
      dialog2.show(undefined, /* stack */ true);

      // The keydown handler is on the document.
      dialog2.contentElement.ownerDocument.dispatchEvent(
          new KeyboardEvent('keydown', {keyCode: UI.KeyboardShortcut.Keys.Esc.code}));

      assert.isFalse(dialog2.isShowing(), 'dialog2 should be hidden after Escape key');
      assert.isTrue(dialog1.isShowing(), 'dialog1 should still be showing');
      assert.strictEqual(UI.Dialog.Dialog.getInstance(), dialog1, 'dialog1 should now be the current instance');
    });
  });

  describe('DialogWidget', () => {
    it('shows and hides the underlying dialog when open property changes', async () => {
      const widget = new UI.Dialog.DialogWidget();
      renderElementIntoDOM(widget);
      await widget.updateComplete;

      assert.isFalse(UI.Dialog.Dialog.hasInstance(), 'Underlying dialog should not be shown initially');

      widget.open = true;
      await widget.updateComplete;
      assert.isTrue(UI.Dialog.Dialog.hasInstance(), 'Underlying dialog should be shown when open is true');

      widget.open = false;
      await widget.updateComplete;
      assert.isFalse(UI.Dialog.Dialog.hasInstance(), 'Underlying dialog should be hidden when open is false');
    });

    it('updates open property and dispatches HIDDEN event via ObjectWrapper when dialog is closed', async () => {
      let hiddenDispatched = false;
      const widget = new UI.Dialog.DialogWidget();
      widget.addEventListener(UI.Dialog.Events.HIDDEN, () => {
        hiddenDispatched = true;
      });
      renderElementIntoDOM(widget);
      await widget.updateComplete;

      widget.open = true;
      await widget.updateComplete;
      assert.isTrue(UI.Dialog.Dialog.hasInstance());

      const dialogInstance = UI.Dialog.Dialog.getInstance();
      assert.exists(dialogInstance);
      dialogInstance.hide();
      await widget.updateComplete;

      assert.isFalse(widget.open, 'open property should be false when dialog is hidden');
      assert.isTrue(hiddenDispatched, 'HIDDEN event should be dispatched via ObjectWrapper on widget');
    });

    it('renders content directly into the dialog contentElement when shown', async () => {
      const widget = new UI.Dialog.DialogWidget();
      renderElementIntoDOM(widget);

      widget.content = html`<div id="test-div">hello world</div>`;
      widget.open = true;
      await widget.updateComplete;

      const dialogInstance = UI.Dialog.Dialog.getInstance();
      assert.exists(dialogInstance);
      const renderedElement = dialogInstance.contentElement.querySelector('#test-div');
      assert.exists(renderedElement);
      assert.strictEqual(renderedElement.textContent, 'hello world');
    });
  });

  describe('VisualLogging', () => {
    let container: HTMLDivElement;
    let keyboardLogThrottler: Common.Throttler.Throttler;
    let previousGlassPaneContainer: Element|undefined;
    let recordImpression: sinon.SinonStub;
    let recordKeyDown: sinon.SinonStub;

    beforeEach(async () => {
      previousGlassPaneContainer = UI.GlassPane.GlassPane.container(document);
      container = document.createElement('div');
      container.style.width = '100%';
      container.style.height = '100%';
      renderElementIntoDOM(container, {width: 600, height: 500});
      UI.GlassPane.GlassPane.setContainer(container);

      keyboardLogThrottler = new Common.Throttler.Throttler(1000000000);
      await keyboardLogThrottler.schedule(async () => {});
      recordImpression = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'recordImpression');
      recordKeyDown = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'recordKeyDown');
    });

    afterEach(async () => {
      while (UI.Dialog.Dialog.hasInstance()) {
        UI.Dialog.Dialog.getInstance()?.hide();
      }
      UI.GlassPane.GlassPane.setContainer(previousGlassPaneContainer ?? document.body);
      await VisualLogging.stopLogging();
    });

    async function showLoggedDialog(jslogContext?: string): Promise<UI.Dialog.Dialog> {
      const dialog = new UI.Dialog.Dialog(jslogContext);
      dialog.show(container);
      await VisualLogging.startLogging({
        processingThrottler: {schedule: async () => {}},
        keyboardLogThrottler,
      });
      return dialog;
    }

    function getDialogVeId(): number {
      sinon.assert.calledOnce(recordImpression);
      const impressions =
          recordImpression.firstCall.firstArg.impressions as Host.InspectorFrontendHostAPI.VisualElementImpression[];
      const dialogImpression = impressions.find(impression => impression.type === VisualLogging.VisualElements.Dialog);
      assert.exists(dialogImpression);
      return dialogImpression.id;
    }

    function createEscapeKeyDownEvent(options: KeyboardEventInit = {}): KeyboardEvent {
      return new KeyboardEvent('keydown', {
        key: 'Escape',
        code: 'Escape',
        keyCode: UI.KeyboardShortcut.Keys.Esc.code,
        bubbles: true,
        composed: true,
        ...options,
      });
    }

    it('logs Escape keydown when dismissed from inside the dialog', async () => {
      const dialog = await showLoggedDialog('test-dialog');
      const dialogVeId = getDialogVeId();

      dialog.contentElement.dispatchEvent(createEscapeKeyDownEvent());
      assert.isFalse(dialog.isShowing());

      assert.exists(keyboardLogThrottler.process);
      await keyboardLogThrottler.process();
      sinon.assert.calledOnceWithExactly(recordKeyDown, {
        veid: dialogVeId,
        context: await getVeHash('escape'),
      });
    });

    it('logs Escape keydown when dismissed with focus outside the dialog', async () => {
      const dialog = await showLoggedDialog('test-dialog');
      const dialogVeId = getDialogVeId();

      dialog.contentElement.ownerDocument.dispatchEvent(createEscapeKeyDownEvent());
      assert.isFalse(dialog.isShowing());

      assert.exists(keyboardLogThrottler.process);
      await keyboardLogThrottler.process();
      sinon.assert.calledOnceWithExactly(recordKeyDown, {
        veid: dialogVeId,
        context: await getVeHash('escape'),
      });
    });

    it('does not log Escape keydown when modifier keys are pressed', async () => {
      const dialog = await showLoggedDialog('test-dialog');

      dialog.contentElement.dispatchEvent(createEscapeKeyDownEvent({shiftKey: true}));

      assert.isTrue(dialog.isShowing());
      assert.isNull(keyboardLogThrottler.process);
      sinon.assert.notCalled(recordKeyDown);
    });

    it('does not log Escape keydown when escapeKeyCallback handles the event', async () => {
      const dialog = await showLoggedDialog('test-dialog');
      dialog.setEscapeKeyCallback(event => event.consume(true));

      dialog.contentElement.dispatchEvent(createEscapeKeyDownEvent());

      assert.isTrue(dialog.isShowing());
      assert.isNull(keyboardLogThrottler.process);
      sinon.assert.notCalled(recordKeyDown);
    });

    it('does not log Escape keydown when closeOnEscape is disabled after show', async () => {
      const dialog = await showLoggedDialog('test-dialog');
      dialog.setCloseOnEscape(false);

      dialog.contentElement.dispatchEvent(createEscapeKeyDownEvent());

      assert.isTrue(dialog.isShowing());
      assert.isNull(keyboardLogThrottler.process);
      sinon.assert.notCalled(recordKeyDown);
    });

    it('does not log Escape keydown when jslogContext is omitted', async () => {
      const dialog = await showLoggedDialog();

      dialog.contentElement.dispatchEvent(createEscapeKeyDownEvent());

      assert.isFalse(dialog.isShowing());
      assert.isNull(keyboardLogThrottler.process);
      sinon.assert.notCalled(recordKeyDown);
    });
  });

  describe('close button screenshot', () => {
    let container: HTMLDivElement;
    let previousGlassPaneContainer: Element|undefined;

    beforeEach(() => {
      previousGlassPaneContainer = UI.GlassPane.GlassPane.container(document);
      container = document.createElement('div');
      container.style.width = '100%';
      container.style.height = '100%';
      renderElementIntoDOM(container, {includeCommonStyles: true, width: 400, height: 240});
      UI.GlassPane.GlassPane.setContainer(container);
    });

    afterEach(() => {
      while (UI.Dialog.Dialog.hasInstance()) {
        UI.Dialog.Dialog.getInstance()?.hide();
      }
      UI.GlassPane.GlassPane.setContainer(previousGlassPaneContainer ?? document.body);
    });

    it('renders dialog with close button', async () => {
      const dialog = new UI.Dialog.Dialog();
      dialog.setSizeBehavior(UI.GlassPane.SizeBehavior.MEASURE_CONTENT);
      dialog.setDimmed(true);
      const content = new UI.Widget.Widget();
      render(html`<div style="padding: var(--sys-size-8);">Dialog content</div>`, content.contentElement);
      content.show(dialog.contentElement);
      dialog.addCloseButton();
      dialog.show(container);

      await doubleRaf();

      const closeButton = dialog.contentElement.querySelector('.dialog-close-button');
      assert.instanceOf(closeButton, HTMLElement);
      const styles = getComputedStyle(closeButton);
      assert.strictEqual(styles.top, '10px');
      assert.strictEqual(styles.right, '10px');

      await assertScreenshot('ui/legacy/dialog_with_close_button.png');
    });
  });
});
