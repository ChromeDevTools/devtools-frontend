// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import sinon from 'sinon';

import {assertScreenshot, doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import type * as Buttons from '../../ui/components/buttons/buttons.js';
import * as Snackbars from '../../ui/components/snackbars/snackbars.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Application from './application.js';

describe('StorageItemsToolbar', () => {
  setupLocaleHooks();
  setupSettingsHooks();

  let toolbar: Application.StorageItemsToolbar.StorageItemsToolbar|null = null;
  let viewHost: UI.Widget.VBox|null = null;

  afterEach(() => {
    toolbar?.detach();
    toolbar = null;
    viewHost?.detach();
    viewHost = null;
  });

  function renderDefaultView(
      overrides?: Partial<Application.StorageItemsToolbar.ViewInput>,
      ): HTMLElement {
    viewHost = new UI.Widget.VBox();
    renderElementIntoDOM(viewHost, {includeCommonStyles: true, width: 420, height: 60});
    const input: Application.StorageItemsToolbar.ViewInput = {
      onRefresh: () => {},
      onDeleteAll: () => {},
      onClearOriginSiteData: () => {},
      onClearOptionsMenuOpen: () => {},
      onClearOptionsMenuClosed: () => {},
      onDeleteSelected: () => {},
      metadataView: new Application.Components.StorageMetadataView.StorageMetadataView(),
      onFilterChanged: () => {},
      deleteAllButtonEnabled: true,
      canClearOriginSiteData: false,
      clearOptionsMenuOpen: false,
      deleteSelectedButtonDisabled: true,
      filterItemEnabled: true,
      deleteAllButtonIconName: 'clear',
      deleteAllButtonTitle: 'Clear all',
      mainToolbarItems: [],
      ...overrides,
    };
    Application.StorageItemsToolbar.DEFAULT_VIEW(input, undefined, viewHost.contentElement);
    return viewHost.contentElement;
  }

  describe('presenter', () => {
    it('passes canClearOriginSiteData to the view and skips redundant updates', async () => {
      const view = createViewFunctionStub(Application.StorageItemsToolbar.StorageItemsToolbar);
      toolbar = new Application.StorageItemsToolbar.StorageItemsToolbar(undefined, view);
      renderElementIntoDOM(toolbar);
      toolbar.requestUpdate();
      await toolbar.updateComplete;
      assert.isFalse(view.input.canClearOriginSiteData);

      toolbar.setCanClearOriginSiteData(true);
      await toolbar.updateComplete;
      assert.isTrue(view.input.canClearOriginSiteData);

      view.resetHistory();
      toolbar.setCanClearOriginSiteData(true);
      await toolbar.updateComplete;
      sinon.assert.notCalled(view);
    });

    it('dispatches CLEAR_ORIGIN_SITE_DATA on origin clear callback', async () => {
      const view = createViewFunctionStub(Application.StorageItemsToolbar.StorageItemsToolbar);
      toolbar = new Application.StorageItemsToolbar.StorageItemsToolbar(undefined, view);
      const clearOriginSpy = sinon.spy();
      toolbar.addEventListener(Application.StorageItemsToolbar.StorageItemsToolbar.Events.CLEAR_ORIGIN_SITE_DATA,
                               clearOriginSpy);
      const announceStub = sinon.stub(UI.ARIAUtils.LiveAnnouncer, 'alert');

      renderElementIntoDOM(toolbar);
      toolbar.requestUpdate();
      await toolbar.updateComplete;
      view.input.onClearOriginSiteData();

      sinon.assert.calledOnce(clearOriginSpy);
      sinon.assert.notCalled(announceStub);
    });

    it('tracks clearOptionsMenuOpen state across open and close callbacks', async () => {
      const view = createViewFunctionStub(Application.StorageItemsToolbar.StorageItemsToolbar);
      toolbar = new Application.StorageItemsToolbar.StorageItemsToolbar(undefined, view);
      toolbar.setCanClearOriginSiteData(true);
      renderElementIntoDOM(toolbar);
      await toolbar.updateComplete;
      assert.isFalse(view.input.clearOptionsMenuOpen);

      view.input.onClearOptionsMenuOpen();
      await toolbar.updateComplete;
      assert.isTrue(view.input.clearOptionsMenuOpen);

      view.input.onClearOptionsMenuClosed();
      await toolbar.updateComplete;
      assert.isFalse(view.input.clearOptionsMenuOpen);
    });
  });

  describe('view', () => {
    it('omits the clear options menu button when origin clearing is disabled', () => {
      const container = renderDefaultView({canClearOriginSiteData: false});
      assert.isNull(container.querySelector('#storage-items-clear-options'));
    });

    it('renders the clear options menu button with accessible menu attributes when enabled', () => {
      const container = renderDefaultView({canClearOriginSiteData: true, clearOptionsMenuOpen: false});
      const menuButton = container.querySelector<Buttons.Button.Button>('#storage-items-clear-options');
      assert.exists(menuButton);
      assert.strictEqual(menuButton.accessibleLabel, 'Clear options (including all site data for origin)');
      assert.strictEqual(menuButton.title, 'Clear options (including all site data for origin)');
      assert.strictEqual(menuButton.getAttribute('aria-haspopup'), 'menu');
      assert.isFalse(menuButton.accessibleExpanded);
    });

    it('opens a menu with table clear and origin-wide clear items and notifies menu open state', () => {
      const onDeleteAll = sinon.spy();
      const onClearOriginSiteData = sinon.spy();
      const onClearOptionsMenuOpen = sinon.spy();
      const onClearOptionsMenuClosed = sinon.spy();
      const container = renderDefaultView({
        canClearOriginSiteData: true,
        onDeleteAll,
        onClearOriginSiteData,
        onClearOptionsMenuOpen,
        onClearOptionsMenuClosed,
      });
      const showStub = sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
      const menuButton = container.querySelector<HTMLElement>('#storage-items-clear-options');
      assert.exists(menuButton);

      menuButton.click();

      sinon.assert.calledOnce(onClearOptionsMenuOpen);
      sinon.assert.calledOnce(showStub);
      const contextMenu = showStub.firstCall.thisValue as UI.ContextMenu.ContextMenu;
      const items = contextMenu.defaultSection().items;
      assert.deepEqual(items.map(item => item.buildDescriptor().label),
                       ['Clear all', 'Clear all site data for origin']);

      contextMenu.invokeHandler(items[1].id());
      sinon.assert.calledOnce(onClearOriginSiteData);
      sinon.assert.notCalled(onDeleteAll);
    });

    it('keeps origin-wide clear enabled even when active-table clear is disabled', () => {
      const container = renderDefaultView({
        canClearOriginSiteData: true,
        deleteAllButtonEnabled: false,
      });
      const showStub = sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
      const menuButton = container.querySelector<HTMLElement>('#storage-items-clear-options');
      assert.exists(menuButton);
      menuButton.click();

      const contextMenu = showStub.firstCall.thisValue as UI.ContextMenu.ContextMenu;
      const [tableClear, originClear] = contextMenu.defaultSection().items.map(item => item.buildDescriptor());
      assert.isFalse(tableClear.enabled);
      assert.isTrue(originClear.enabled);
    });

    it('renders clear options menu button screenshot', async () => {
      toolbar = new Application.StorageItemsToolbar.StorageItemsToolbar();
      toolbar.setCanClearOriginSiteData(true);
      renderElementIntoDOM(toolbar, {includeCommonStyles: true, width: 420, height: 48});
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();

      await assertScreenshot('application/storage_items_toolbar_clear_options.png');
    });
  });

  describe('helpers', () => {
    it('classifies clearable and non-clearable storage keys', () => {
      const {isClearableStorageKey} = Application.StorageItemsToolbar;
      assert.isTrue(isClearableStorageKey('https://example.com/'));
      assert.isTrue(isClearableStorageKey('https://example.com/^0https://example.org'));
      assert.isFalse(isClearableStorageKey('https://example.com/^112345^267890'));
      assert.isFalse(isClearableStorageKey('data:text/html,hello'));
      assert.isFalse(isClearableStorageKey('file:///tmp/test.html'));
      assert.isFalse(isClearableStorageKey('null'));
      assert.isFalse(isClearableStorageKey(''));
      assert.isFalse(isClearableStorageKey(undefined));
    });

    it('shows the cleared site data snackbar with origin or generic fallback', () => {
      const snackbarStub = sinon.stub(Snackbars.Snackbar.Snackbar, 'show');
      Application.StorageItemsToolbar.showOriginSiteDataClearedSnackbar('https://example.com');
      Application.StorageItemsToolbar.showOriginSiteDataClearedSnackbar(null);

      sinon.assert.calledTwice(snackbarStub);
      sinon.assert.calledWithExactly(snackbarStub.firstCall, {message: 'Cleared site data for https://example.com'});
      sinon.assert.calledWithExactly(snackbarStub.secondCall, {message: 'Site data cleared'});
    });
  });
});
