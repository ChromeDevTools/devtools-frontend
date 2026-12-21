// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {
  assertScreenshot,
  doubleRaf,
  renderElementIntoDOM,
  setTestUniverseForWidgets,
} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Elements from './elements.js';

describe('ElementStatePaneWidget', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();
  let target: SDK.Target.Target;
  let view: Elements.ElementStatePaneWidget.ElementStatePaneWidget;

  const pseudoClasses = [
    'enabled',  'disabled',       'valid',     'invalid',       'user-valid',        'user-invalid',
    'required', 'optional',       'read-only', 'read-write',    'in-range',          'out-of-range',
    'visited',  'link',           'checked',   'indeterminate', 'placeholder-shown', 'autofill',
    'open',     'target-current', 'buffering', 'stalled',
  ];

  beforeEach(() => {
    target = createTarget();
  });

  const assertExpectedPseudoClasses = async (nodeName: string, expectedPseudoClasses: string[], formAssociated = false,
                                             attribute?: [string, string]) => {
    view = new Elements.ElementStatePaneWidget.ElementStatePaneWidget();

    const model = target.model(SDK.DOMModel.DOMModel);
    assert.exists(model);

    const node = new SDK.DOMModel.DOMNode(model);

    sinon.stub(node, 'nodeType').returns(Node.ELEMENT_NODE);
    sinon.stub(node, 'nodeName').returns(nodeName);
    sinon.stub(node, 'enclosingElementOrSelf').returns(node);
    sinon.stub(node, 'callFunction').resolves({value: formAssociated});
    if (attribute) {
      sinon.stub(node, 'getAttribute').withArgs(attribute[0]).returns(attribute[1]);
    }
    if (nodeName.startsWith('::')) {
      sinon.stub(node, 'pseudoType').returns(nodeName.slice(2));
    }
    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

    await view.updateComplete;
    const header = view.contentElement.querySelector('.force-specific-element-header');
    assert.instanceOf(header, HTMLElement);

    for (const pseudoClass of pseudoClasses) {
      const div = view.contentElement.querySelector(`#${pseudoClass}`);
      const shouldShow = expectedPseudoClasses.includes(pseudoClass);
      assert.strictEqual(Boolean(div), shouldShow,
                         `Checkbox for ${pseudoClass} should be ${shouldShow ? 'shown' : 'hidden'}`);
    }
  };

  it('Calls the right backend functions', async () => {
    view = new Elements.ElementStatePaneWidget.ElementStatePaneWidget();

    const model = target.model(SDK.DOMModel.DOMModel);
    assert.exists(model);

    const node = new SDK.DOMModel.DOMNode(model);

    sinon.stub(node, 'nodeType').returns(Node.ELEMENT_NODE);
    sinon.stub(node, 'nodeName').returns('input');
    sinon.stub(node, 'enclosingElementOrSelf').returns(node);
    sinon.stub(node, 'callFunction').resolves({value: false});
    const checkboxes = sinon.spy(node.domModel().cssModel(), 'forcePseudoState');

    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
    await view.updateComplete;

    for (const pseudoClass of pseudoClasses) {
      const div = view.contentElement.querySelector(`#${pseudoClass}`);
      if (!div) {
        continue;
      }
      const checkbox = div.children[0] as UI.UIUtils.CheckboxLabel;
      checkbox.click();

      const args = checkboxes.lastCall.args;
      assert.strictEqual(args[0], node, 'Called forcePseudoState with wrong node');
      assert.strictEqual(args[1], pseudoClass, 'Called forcePseudoState with wrong pseudo-state');
      assert.isTrue(args[2], 'Called forcePseudoState with wrong enable state');
    }
  });

  it('Hidden state for not ELEMENT_NODE type', async () => {
    view = new Elements.ElementStatePaneWidget.ElementStatePaneWidget();

    const model = target.model(SDK.DOMModel.DOMModel);
    assert.exists(model);
    const node = new SDK.DOMModel.DOMNode(model);
    sinon.stub(node, 'nodeType').returns(Node.TEXT_NODE);

    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
    await view.updateComplete;

    const details = view.contentElement.querySelector('.specific-details');
    assert.exists(details, 'The details element doesn\'t exist');
    assert.instanceOf(details, HTMLDetailsElement, 'The details element is not an instance of HTMLDetailsElement');
    assert.isTrue(details.hidden, 'The details element is not hidden');
  });

  it('Hidden state for not supported element type', async () => {
    view = new Elements.ElementStatePaneWidget.ElementStatePaneWidget();

    const model = target.model(SDK.DOMModel.DOMModel);
    assert.exists(model);
    const node = new SDK.DOMModel.DOMNode(model);
    sinon.stub(node, 'nodeName').returns('not supported');
    sinon.stub(node, 'enclosingElementOrSelf').returns(node);
    sinon.stub(node, 'callFunction').resolves({value: false});

    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
    await view.updateComplete;

    const details = view.contentElement.querySelector('.specific-details');
    assert.exists(details, 'The details element doesn\'t exist');
    assert.instanceOf(details, HTMLDetailsElement, 'The details element is not an instance of HTMLDetailsElement');
    assert.isTrue(details.hidden, 'The details element is not hidden');
  });

  it('Shows the specific pseudo-classes for input', async () => {
    await assertExpectedPseudoClasses(
        'input',
        [
          'disabled',
          'valid',
          'invalid',
          'user-valid',
          'user-invalid',
          'required',
          'read-only',
          'placeholder-shown',
          'autofill',
          'open',
        ],
    );
  });

  it('Shows the specific pseudo-classes for button', async () => {
    await assertExpectedPseudoClasses(
        'button',
        ['disabled', 'valid', 'invalid', 'read-write'],
    );
  });

  it('Shows the specific pseudo-classes for fieldset', async () => {
    await assertExpectedPseudoClasses(
        'fieldset',
        ['disabled', 'valid', 'invalid', 'read-write'],
    );
  });

  it('Shows the specific pseudo-classes for textarea', async () => {
    await assertExpectedPseudoClasses(
        'textarea',
        [
          'disabled',
          'valid',
          'invalid',
          'user-valid',
          'user-invalid',
          'required',
          'read-only',
          'placeholder-shown',
        ],
    );
    await assertExpectedPseudoClasses('textarea',
                                      [
                                        'disabled',
                                        'valid',
                                        'invalid',
                                        'user-valid',
                                        'user-invalid',
                                        'required',
                                        'read-write',
                                        'placeholder-shown',
                                      ],
                                      false, ['readonly', '']);
    await assertExpectedPseudoClasses('textarea',
                                      [
                                        'enabled',
                                        'valid',
                                        'invalid',
                                        'user-valid',
                                        'user-invalid',
                                        'required',
                                        'read-write',
                                        'placeholder-shown',
                                      ],
                                      false, ['disabled', '']);
    await assertExpectedPseudoClasses('textarea',
                                      [
                                        'disabled',
                                        'valid',
                                        'invalid',
                                        'user-valid',
                                        'user-invalid',
                                        'optional',
                                        'read-only',
                                        'placeholder-shown',
                                      ],
                                      false, ['required', '']);
  });

  it('Shows the specific pseudo-classes for select', async () => {
    await assertExpectedPseudoClasses(
        'select',
        ['disabled', 'valid', 'invalid', 'user-valid', 'user-invalid', 'required', 'read-write', 'open'],
    );
  });

  it('Shows the specific pseudo-classes for option', async () => {
    await assertExpectedPseudoClasses(
        'option',
        ['disabled', 'checked', 'read-write'],
    );
  });

  it('Shows the specific pseudo-classes for optgroup', async () => {
    await assertExpectedPseudoClasses(
        'optgroup',
        ['disabled', 'read-write'],
    );
  });

  it('Shows the specific pseudo-classes for FormAssociated', async () => {
    await assertExpectedPseudoClasses(
        'CustomFormAssociatedElement',
        ['disabled', 'valid', 'invalid', 'read-write'],
        true,
    );
  });

  it('Shows the specific pseudo-classes for object, output and img', async () => {
    await assertExpectedPseudoClasses(
        'object',
        ['valid', 'invalid', 'read-write'],
    );

    await assertExpectedPseudoClasses(
        'output',
        ['valid', 'invalid', 'read-write'],
    );

    await assertExpectedPseudoClasses(
        'img',
        ['valid', 'invalid', 'read-write'],
    );
  });
  it('Shows the specific pseudo-classes for progress', async () => {
    await assertExpectedPseudoClasses(
        'progress',
        ['read-write', 'indeterminate'],
    );
  });

  it('Shows the specific pseudo-classes for a and area with href', async () => {
    await assertExpectedPseudoClasses(
        'a',
        ['visited', 'link', 'read-write', 'target-current'],
        false,
        ['href', 'www.google.com'],
    );

    await assertExpectedPseudoClasses(
        'area',
        ['visited', 'link', 'read-write'],
        false,
        ['href', 'www.google.com'],
    );
  });

  it('Shows the specific pseudo-classes for a and area without href', async () => {
    await assertExpectedPseudoClasses(
        'a',
        ['read-write'],
    );

    await assertExpectedPseudoClasses(
        'area',
        ['read-write'],
    );
  });

  it('Shows the specific pseudo-classes for contenteditable div', async () => {
    await assertExpectedPseudoClasses(
        'div',
        ['read-only'],
        false,
        ['contenteditable', ''],
    );
  });

  it('Shows the specific pseudo-classes for radio or checkbox inputs', async () => {
    await assertExpectedPseudoClasses(
        'input',
        [
          'disabled',
          'valid',
          'invalid',
          'user-valid',
          'user-invalid',
          'required',
          'read-only',
          'placeholder-shown',
          'autofill',
          'checked',
          'indeterminate',
          'open',
        ],
        false,
        ['type', 'checkbox'],
    );
    await assertExpectedPseudoClasses(
        'input',
        [
          'disabled',
          'valid',
          'invalid',
          'user-valid',
          'user-invalid',
          'required',
          'read-only',
          'placeholder-shown',
          'autofill',
          'checked',
          'indeterminate',
          'open',
        ],
        false,
        ['type', 'radio'],
    );
  });

  it('Shows the specific pseudo-classes for datalist, label, legend and meter', async () => {
    await assertExpectedPseudoClasses(
        'datalist',
        ['read-write'],
    );
    await assertExpectedPseudoClasses(
        'label',
        ['read-write'],
    );
    await assertExpectedPseudoClasses(
        'legend',
        ['read-write'],
    );
    await assertExpectedPseudoClasses(
        'meter',
        ['read-write'],
    );
  });

  it('Shows the specific pseudo-classes for ::scroll-marker', async () => {
    await assertExpectedPseudoClasses(
        '::scroll-marker',
        ['read-write', 'target-current'],
    );
  });

  it('Shows the specific pseudo-classes for audio and video', async () => {
    await assertExpectedPseudoClasses(
        'audio',
        ['read-write', 'buffering', 'stalled'],
    );
    await assertExpectedPseudoClasses(
        'video',
        ['read-write', 'buffering', 'stalled'],
    );
  });

  describe('ButtonProvider', () => {
    it('shows the pane in the DOM', async () => {
      setTestUniverseForWidgets(env.universe);

      const elementsPanel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
      elementsPanel.stylesWidget.detach();
      renderElementIntoDOM(elementsPanel.stylesWidget);
      await elementsPanel.stylesWidget.updateComplete;

      const buttonProvider = Elements.ElementStatePaneWidget.ButtonProvider.instance({forceNew: true});
      assert.isFalse(buttonProvider.item().isToggled());

      const findElementStatePane = (): Element|null => {
        for (const el of elementsPanel.stylesWidget.contentElement.querySelectorAll('.styles-sidebar-toolbar-pane *')) {
          const pane = el.shadowRoot?.querySelector('.styles-element-state-pane');
          if (pane) {
            return pane;
          }
        }
        return null;
      };
      assert.isNull(findElementStatePane());

      buttonProvider.showPane();
      assert.isTrue(buttonProvider.item().isToggled());

      await UI.Widget.Widget.allUpdatesComplete;
      assert.isNotNull(findElementStatePane());
    });
  });

  describe('HoverToggleWidget', () => {
    let widget: Elements.ElementStatePaneWidget.HoverToggleWidget|null = null;

    afterEach(() => {
      widget?.detach();
      widget = null;
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, null);
    });

    function createSelectedElementNode(options?: {pseudoType?: Protocol.DOM.PseudoType}): SDK.DOMModel.DOMNode {
      const model = target.model(SDK.DOMModel.DOMModel);
      assert.exists(model);
      const node = SDK.DOMModel.DOMNode.create(model, null, false, {
        nodeId: 1 as Protocol.DOM.NodeId,
        backendNodeId: 1 as Protocol.DOM.BackendNodeId,
        nodeType: Node.ELEMENT_NODE,
        nodeName: 'DIV',
        localName: 'div',
        nodeValue: '',
        pseudoType: options?.pseudoType,
      });
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
      return node;
    }

    async function mountHoverWidget() {
      const view = createViewFunctionStub(Elements.ElementStatePaneWidget.HoverToggleWidget);
      widget = new Elements.ElementStatePaneWidget.HoverToggleWidget(undefined, view);
      renderElementIntoDOM(widget);
      const input = await view.nextInput;
      return {view, input};
    }

    it('toggles :hover forced pseudo-state on click', async () => {
      const node = createSelectedElementNode();
      const cssModel = node.domModel().cssModel();
      const forceSpy = sinon.spy(cssModel, 'forcePseudoState');
      const {view, input} = await mountHoverWidget();

      assert.isTrue(input.enabled);
      assert.isFalse(input.toggled);

      input.onToggle();
      const toggledInput = await view.nextInput;
      sinon.assert.calledOnceWithExactly(forceSpy, node, 'hover', true);
      assert.isTrue(toggledInput.toggled);

      toggledInput.onToggle();
      const untoggledInput = await view.nextInput;
      sinon.assert.calledWithExactly(forceSpy.secondCall, node, 'hover', false);
      assert.isFalse(untoggledInput.toggled);
    });

    it('stays in sync with external PseudoStateForced events', async () => {
      const node = createSelectedElementNode();
      const cssModel = node.domModel().cssModel();
      const {view, input} = await mountHoverWidget();
      assert.isFalse(input.toggled);

      cssModel.forcePseudoState(node, 'hover', true);
      assert.isTrue((await view.nextInput).toggled);

      cssModel.forcePseudoState(node, 'hover', false);
      assert.isFalse((await view.nextInput).toggled);
    });

    it('disables the button when no node or a pseudo-element is selected', async () => {
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, null);
      const {view, input} = await mountHoverWidget();
      assert.isFalse(input.enabled);

      createSelectedElementNode({pseudoType: Protocol.DOM.PseudoType.Before});
      assert.isFalse((await view.nextInput).enabled);
    });

    it('renders untoggled, toggled, and disabled :hover toolbar buttons next to :hov screenshot', async () => {
      const container = document.createElement('div');
      container.style.display = 'flex';
      container.style.flexDirection = 'column';
      container.style.gap = '4px';
      container.style.padding = '8px';

      for (const {enabled, toggled} of [{enabled: true, toggled: false},
                                        {enabled: true, toggled: true},
                                        {enabled: false, toggled: false},
      ]) {
        const toolbar = document.createElement('devtools-toolbar');
        toolbar.appendToolbarItem(new UI.Toolbar.ToolbarToggle('Toggle Element State', 'hover'));
        const hoverHost = document.createElement('devtools-widget');
        Elements.ElementStatePaneWidget.HOVER_TOGGLE_DEFAULT_VIEW({enabled, toggled, onToggle: () => {}}, undefined,
                                                                  hoverHost);
        toolbar.appendToolbarItem(new UI.Toolbar.ToolbarItem(hoverHost));
        container.appendChild(toolbar);
      }

      renderElementIntoDOM(container, {includeCommonStyles: true, width: 220, height: 120});
      await doubleRaf();

      await assertScreenshot('elements/hover_toggle_toolbar_button.png');
    });
  });
});
