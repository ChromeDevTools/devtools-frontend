// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Protocol from '../../generated/protocol.js';
import {findMenuItemWithLabel, getMenu, getMenuItemLabels} from '../../testing/ContextMenuHelpers.js';
import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';

import * as Media from './media.js';

const {PlayerMessagesView} = Media.PlayerMessagesView;

describe('PlayerMessagesView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  async function createStubbedView() {
    const view = createViewFunctionStub(PlayerMessagesView);
    const widget = new PlayerMessagesView(undefined, view);
    renderElementIntoDOM(widget);
    await view.nextInput;
    return {view, widget};
  }

  function getLevelMenuButton(widget: Media.PlayerMessagesView.PlayerMessagesView): HTMLButtonElement {
    const button = widget.contentElement.querySelector('button.toolbar-has-dropdown');
    assert.instanceOf(button, HTMLButtonElement);
    return button;
  }

  it('renders messages and errors correctly', async () => {
    const widget = new PlayerMessagesView();
    renderElementIntoDOM(widget, {includeCommonStyles: true});

    widget.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Info,
      message: 'This is an info message',
    } as Protocol.Media.PlayerMessage);

    widget.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Warning,
      message: 'This is a warning message',
    } as Protocol.Media.PlayerMessage);

    widget.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Error,
      message: 'This is an error message',
    } as Protocol.Media.PlayerMessage);

    widget.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Debug,
      message: 'This is a debug message',
    } as Protocol.Media.PlayerMessage);

    widget.addError({
      errorType: 'pipeline_error',
      code: 123,
      stack: [
        {file: 'foo.js', line: 10},
        {file: 'bar.js', line: 20},
      ],
      cause: [{
        errorType: 'inner_error',
        code: 456,
        stack: [],
        cause: [],
        data: {},
      }],
      data: {extra: 'info'},
    } as Protocol.Media.PlayerError);
    await widget.updateComplete;

    const menu = getMenu(() => getLevelMenuButton(widget).click());
    const allItem = findMenuItemWithLabel(menu.headerSection(), 'All');
    assert.isDefined(allItem);
    menu.invokeHandler(allItem.id());
    await widget.updateComplete;

    await assertScreenshot('media/PlayerMessagesView.png');
  });

  it('defaults to error, warning, and info and updates levels via presets and toggles', async () => {
    const {view, widget} = await createStubbedView();
    assert.strictEqual(view.input.levelSummaryText, 'Default');
    assert.deepEqual([...view.input.selectedLevels], [
      Protocol.Media.PlayerMessageLevel.Error,
      Protocol.Media.PlayerMessageLevel.Warning,
      Protocol.Media.PlayerMessageLevel.Info,
    ]);

    widget.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Debug,
      message: 'Debug message',
    } as Protocol.Media.PlayerMessage);
    widget.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Info,
      message: 'Info message',
    } as Protocol.Media.PlayerMessage);
    await view.nextInput;
    assert.isTrue(view.input.items[0].levelHidden);
    assert.isFalse(view.input.items[1].levelHidden);

    // Toggle info off -> Custom (error, warning)
    view.input.onToggleLevel(Protocol.Media.PlayerMessageLevel.Info);
    await view.nextInput;
    assert.strictEqual(view.input.levelSummaryText, 'Custom');
    assert.isTrue(view.input.items[1].levelHidden);

    // Toggle warning off -> single level label (Error)
    view.input.onToggleLevel(Protocol.Media.PlayerMessageLevel.Warning);
    await view.nextInput;
    assert.strictEqual(view.input.levelSummaryText, 'Error');

    // Toggle error off -> empty selection (Custom)
    view.input.onToggleLevel(Protocol.Media.PlayerMessageLevel.Error);
    await view.nextInput;
    assert.strictEqual(view.input.levelSummaryText, 'Custom');
    assert.strictEqual(view.input.selectedLevels.size, 0);

    // Toggle error back on -> single level label (Error)
    view.input.onToggleLevel(Protocol.Media.PlayerMessageLevel.Error);
    await view.nextInput;
    assert.strictEqual(view.input.levelSummaryText, 'Error');

    // All preset
    view.input.onSelectAll();
    await view.nextInput;
    assert.strictEqual(view.input.levelSummaryText, 'All');
    assert.isFalse(view.input.items[0].levelHidden);
    assert.isFalse(view.input.items[1].levelHidden);

    // Default preset
    view.input.onSelectDefault();
    await view.nextInput;
    assert.strictEqual(view.input.levelSummaryText, 'Default');
    assert.isTrue(view.input.items[0].levelHidden);
  });

  it('filters messages by filter string', async () => {
    const {view, widget} = await createStubbedView();

    widget.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Info,
      message: 'First info message about decoding',
    } as Protocol.Media.PlayerMessage);
    widget.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Error,
      message: 'Critical error message about network',
    } as Protocol.Media.PlayerMessage);
    await view.nextInput;
    assert.isFalse(view.input.items[0].textFiltered);
    assert.isFalse(view.input.items[1].textFiltered);

    view.input.onFilterChanged('decoding');
    await view.nextInput;
    assert.isFalse(view.input.items[0].textFiltered);
    assert.isTrue(view.input.items[1].textFiltered);

    const callCount = view.callCount;
    view.input.onFilterChanged('decoding');
    await widget.updateComplete;
    sinon.assert.callCount(view, callCount);

    view.input.onFilterChanged('');
    await view.nextInput;
    assert.isFalse(view.input.items[0].textFiltered);
    assert.isFalse(view.input.items[1].textFiltered);
  });

  it('filters errors by filter string including causes', async () => {
    const {view, widget} = await createStubbedView();

    widget.addError({
      errorType: 'pipeline_error',
      code: 123,
      stack: [{file: 'foo.js', line: 10}],
      cause: [
        {errorType: 'decoder_error', code: 456, stack: [], cause: [], data: {codec: 'h264'}},
        {errorType: 'render_error', code: 789, stack: [], cause: [], data: {renderer: 'somerenderer'}},
      ],
      data: {extra: 'info'},
    } as Protocol.Media.PlayerError);
    widget.addError({
      errorType: 'network_error',
      code: 404,
      stack: [],
      cause: [],
      data: {url: 'example.com'},
    } as Protocol.Media.PlayerError);
    await view.nextInput;

    for (const query of ['decoder_error', 'render_error', 'somerenderer']) {
      view.input.onFilterChanged(query);
      await view.nextInput;
      assert.isFalse(view.input.items[0].textFiltered, query);
      assert.isTrue(view.input.items[1].textFiltered, query);
    }

    view.input.onFilterChanged('404');
    await view.nextInput;
    assert.isTrue(view.input.items[0].textFiltered);
    assert.isFalse(view.input.items[1].textFiltered);

    view.input.onFilterChanged('success');
    await view.nextInput;
    assert.isTrue(view.input.items[0].textFiltered);
    assert.isTrue(view.input.items[1].textFiltered);

    view.input.onFilterChanged('');
    await view.nextInput;
    assert.isFalse(view.input.items[0].textFiltered);
    assert.isFalse(view.input.items[1].textFiltered);
  });

  describe('view', () => {
    it('wires level menu button and filter input to rendered message visibility', async () => {
      const widget = new PlayerMessagesView();
      renderElementIntoDOM(widget);

      widget.addMessage({
        level: Protocol.Media.PlayerMessageLevel.Info,
        message: 'Info decoding message',
      } as Protocol.Media.PlayerMessage);
      widget.addMessage({
        level: Protocol.Media.PlayerMessageLevel.Debug,
        message: 'Debug message',
      } as Protocol.Media.PlayerMessage);
      await widget.updateComplete;

      const messages = widget.contentElement.getElementsByClassName('media-messages-message-container');
      assert.isFalse(messages[0].classList.contains('media-messages-message-unselected'));
      assert.isTrue(messages[1].classList.contains('media-messages-message-unselected'));

      const button = getLevelMenuButton(widget);
      const initialMenu = getMenu(() => button.click());
      assert.deepEqual(getMenuItemLabels(initialMenu.headerSection()), ['Default', 'All']);
      assert.deepEqual(getMenuItemLabels(initialMenu.defaultSection()), ['Error', 'Warning', 'Info', 'Debug']);
      assert.isTrue(findMenuItemWithLabel(initialMenu.defaultSection(), 'Error')?.buildDescriptor().checked);
      assert.isTrue(findMenuItemWithLabel(initialMenu.defaultSection(), 'Warning')?.buildDescriptor().checked);
      assert.isTrue(findMenuItemWithLabel(initialMenu.defaultSection(), 'Info')?.buildDescriptor().checked);
      assert.isFalse(findMenuItemWithLabel(initialMenu.defaultSection(), 'Debug')?.buildDescriptor().checked);

      const allItem = findMenuItemWithLabel(initialMenu.headerSection(), 'All');
      assert.isDefined(allItem);
      initialMenu.invokeHandler(allItem.id());
      await widget.updateComplete;
      assert.strictEqual(button.textContent?.trim(), 'All');
      assert.strictEqual(button.title, 'All');
      assert.strictEqual(button.getAttribute('aria-label'), 'Log level: All');
      assert.isFalse(messages[1].classList.contains('media-messages-message-unselected'));

      const allMenu = getMenu(() => button.click());
      const debugItem = findMenuItemWithLabel(allMenu.defaultSection(), 'Debug');
      assert.isDefined(debugItem);
      assert.isTrue(debugItem.buildDescriptor().checked);
      allMenu.invokeHandler(debugItem.id());
      await widget.updateComplete;
      assert.strictEqual(button.textContent?.trim(), 'Default');
      assert.strictEqual(button.getAttribute('aria-label'), 'Log level: Default');
      assert.isTrue(messages[1].classList.contains('media-messages-message-unselected'));

      const updatedMenu = getMenu(() => button.click());
      assert.isFalse(findMenuItemWithLabel(updatedMenu.defaultSection(), 'Debug')?.buildDescriptor().checked);
      const errorItem = findMenuItemWithLabel(updatedMenu.defaultSection(), 'Error');
      assert.isDefined(errorItem);
      updatedMenu.invokeHandler(errorItem.id());
      await widget.updateComplete;
      assert.strictEqual(button.textContent?.trim(), 'Custom');

      const customMenu = getMenu(() => button.click());
      const defaultItem = findMenuItemWithLabel(customMenu.headerSection(), 'Default');
      assert.isDefined(defaultItem);
      customMenu.invokeHandler(defaultItem.id());
      await widget.updateComplete;
      assert.strictEqual(button.textContent?.trim(), 'Default');

      const filterInput = widget.contentElement.querySelector('devtools-toolbar-input');
      assert.instanceOf(filterInput, HTMLElement);
      filterInput.dispatchEvent(new CustomEvent('change', {detail: 'decoding'}));
      await widget.updateComplete;
      assert.isFalse(messages[0].classList.contains('media-messages-message-filtered'));
      assert.isTrue(messages[1].classList.contains('media-messages-message-filtered'));
    });
  });
});
