// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as i18n from '../../core/i18n/i18n.js';
import type * as Platform from '../../core/platform/platform.js';
import {raf} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import * as Lit from '../lit/lit.js';

import * as UI from './legacy.js';

describe('StackedPane', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let stackedPane: UI.StackedPane.StackedPane;
  let createToolbarStub: sinon.SinonStub;

  const createMockView = (id: string, title: string): UI.View.View => {
    const view = sinon.createStubInstance<UI.View.View>(UI.View.SimpleView);
    view.viewId.returns(id);
    view.title.returns(i18n.i18n.lockedString(title));
    view.widget.resolves(sinon.createStubInstance(UI.Widget.Widget));
    view.toolbarItems.resolves(Lit.nothing);
    return view;
  };

  beforeEach(() => {
    createToolbarStub = sinon.stub().returns(document.createElement('div'));
    stackedPane = new UI.StackedPane.StackedPane(createToolbarStub, () => {});
  });

  it('should append views in the order they are added', () => {
    const viewA = createMockView('viewA', 'View A');
    const viewB = createMockView('viewB', 'View B');

    stackedPane.appendView(viewA);
    stackedPane.appendView(viewB);

    const children = Array.from(stackedPane.contentElement.children);
    assert.lengthOf(children, 2);
    assert.strictEqual(children[0].getAttribute('heading'), 'View A');
    assert.strictEqual(children[1].getAttribute('heading'), 'View B');
  });

  it('should support targeted insertion using insertBefore', () => {
    const viewA = createMockView('viewA', 'View A');
    const viewB = createMockView('viewB', 'View B');
    const viewC = createMockView('viewC', 'View C');

    stackedPane.appendView(viewA);
    stackedPane.appendView(viewB);
    stackedPane.appendView(viewC, viewB);

    const children = Array.from(stackedPane.contentElement.children);
    assert.lengthOf(children, 3);
    assert.strictEqual(children[0].getAttribute('heading'), 'View A');
    assert.strictEqual(children[1].getAttribute('heading'), 'View C');
    assert.strictEqual(children[2].getAttribute('heading'), 'View B');
  });

  it('should remove views correctly', () => {
    const viewA = createMockView('viewA', 'View A');
    stackedPane.appendView(viewA);

    assert.lengthOf(stackedPane.contentElement.children, 1);

    stackedPane.removeView(viewA);

    assert.lengthOf(stackedPane.contentElement.children, 0);
    assert.isFalse(stackedPane.isViewExpanded('viewA'));
    assert.isUndefined(stackedPane.getContainerForView(viewA));
  });

  it('should delegate state changes to the container', async () => {
    const viewA = createMockView('viewA', 'View A');
    stackedPane.appendView(viewA);

    assert.isFalse(stackedPane.isViewExpanded('viewA'));

    await stackedPane.expandView(viewA);

    assert.isTrue(stackedPane.isViewExpanded('viewA'));
  });

  it('should notify about view visibility changes', async () => {
    const visibilitySpy = sinon.spy();
    const pane = new UI.StackedPane.StackedPane(createToolbarStub, () => {}, visibilitySpy);
    const viewA = createMockView('viewA', 'View A');
    pane.appendView(viewA);

    await pane.expandView(viewA);
    sinon.assert.calledWith(visibilitySpy, 'viewA', true);

    const section = pane.getContainerForView(viewA);
    assert.exists(section);
    // Simulate a collapse by the user.
    section.open = false;
    section.dispatchEvent(new Event('toggle'));
    await raf();

    sinon.assert.calledWith(visibilitySpy, 'viewA', false);
  });
});

