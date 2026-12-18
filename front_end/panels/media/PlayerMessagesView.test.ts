// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Protocol from '../../generated/protocol.js';
import {findMenuItemWithLabel, getMenu, getMenuItemLabels} from '../../testing/ContextMenuHelpers.js';
import {assertScreenshot, dispatchInputEvent, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';

import * as Media from './media.js';

describe('PlayerMessagesView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  function getLevelMenuButton(view: Media.PlayerMessagesView.PlayerMessagesView): HTMLButtonElement {
    const button = view.contentElement.querySelector('button.toolbar-has-dropdown');
    assert.instanceOf(button, HTMLButtonElement);
    return button;
  }

  function invokeLevelMenuItem(view: Media.PlayerMessagesView.PlayerMessagesView, section: 'header'|'default',
                               label: string): void {
    const menu = getMenu(() => getLevelMenuButton(view).click());
    const menuSection = section === 'header' ? menu.headerSection() : menu.defaultSection();
    const item = findMenuItemWithLabel(menuSection, label);
    assert.isDefined(item);
    menu.invokeHandler(item.id());
  }

  it('renders messages and errors correctly', async () => {
    const view = new Media.PlayerMessagesView.PlayerMessagesView();
    renderElementIntoDOM(view, {includeCommonStyles: true});

    view.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Info,
      message: 'This is an info message',
    } as Protocol.Media.PlayerMessage);

    view.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Warning,
      message: 'This is a warning message',
    } as Protocol.Media.PlayerMessage);

    view.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Error,
      message: 'This is an error message',
    } as Protocol.Media.PlayerMessage);

    view.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Debug,
      message: 'This is a debug message',
    } as Protocol.Media.PlayerMessage);

    view.addError({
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

    invokeLevelMenuItem(view, 'header', 'All');

    await assertScreenshot('media/PlayerMessagesView.png');
  });

  it('filters messages by log level', () => {
    const view = new Media.PlayerMessagesView.PlayerMessagesView();
    renderElementIntoDOM(view);

    view.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Debug,
      message: 'Debug message',
    } as Protocol.Media.PlayerMessage);

    view.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Info,
      message: 'First info message',
    } as Protocol.Media.PlayerMessage);

    view.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Error,
      message: 'Critical error message',
    } as Protocol.Media.PlayerMessage);

    const messages = view.contentElement.getElementsByClassName('media-messages-message-container');
    assert.lengthOf(messages, 3);
    assert.isTrue(messages[0].classList.contains('media-messages-message-unselected'));
    assert.isFalse(messages[1].classList.contains('media-messages-message-unselected'));
    assert.isFalse(messages[2].classList.contains('media-messages-message-unselected'));

    const button = getLevelMenuButton(view);
    assert.strictEqual(button.textContent?.trim(), 'Default');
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
    assert.strictEqual(button.textContent?.trim(), 'All');
    assert.strictEqual(button.title, 'All');
    assert.strictEqual(button.getAttribute('aria-label'), 'Log level: All');
    assert.isFalse(messages[0].classList.contains('media-messages-message-unselected'));

    const allMenu = getMenu(() => button.click());
    const debugItem = findMenuItemWithLabel(allMenu.defaultSection(), 'Debug');
    assert.isDefined(debugItem);
    assert.isTrue(debugItem.buildDescriptor().checked);
    allMenu.invokeHandler(debugItem.id());
    assert.strictEqual(button.textContent?.trim(), 'Default');
    assert.strictEqual(button.getAttribute('aria-label'), 'Log level: Default');
    assert.isTrue(messages[0].classList.contains('media-messages-message-unselected'));

    invokeLevelMenuItem(view, 'default', 'Info');
    assert.strictEqual(button.textContent?.trim(), 'Custom');
    assert.isTrue(messages[1].classList.contains('media-messages-message-unselected'));

    invokeLevelMenuItem(view, 'default', 'Warning');
    assert.strictEqual(button.textContent?.trim(), 'Error');

    invokeLevelMenuItem(view, 'default', 'Error');
    assert.strictEqual(button.textContent?.trim(), 'Custom');
    assert.isTrue(messages[2].classList.contains('media-messages-message-unselected'));

    invokeLevelMenuItem(view, 'default', 'Error');
    assert.strictEqual(button.textContent?.trim(), 'Error');
    assert.isFalse(messages[2].classList.contains('media-messages-message-unselected'));

    invokeLevelMenuItem(view, 'header', 'Default');
    assert.strictEqual(button.textContent?.trim(), 'Default');
    assert.isTrue(messages[0].classList.contains('media-messages-message-unselected'));
    assert.isFalse(messages[1].classList.contains('media-messages-message-unselected'));
  });

  it('filters messages by filter string', () => {
    const view = new Media.PlayerMessagesView.PlayerMessagesView();
    renderElementIntoDOM(view);

    view.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Info,
      message: 'First info message about decoding',
    } as Protocol.Media.PlayerMessage);

    view.addMessage({
      level: Protocol.Media.PlayerMessageLevel.Error,
      message: 'Critical error message about network',
    } as Protocol.Media.PlayerMessage);

    const messages = view.contentElement.getElementsByClassName('media-messages-message-container');
    assert.lengthOf(messages, 2);
    assert.isFalse(messages[0].classList.contains('media-messages-message-filtered'));
    assert.isFalse(messages[1].classList.contains('media-messages-message-filtered'));

    const filterInput = view.contentElement.querySelector('.toolbar-filter .text-prompt');
    assert.instanceOf(filterInput, HTMLElement);
    filterInput.textContent = 'decoding';
    dispatchInputEvent(filterInput);
    assert.isFalse(messages[0].classList.contains('media-messages-message-filtered'));
    assert.isTrue(messages[1].classList.contains('media-messages-message-filtered'));

    filterInput.textContent = '';
    dispatchInputEvent(filterInput);
    assert.isFalse(messages[0].classList.contains('media-messages-message-filtered'));
    assert.isFalse(messages[1].classList.contains('media-messages-message-filtered'));
  });

  it('filters errors by filter string including causes', () => {
    const view = new Media.PlayerMessagesView.PlayerMessagesView();
    renderElementIntoDOM(view);

    view.addError({
      errorType: 'pipeline_error',
      code: 123,
      stack: [
        {file: 'foo.js', line: 10},
      ],
      cause: [
        {
          errorType: 'decoder_error',
          code: 456,
          stack: [],
          cause: [],
          data: {codec: 'h264'},
        },
        {
          errorType: 'render_error',
          code: 789,
          stack: [],
          cause: [],
          data: {renderer: 'somerenderer'},
        },
      ],
      data: {extra: 'info'},
    } as Protocol.Media.PlayerError);

    view.addError({
      errorType: 'network_error',
      code: 404,
      stack: [],
      cause: [],
      data: {url: 'example.com'},
    } as Protocol.Media.PlayerError);

    const messages = view.contentElement.getElementsByClassName('media-messages-message-container');
    assert.lengthOf(messages, 2);
    assert.isFalse(messages[0].classList.contains('media-messages-message-filtered'));
    assert.isFalse(messages[1].classList.contains('media-messages-message-filtered'));

    // Both causes should be rendered in the DOM
    assert.include(messages[0].textContent, 'decoder_error');
    assert.include(messages[0].textContent, 'render_error');

    const filterInput = view.contentElement.querySelector('.toolbar-filter .text-prompt');
    assert.instanceOf(filterInput, HTMLElement);

    // Filter by first cause
    filterInput.textContent = 'decoder_error';
    dispatchInputEvent(filterInput);
    assert.isFalse(messages[0].classList.contains('media-messages-message-filtered'));
    assert.isTrue(messages[1].classList.contains('media-messages-message-filtered'));

    // Filter by second cause
    filterInput.textContent = 'render_error';
    dispatchInputEvent(filterInput);
    assert.isFalse(messages[0].classList.contains('media-messages-message-filtered'));
    assert.isTrue(messages[1].classList.contains('media-messages-message-filtered'));

    // Filter by data inside second cause
    filterInput.textContent = 'somerenderer';
    dispatchInputEvent(filterInput);
    assert.isFalse(messages[0].classList.contains('media-messages-message-filtered'));
    assert.isTrue(messages[1].classList.contains('media-messages-message-filtered'));

    // Filter by error code of second error
    filterInput.textContent = '404';
    dispatchInputEvent(filterInput);
    assert.isTrue(messages[0].classList.contains('media-messages-message-filtered'));
    assert.isFalse(messages[1].classList.contains('media-messages-message-filtered'));

    // Filter by string that does not match any of the messages
    filterInput.textContent = 'success';
    dispatchInputEvent(filterInput);
    assert.isTrue(messages[0].classList.contains('media-messages-message-filtered'));
    assert.isTrue(messages[1].classList.contains('media-messages-message-filtered'));

    // Reset filter
    filterInput.textContent = '';
    dispatchInputEvent(filterInput);
    assert.isFalse(messages[0].classList.contains('media-messages-message-filtered'));
    assert.isFalse(messages[1].classList.contains('media-messages-message-filtered'));
  });
});
