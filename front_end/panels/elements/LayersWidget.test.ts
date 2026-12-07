// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../core/sdk/sdk.js';
import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Elements from './elements.js';

describe('LayersWidget', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let node: SDK.DOMModel.DOMNode;
  let cssModel: SDK.CSSModel.CSSModel;
  let getRootLayerStub: sinon.SinonStub;

  beforeEach(() => {
    const target = createTarget();
    const domModel = target.model(SDK.DOMModel.DOMModel);
    assert.exists(domModel);
    cssModel = domModel.cssModel();
    getRootLayerStub = sinon.stub(cssModel, 'getRootLayer').resolves({name: '', order: 0});
    node = new SDK.DOMModel.DOMNode(domModel);
    sinon.stub(node, 'enclosingElementOrSelf').returns(node);
  });

  afterEach(() => {
    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, null);
  });

  it('tracks the selected DOM node while shown', () => {
    const addEventListenerSpy = sinon.spy(cssModel, 'addEventListener');
    const widget = new Elements.LayersWidget.LayersWidget(sinon.stub());
    renderElementIntoDOM(widget);

    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

    sinon.assert.calledOnce(addEventListenerSpy.withArgs(SDK.CSSModel.Events.StyleSheetChanged));
    widget.detach();
  });

  it('stops tracking the selected DOM node when hidden', () => {
    const addEventListenerSpy = sinon.spy(cssModel, 'addEventListener');
    const widget = new Elements.LayersWidget.LayersWidget(sinon.stub());
    renderElementIntoDOM(widget);
    widget.detach();
    renderElementIntoDOM(widget);
    widget.detach();

    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

    sinon.assert.notCalled(addEventListenerSpy.withArgs(SDK.CSSModel.Events.StyleSheetChanged));
  });

  it('renders the CSS layers tree', async () => {
    getRootLayerStub.resolves({
      name: '',
      order: 0,
      subLayers: [
        {name: 'base', order: 1},
        {
          name: 'components',
          order: 2,
          subLayers: [{name: 'buttons', order: 1}],
        },
      ],
    });

    const widget = new Elements.LayersWidget.LayersWidget();
    renderElementIntoDOM(widget, {includeCommonStyles: true});
    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
    await widget.updateComplete;

    widget.element.style.width = '300px';
    widget.element.style.height = '150px';

    await assertScreenshot('elements/layers_widget.png');
    widget.detach();
  });
});