describe('StackedPane section', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let mockView: sinon.SinonStubbedInstance<UI.View.View>;
  let mockWidget: sinon.SinonStubbedInstance<UI.Widget.Widget>;
  let stackedPane: UI.StackedPane.StackedPane;
  let createToolbarStub: sinon.SinonStub;
  let visibilitySpy: sinon.SinonSpy;

  function getSection(): HTMLElement&{
    open: boolean,
  }
  {
    const section = stackedPane.getContainerForView(mockView);
    assert.exists(section);
    return section;
  }

  /** Simulates the user, who expands or collapses the section with the header. */
  function setOpenByUser(open: boolean): void {
    const section = getSection();
    section.open = open;
    section.dispatchEvent(new Event('toggle'));
  }

  beforeEach(() => {
    mockWidget = sinon.createStubInstance(UI.Widget.Widget);

    mockView = sinon.createStubInstance(UI.View.SimpleView);
    mockView.viewId.returns('test-view');
    mockView.title.returns('Test View' as Platform.UIString.LocalizedString);
    mockView.widget.resolves(mockWidget);
    mockView.toolbarItems.resolves(Lit.nothing);

    createToolbarStub = sinon.stub().returns(document.createElement('div'));
    visibilitySpy = sinon.spy();

    stackedPane = new UI.StackedPane.StackedPane(createToolbarStub, () => {}, visibilitySpy);
    stackedPane.appendView(mockView);
  });

  it('should have correct initial state and lazy load views', () => {
    assert.isFalse(stackedPane.isViewExpanded('test-view'));
    assert.isFalse(getSection().open);

    assert.isFalse(mockView.widget.called, 'widget() should not be called initially');
    assert.isFalse(mockView.toolbarItems.called, 'toolbarItems() should not be called initially');
  });

  it('should handle expansion lifecycle correctly', async () => {
    await stackedPane.expandView(mockView);

    assert.isTrue(stackedPane.isViewExpanded('test-view'));
    assert.isTrue(getSection().open);

    sinon.assert.calledOnce(mockView.widget);
    sinon.assert.calledOnce(mockView.toolbarItems);
    sinon.assert.calledOnceWithExactly(mockWidget.show, getSection());
    sinon.assert.calledOnce(createToolbarStub);

    const toolbar = getSection().querySelector(':scope > [slot="actions"]');
    assert.strictEqual(toolbar, createToolbarStub.firstCall.returnValue);
  });

  it('should materialize a view only once', async () => {
    await stackedPane.expandView(mockView);
    await stackedPane.expandView(mockView);

    sinon.assert.calledOnce(mockView.widget);
    sinon.assert.calledOnce(mockView.toolbarItems);
    sinon.assert.calledOnce(mockWidget.show);
  });

  it('should handle collapse lifecycle correctly', async () => {
    await stackedPane.expandView(mockView);

    setOpenByUser(false);
    // Wait for the materialize promise to resolve.
    await raf();

    assert.isFalse(stackedPane.isViewExpanded('test-view'));
    sinon.assert.calledOnce(mockWidget.detach);
  });

  it('should show the widget when the user expands the section', async () => {
    setOpenByUser(true);
    await raf();

    assert.isTrue(stackedPane.isViewExpanded('test-view'));
    sinon.assert.calledOnceWithExactly(mockWidget.show, getSection());
    sinon.assert.calledOnceWithExactly(visibilitySpy, 'test-view', true);
  });

  it('should focus the widget when the section requests the content focus', async () => {
    await stackedPane.expandView(mockView);

    getSection().dispatchEvent(new Event('focuscontent'));

    sinon.assert.calledOnce(mockWidget.focus);
  });

  it('should handle materialization race conditions', async () => {
    // Mock widget to return a promise we can control
    const {promise: widgetPromise, resolve: resolveWidget} = Promise.withResolvers<UI.Widget.Widget>();
    mockView.widget.returns(widgetPromise);

    // Trigger expand
    const expandPromise = stackedPane.expandView(mockView);

    // While expanding, the user collapses the section.
    setOpenByUser(false);

    // Now resolve the widget promise
    resolveWidget(mockWidget);
    await expandPromise;
    await raf();

    assert.isFalse(stackedPane.isViewExpanded('test-view'));
    sinon.assert.notCalled(mockWidget.show);
  });

  it('should notify about a collapse by the user', async () => {
    await stackedPane.expandView(mockView);
    sinon.assert.calledOnceWithExactly(visibilitySpy, 'test-view', true);
    visibilitySpy.resetHistory();

    setOpenByUser(false);
    await raf();

    sinon.assert.calledOnceWithExactly(visibilitySpy, 'test-view', false);
  });

  it('should not show the widget when the view is removed while the widget loads', async () => {
    const {promise: widgetPromise, resolve: resolveWidget} = Promise.withResolvers<UI.Widget.Widget>();
    mockView.widget.returns(widgetPromise);
    const expandPromise = stackedPane.expandView(mockView);

    stackedPane.removeView(mockView);
    resolveWidget(mockWidget);
    await expandPromise;

    sinon.assert.notCalled(mockWidget.show);
  });

  it('should detach the widget when the view is removed', async () => {
    await stackedPane.expandView(mockView);
    const section = getSection();

    stackedPane.removeView(mockView);

    sinon.assert.calledOnce(mockWidget.detach);
    assert.isFalse(section.isConnected);
    assert.isNull(section.parentElement);
  });
});
