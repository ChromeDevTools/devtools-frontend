// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import type * as Common from '../../core/common/common.js';
import type * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as RenderCoordinator from '../../ui/components/render_coordinator/render_coordinator.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Media from './media.js';

const PLAYER_ID = 'PLAYER_ID' as Protocol.Media.PlayerId;

describe('MediaMainView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let target: SDK.Target.Target;

  beforeEach(() => {
    target = createTarget();
  });

  function assertEmptyState(container: HTMLElement, expectedHeader: string, expectedDescription: string) {
    const emptyWidgetElement = container.querySelector('.empty-widget-container');
    assert.exists(emptyWidgetElement);
    const emptyWidgetShadowRoot = emptyWidgetElement.shadowRoot;
    assert.exists(emptyWidgetShadowRoot);
    assert.deepEqual(emptyWidgetShadowRoot.querySelector('.empty-state-header')?.textContent, expectedHeader);
    assert.deepEqual(emptyWidgetShadowRoot.querySelector('.empty-state-description span')?.textContent,
                     expectedDescription);
  }

  const testUiUpdate = <T extends keyof Media.MediaModel.EventTypes>(
      event: Platform.TypeScriptUtilities.NoUnion<T>, expectedMethod: keyof Media.MainView.PlayerDataDownloadManager,
      inScope: boolean) => async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(inScope ? target : null);
    const downloadStore = new Media.MainView.PlayerDataDownloadManager();
    const expectedCall = sinon.stub(downloadStore, expectedMethod);
    const mainView = new Media.MainView.MainView(downloadStore);
    renderElementIntoDOM(mainView);
    const model = target.model(Media.MediaModel.MediaModel);
    assert.exists(model);
    model.dispatchEventToListeners(Media.MediaModel.Events.PLAYER_CREATED, {playerId: PLAYER_ID});
    const field = [{name: 'kResolution', value: '{}', data: {}, stack: [], cause: []}];
    const data = {playerId: PLAYER_ID, properties: field, events: field, messages: field, errors: field};
    model.dispatchEventToListeners(
        event, ...[data] as unknown as Common.EventTarget.EventPayloadToRestParameters<Media.MediaModel.EventTypes, T>);
    assert.strictEqual(expectedCall.called, inScope);
    await RenderCoordinator.done();
    mainView.detach();
  };

  it('reacts to properties on in scope event',
     testUiUpdate(Media.MediaModel.Events.PLAYER_PROPERTIES_CHANGED, 'onProperty', true));
  it('does not react to properties on out of scope event',
     testUiUpdate(Media.MediaModel.Events.PLAYER_PROPERTIES_CHANGED, 'onProperty', false));
  it('reacts to event on in scope event', testUiUpdate(Media.MediaModel.Events.PLAYER_EVENTS_ADDED, 'onEvent', true));
  it('does not react to event on out of scope event',
     testUiUpdate(Media.MediaModel.Events.PLAYER_EVENTS_ADDED, 'onEvent', false));
  it('reacts to messages on in scope event',
     testUiUpdate(Media.MediaModel.Events.PLAYER_MESSAGES_LOGGED, 'onMessage', true));
  it('does not react to messages on out of scope event',
     testUiUpdate(Media.MediaModel.Events.PLAYER_MESSAGES_LOGGED, 'onMessage', false));
  it('reacts to error on in scope event', testUiUpdate(Media.MediaModel.Events.PLAYER_ERRORS_RAISED, 'onError', true));
  it('does not react to error on out of scope event',
     testUiUpdate(Media.MediaModel.Events.PLAYER_ERRORS_RAISED, 'onError', false));

  it('saves player info as a JSON file', async () => {
    const store = new Media.MainView.PlayerDataDownloadManager();
    store.addPlayer(PLAYER_ID);
    store.onProperty(PLAYER_ID, {name: 'kVideoDecoderName', value: 'VideoToolboxVideoDecoder'});
    store.onProperty(PLAYER_ID, {name: 'kAudioDecoderName', value: 'OpusAudioDecoder'});
    store.onMessage(PLAYER_ID, {level: Protocol.Media.PlayerMessageLevel.Info, message: 'playback started'});
    const event = {timestamp: 1, event: 'kPlay', displayTimestamp: '0.000', value: '{"event":"kPlay"}'};
    const error = {errorType: 'pipeline_error', code: 1, stack: [], cause: [], data: {}};
    store.onEvent(PLAYER_ID, event);
    store.onError(PLAYER_ID, error);

    const view = createViewFunctionStub(Media.MainView.MainView);
    renderElementIntoDOM(new Media.MainView.MainView(store, view));
    const input = await view.nextInput;
    const click = sinon.stub(HTMLAnchorElement.prototype, 'click');
    input.onSavePlayerInfo(PLAYER_ID);

    sinon.assert.calledOnce(click);
    const anchor = click.firstCall.thisValue;
    assert.instanceOf(anchor, HTMLAnchorElement);
    assert.strictEqual(anchor.download, `${PLAYER_ID}.json`);
    const response = await fetch(anchor.href);
    assert.deepEqual(await response.json(), {
      properties: {
        kVideoDecoderName: 'VideoToolboxVideoDecoder',
        kAudioDecoderName: 'OpusAudioDecoder',
      },
      messages: [{level: 'info', message: 'playback started'}],
      events: [event],
      errors: [error],
    });
  });

  it('shows a placeholder if no player is available', async () => {
    const view = createViewFunctionStub(Media.MainView.MainView);
    const mainView = new Media.MainView.MainView(undefined, view);
    const input = await view.nextInput;
    assert.strictEqual(input.players.size, 0);
    assert.isNull(input.activePlayerId);
    mainView.detach();
  });

  it('shows a placeholder if no player was selected', async () => {
    const model = target.model(Media.MediaModel.MediaModel);
    assert.exists(model);

    // Show main view, which will register event listeners on the model.
    const view = createViewFunctionStub(Media.MainView.MainView);
    const mainView = new Media.MainView.MainView(undefined, view);
    renderElementIntoDOM(mainView);
    await view.nextInput;

    model.dispatchEventToListeners(Media.MediaModel.Events.PLAYER_CREATED, {playerId: PLAYER_ID});
    const input = await view.nextInput;
    assert.strictEqual(input.players.size, 1);
    assert.isNull(input.activePlayerId);
    mainView.detach();
  });

  it('shows a placeholder that no player was detected if all players are hidden', async () => {
    const model = target.model(Media.MediaModel.MediaModel);
    assert.exists(model);

    // Show main view, which will register event listeners on the model.
    const view = createViewFunctionStub(Media.MainView.MainView);
    const mainView = new Media.MainView.MainView(undefined, view);
    renderElementIntoDOM(mainView);
    await view.nextInput;

    model.dispatchEventToListeners(Media.MediaModel.Events.PLAYER_CREATED, {playerId: PLAYER_ID});
    await view.nextInput;
    mainView.markPlayerForDeletion(PLAYER_ID);
    const input = await view.nextInput;

    assert.strictEqual(input.players.size, 0);
    assert.isNull(input.activePlayerId);
    mainView.detach();
  });

  it('shows a placeholder if all players are hidden after already selecting a player and showing its details',
     async () => {
       const model = target.model(Media.MediaModel.MediaModel);
       assert.exists(model);

       // Show main view, which will register event listeners on the model.
       const view = createViewFunctionStub(Media.MainView.MainView);
       const mainView = new Media.MainView.MainView(undefined, view);
       renderElementIntoDOM(mainView);
       await view.nextInput;

       model.dispatchEventToListeners(Media.MediaModel.Events.PLAYER_CREATED, {playerId: PLAYER_ID});
       await view.nextInput;
       mainView.renderMainPanel(PLAYER_ID);
       assert.strictEqual((await view.nextInput).activePlayerId, PLAYER_ID);
       mainView.markPlayerForDeletion(PLAYER_ID);
       const input = await view.nextInput;

       assert.strictEqual(input.players.size, 0);
       assert.isNull(input.activePlayerId);
       mainView.detach();
     });

  it('renders placeholders in DEFAULT_VIEW', () => {
    const widget = new UI.Widget.Widget();
    renderElementIntoDOM(widget);

    const emptyInput: Media.MainView.ViewInput = {
      players: new Map(),
      activePlayerId: null,
      onPlayerSelected: () => {},
      onHidePlayer: () => {},
      onHideOtherPlayers: () => {},
      onSavePlayerInfo: () => {},
    };
    Media.MainView.DEFAULT_VIEW(emptyInput, undefined, widget.contentElement);
    assertEmptyState(widget.contentElement, 'No media player',
                     'On this page you can view and export media player details');

    const unselectedInput: Media.MainView.ViewInput = {
      players: new Map([[PLAYER_ID, {properties: new Map(), messages: [], events: [], errors: []}]]),
      activePlayerId: null,
      onPlayerSelected: () => {},
      onHidePlayer: () => {},
      onHideOtherPlayers: () => {},
      onSavePlayerInfo: () => {},
    };
    Media.MainView.DEFAULT_VIEW(unselectedInput, undefined, widget.contentElement);
    assertEmptyState(widget.contentElement, 'No media player selected', 'Select a media player to inspect its details');
    widget.detach();
  });

  it('can select player by dom node id', () => {
    const model = target.model(Media.MediaModel.MediaModel);
    assert.exists(model);

    const mainView = new Media.MainView.MainView();
    const renderMainPanelSpy = sinon.spy(mainView, 'renderMainPanel');

    renderElementIntoDOM(mainView);

    const domNodeId = 42 as Protocol.DOM.BackendNodeId;
    const player = {playerId: PLAYER_ID, domNodeId};
    model.dispatchEventToListeners(Media.MediaModel.Events.PLAYER_CREATED, player);

    mainView.selectPlayerByDOMNodeId(domNodeId);
    sinon.assert.calledWith(renderMainPanelSpy, PLAYER_ID);
    mainView.detach();
  });

  it('waitForInitialPlayers resolves after player is created', async () => {
    const model = target.model(Media.MediaModel.MediaModel);
    assert.exists(model);

    const mainView = new Media.MainView.MainView();
    renderElementIntoDOM(mainView);

    const promise = mainView.waitForInitialPlayers();
    const domNodeId = 42 as Protocol.DOM.BackendNodeId;
    const player = {playerId: PLAYER_ID, domNodeId};
    model.dispatchEventToListeners(Media.MediaModel.Events.PLAYER_CREATED, player);

    await promise;  // This will time out if the promise is not resolved.
    mainView.detach();
  });

  it('MediaDOMNodeRevealer shows media view and selects player for the DOM node', async () => {
    const model = target.model(Media.MediaModel.MediaModel);
    assert.exists(model);
    const domModel = target.model(SDK.DOMModel.DOMModel);
    assert.exists(domModel);

    const domNodeId = 42 as Protocol.DOM.BackendNodeId;
    const videoNode = SDK.DOMModel.DOMNode.create(domModel, null, false, {
      nodeId: 2 as Protocol.DOM.NodeId,
      backendNodeId: domNodeId,
      nodeType: Node.ELEMENT_NODE,
      nodeName: 'VIDEO',
      localName: 'video',
      nodeValue: '',
      childNodeCount: 0,
      attributes: [],
    });

    const mainView = new Media.MainView.MainView();
    const renderMainPanelSpy = sinon.spy(mainView, 'renderMainPanel');
    renderElementIntoDOM(mainView);
    try {
      const viewManager = UI.ViewManager.ViewManager.instance();
      const showViewStub = sinon.stub(viewManager, 'showView').resolves();
      const viewStub = sinon.createStubInstance(UI.View.SimpleView);
      viewStub.widget.resolves(mainView);
      sinon.stub(viewManager, 'view').withArgs('medias').returns(viewStub);

      const revealer = new Media.MainView.MediaDOMNodeRevealer();
      const revealPromise = revealer.reveal(new SDK.DOMModel.RevealableMediaNode(videoNode));

      // Let reveal() pass showView() and view.widget() and suspend on waitForInitialPlayers().
      await raf();
      sinon.assert.calledOnceWithExactly(showViewStub, 'medias');
      sinon.assert.notCalled(renderMainPanelSpy);

      model.dispatchEventToListeners(Media.MediaModel.Events.PLAYER_CREATED, {playerId: PLAYER_ID, domNodeId});
      await revealPromise;

      sinon.assert.calledOnceWithExactly(renderMainPanelSpy, PLAYER_ID);
    } finally {
      mainView.detach();
    }
  });

  it('continues updating player details after receiving an unsupported property', async () => {
    const model = target.model(Media.MediaModel.MediaModel);
    assert.exists(model);

    const mainView = new Media.MainView.MainView();
    renderElementIntoDOM(mainView);
    try {
      await UI.Widget.Widget.allUpdatesComplete;

      model.dispatchEventToListeners(Media.MediaModel.Events.PLAYER_CREATED, {playerId: PLAYER_ID});
      mainView.renderMainPanel(PLAYER_ID);
      await UI.Widget.Widget.allUpdatesComplete;

      model.dispatchEventToListeners(Media.MediaModel.Events.PLAYER_PROPERTIES_CHANGED, {
        playerId: PLAYER_ID,
        properties: [{name: 'kVideoPlaybackFreezingRatio', value: '0.1'}],
      });
      await UI.Widget.Widget.allUpdatesComplete;

      model.dispatchEventToListeners(Media.MediaModel.Events.PLAYER_MESSAGES_LOGGED, {
        playerId: PLAYER_ID,
        messages: [{level: Protocol.Media.PlayerMessageLevel.Info, message: 'playback started'}],
      });
      await UI.Widget.Widget.allUpdatesComplete;

      const detailView =
          mainView.contentElement
              .querySelector<UI.Widget.WidgetElement<Media.PlayerDetailView.PlayerDetailView>>('[slot="main"]')
              ?.getWidget();
      detailView?.selectTab(Media.PlayerDetailView.PlayerDetailViewTabs.MESSAGES);

      const messages = mainView.contentElement.querySelectorAll('.media-messages-message-container');
      assert.lengthOf(messages, 1, 'Expected player message to be rendered after unsupported property');
      assert.include(messages[0].textContent, 'playback started');

      model.dispatchEventToListeners(Media.MediaModel.Events.PLAYER_PROPERTIES_CHANGED, {
        playerId: PLAYER_ID,
        properties: [{name: Media.PlayerPropertiesView.PlayerPropertyKeys.FRAME_URL, value: 'invalid-url'}],
      });
      model.dispatchEventToListeners(Media.MediaModel.Events.PLAYER_EVENTS_ADDED, {
        playerId: PLAYER_ID,
        events: [
          {value: 'invalid json', timestamp: 1} as Media.MediaModel.PlayerEvent,
          {value: JSON.stringify({event: 'kPlay'}), timestamp: 2} as Media.MediaModel.PlayerEvent,
        ],
      });
      await UI.Widget.Widget.allUpdatesComplete;

      model.dispatchEventToListeners(Media.MediaModel.Events.PLAYER_MESSAGES_LOGGED, {
        playerId: PLAYER_ID,
        messages: [{level: Protocol.Media.PlayerMessageLevel.Info, message: 'playback continued'}],
      });
      await UI.Widget.Widget.allUpdatesComplete;

      const updatedMessages = mainView.contentElement.querySelectorAll('.media-messages-message-container');
      assert.lengthOf(updatedMessages, 2);
      assert.include(updatedMessages[1].textContent, 'playback continued');
    } finally {
      mainView.detach();
    }
  });
});
