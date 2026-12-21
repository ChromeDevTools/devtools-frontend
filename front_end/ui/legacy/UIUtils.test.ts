// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {after, afterEach, before, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import {
  assertScreenshot,
  getElementWithinComponent,
  querySelectorErrorOnMissing,
  raf,
  renderElementIntoDOM,
} from '../../testing/DOMHelpers.js';
import {createFakeSetting, registerTestTeardown} from '../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {StubStackTrace} from '../../testing/StackTraceHelpers.js';
import * as Buttons from '../components/buttons/buttons.js';
import * as Lit from '../lit/lit.js';

import * as UI from './legacy.js';

const {html, nothing, render} = Lit;

describe('UIUtils', () => {
  describe('isEditing', () => {
    it('returns true if an element is marked as being edited', () => {
      const el = document.createElement('div');
      UI.UIUtils.markBeingEdited(el, true);
      assert.isTrue(UI.UIUtils.isEditing());
      UI.UIUtils.markBeingEdited(el, false);
      assert.isFalse(UI.UIUtils.isEditing());
    });

    it('returns true if an input is focused', () => {
      const input = document.createElement('input');
      renderElementIntoDOM(input);
      input.focus();
      assert.isTrue(UI.UIUtils.isEditing());
    });

    it('returns true if a textarea is focused', () => {
      const textarea = document.createElement('textarea');
      renderElementIntoDOM(textarea);
      textarea.focus();
      assert.isTrue(UI.UIUtils.isEditing());
    });

    it('returns true if a contentEditable element is focused', () => {
      const el = document.createElement('div');
      el.contentEditable = 'true';
      renderElementIntoDOM(el);
      el.focus();
      assert.isTrue(UI.UIUtils.isEditing());
    });
  });

  describe('isBeingEdited', () => {
    it('returns true for the edited element and its descendants', () => {
      const parent = document.createElement('div');
      const child = parent.createChild('span');
      const grandChild = child.createChild('b');
      UI.UIUtils.markBeingEdited(parent, true);
      try {
        assert.isTrue(UI.UIUtils.isBeingEdited(parent));
        assert.isTrue(UI.UIUtils.isBeingEdited(child));
        assert.isTrue(UI.UIUtils.isBeingEdited(grandChild));
      } finally {
        UI.UIUtils.markBeingEdited(parent, false);
      }
      assert.isFalse(UI.UIUtils.isBeingEdited(parent));
      assert.isFalse(UI.UIUtils.isBeingEdited(grandChild));
    });

    it('returns false for an element outside of the edited subtree', () => {
      const edited = document.createElement('div');
      const other = document.createElement('div');
      UI.UIUtils.markBeingEdited(edited, true);
      try {
        assert.isFalse(UI.UIUtils.isBeingEdited(other));
      } finally {
        UI.UIUtils.markBeingEdited(edited, false);
      }
    });
  });

  describe('LongClickController', () => {
    it('does not invoke callback when disposed', () => {
      const clock = sinon.useFakeTimers({toFake: ['setTimeout']});
      const el = document.createElement('div');
      const callback = sinon.spy();
      const controller = new UI.UIUtils.LongClickController(el, callback);

      el.dispatchEvent(new PointerEvent('pointerdown'));
      clock.runAll();
      sinon.assert.calledOnce(callback);

      controller.dispose();

      el.dispatchEvent(new PointerEvent('pointerdown'));
      sinon.assert.calledOnce(callback);
    });
  });

  describe('measuredScrollbarWidth', () => {
    let style: HTMLStyleElement;
    before(() => {
      UI.UIUtils.resetMeasuredScrollbarWidthForTest();
    });
    after(() => {
      style.remove();
    });

    it('provides a default value', () => {
      const expectedDefaultWidth = 16;
      assert.strictEqual(UI.UIUtils.measuredScrollbarWidth(), expectedDefaultWidth);
    });

    it('calculates specific widths correctly', () => {
      const width = 20;

      // Enforce custom width on scrollbars to test.
      style = document.createElement('style');
      style.textContent = `::-webkit-scrollbar {
        appearance: none;
        width: ${width}px;
      }`;
      document.head.appendChild(style);
      assert.strictEqual(UI.UIUtils.measuredScrollbarWidth(document), width);

      // Remove the styles and try again to detect that cached values are used.
      style.remove();
      assert.strictEqual(UI.UIUtils.measuredScrollbarWidth(document), width);
    });
  });

  describe('createFileSelectorElement', () => {
    it('by default it accepts any file types', async () => {
      const callback = () => {};
      const inputElement = UI.UIUtils.createFileSelectorElement(callback);
      assert.isNull(inputElement.getAttribute('accept'));
    });

    it('can set the accept attribute on the input', async () => {
      const callback = () => {};
      const inputElement = UI.UIUtils.createFileSelectorElement(callback, '.json');
      assert.strictEqual(inputElement.getAttribute('accept'), '.json');
    });
  });

  describe('bindToAction', () => {
    setupLocaleHooks();
    setupSettingsHooks();

    const actionId = 'mock.action.bind.to.action';
    const toggleActionId = 'mock.toggle.action.bind.to.action';

    beforeEach(() => {
      UI.GlassPane.GlassPane.setContainer(document.body);
      const mockHandleAction = sinon.stub();
      UI.ActionRegistration.registerActionExtension({
        actionId,
        category: UI.ActionRegistration.ActionCategory.GLOBAL,
        title: i18n.i18n.lockedLazyString('Mock action for bindToAction'),
        loadActionDelegate: async () => ({handleAction: mockHandleAction}),
      });
      UI.ActionRegistration.registerActionExtension({
        actionId: toggleActionId,
        category: UI.ActionRegistration.ActionCategory.GLOBAL,
        title: i18n.i18n.lockedLazyString('Mock toggle action for bindToAction'),
        iconClass: UI.ActionRegistration.IconClass.LARGEICON_PAUSE,
        toggledIconClass: UI.ActionRegistration.IconClass.LARGEICON_RESUME,
        toggleable: true,
        loadActionDelegate: async () => ({handleAction: mockHandleAction}),
      });
      const actionRegistry = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
      UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry});
      registerTestTeardown(() => {
        UI.ShortcutRegistry.ShortcutRegistry.removeInstance();
        UI.ActionRegistry.ActionRegistry.reset();
      });
    });

    afterEach(() => {
      UI.ActionRegistration.reset();
    });

    function setup() {
      const {bindToAction} = UI.UIUtils;
      const container = document.createElement('div');
      renderElementIntoDOM(container);
      const buttonRef = Lit.Directives.createRef<Buttons.Button.Button>();
      Lit.render(html`<devtools-button ${Lit.Directives.ref(buttonRef)} ${bindToAction(actionId)}></devtools-button>`,
                 container);

      const button = buttonRef.value;
      assert.exists(button);
      const action = UI.ActionRegistry.ActionRegistry.instance().getAction(actionId);
      return {button, container, action};
    }

    it('sets button properties from the action', () => {
      const {button, action} = setup();
      const innerButton = button.shadowRoot?.querySelector('button') as HTMLButtonElement;
      assert.strictEqual(innerButton.title, action.title());
      assert.strictEqual(button.getAttribute('aria-label'), action.title());
      assert.strictEqual(button.disabled, !action.enabled());
    });

    it('updates the button when the action\'s enabled state changes', () => {
      const {button, action} = setup();

      action.setEnabled(false);
      assert.isTrue(button.disabled);

      action.setEnabled(true);
      assert.isFalse(button.disabled);
    });

    it('removes the change listener when the button is removed from the DOM', () => {
      const {button, container, action} = setup();
      const spy = sinon.spy(action, 'removeEventListener');

      Lit.render(nothing, container);

      assert.isFalse(button.isConnected);
      sinon.assert.calledWith(spy, UI.ActionRegistration.Events.ENABLED);
    });

    it('supports child devtools-buttons as long-press options when toggled', () => {
      const clock = sinon.useFakeTimers({toFake: ['setTimeout']});
      try {
        const {bindToAction} = UI.UIUtils;
        const container = document.createElement('div');
        renderElementIntoDOM(container);
        const buttonRef = Lit.Directives.createRef<Buttons.Button.Button>();
        const onOptionClick = sinon.spy();
        const action = UI.ActionRegistry.ActionRegistry.instance().getAction(toggleActionId);
        action.setToggled(false);

        // clang-format off
        Lit.render(html`
          <devtools-button ${Lit.Directives.ref(buttonRef)} ${bindToAction(toggleActionId)}>
            <devtools-button title="Alternative option"
                             .iconName=${'stop'}
                             .variant=${Buttons.Button.Variant.TOOLBAR}
                             @click=${onOptionClick}></devtools-button>
          </devtools-button>`, container);
        // clang-format on

        const button = buttonRef.value;
        assert.exists(button);
        assert.isFalse(button.longClickable);

        action.setToggled(true);
        assert.isTrue(button.longClickable);

        button.dispatchEvent(new PointerEvent('pointerdown', {button: 0}));
        clock.runAll();

        const floatingToolbar = Array.from(document.body.children)
                                    .map(el => el.shadowRoot?.querySelector('devtools-toolbar[floating]'))
                                    .find(Boolean);
        assert.exists(floatingToolbar);
        const optionClones = floatingToolbar.querySelectorAll('devtools-button');
        assert.lengthOf(optionClones, 2);

        const altClone = Array.from(optionClones).find(b => b.title === 'Alternative option');
        assert.exists(altClone);
        for (const clone of optionClones) {
          clone.classList.remove('emulate-active');
        }
        altClone.dispatchEvent(new MouseEvent('mousemove', {bubbles: true, which: 1} as MouseEventInit));
        assert.isTrue(altClone.classList.contains('emulate-active'));

        document.documentElement.dispatchEvent(new MouseEvent('mouseup', {bubbles: true, which: 1} as MouseEventInit));
        sinon.assert.calledOnce(onOptionClick);

        action.setToggled(false);
        assert.isFalse(button.longClickable);
      } finally {
        clock.restore();
      }
    });
  });

  describe('HTMLElementWithLightDOMTemplate', () => {
    class TestElement extends UI.UIUtils.HTMLElementWithLightDOMTemplate {
      updates: Array<{node: string, attributeName: string|null}> = [];
      additions: Node[] = [];
      removals: Node[] = [];

      clear() {
        this.updates.splice(0);
        this.additions.splice(0);
        this.removals.splice(0);
      }
      override updateNode(node: Node, attributeName: string|null): void {
        this.updates.push({node: node.nodeName, attributeName});
      }

      override addNodes(nodes: NodeList|Node[]): void {
        this.additions.push(...nodes);
      }

      override removeNodes(nodes: NodeList|Node[]): void {
        this.removals.push(...nodes);
      }
    }
    customElements.define('test-element', TestElement);

    it('returns null when corresponding tree structures do not match', () => {
      const sourceRoot = document.createElement('div');
      const sourceRow = document.createElement('div');
      const sourceCell = document.createElement('div');
      sourceCell.textContent = 'cell';
      sourceRow.appendChild(sourceCell);
      sourceRoot.appendChild(sourceRow);

      const targetRoot = document.createElement('div');

      assert.isNull(
          UI.UIUtils.HTMLElementWithLightDOMTemplate.findCorrespondingElement(sourceCell, sourceRoot, targetRoot));
    });

    it('renders its input into a template', async () => {
      const container = document.createElement('div');
      Lit.render(html`
        <test-element
          .template=${html`
            <button id=button>button</button>
          `}></test-element>`,
                 container);
      const element = container.firstElementChild;
      assert.instanceOf(element, TestElement);
      assert.lengthOf(element.children, 1);
      const template = element.firstChild;
      assert.instanceOf(template, HTMLTemplateElement);
      const button = template.content.firstElementChild;
      assert.instanceOf(button, HTMLButtonElement);
      assert.strictEqual(button.id, 'button');
      assert.strictEqual(button.textContent, 'button');
    });

    it('observes its contents for modifications', async () => {
      const container = document.createElement('test-element');
      renderElementIntoDOM(container);
      assert.instanceOf(container, TestElement);

      const nodeContents = (nodes: Node[]) =>
          nodes.filter(node => node.nodeName !== '#comment').map(({nodeName,
                                                                   textContent}) => ({[nodeName]: textContent}));

      container.clear();
      Lit.render(html`<div>add</div>`, container);
      await raf();
      assert.deepEqual(nodeContents(container.additions), [{DIV: 'add'}]);
      assert.deepEqual(nodeContents(container.removals), []);
      assert.deepEqual(container.updates,
                       [{node: 'TEST-ELEMENT', attributeName: null}, {node: 'TEST-ELEMENT', attributeName: null}]);

      container.clear();
      Lit.render(html`<div attribute>add</div>`, container);
      await raf();
      assert.deepEqual(nodeContents(container.additions), [{DIV: 'add'}]);
      assert.deepEqual(nodeContents(container.removals), [{DIV: 'add'}]);
      assert.deepEqual(container.updates,
                       [{node: 'TEST-ELEMENT', attributeName: null}, {node: 'TEST-ELEMENT', attributeName: null}]);

      container.clear();
      Lit.render(html`<div attribute><p>inner</p></div>`, container);
      await raf();
      assert.deepEqual(nodeContents(container.additions), [{DIV: 'inner'}]);
      assert.deepEqual(nodeContents(container.removals), [{DIV: 'add'}]);
      assert.deepEqual(container.updates,
                       [{node: 'TEST-ELEMENT', attributeName: null}, {node: 'TEST-ELEMENT', attributeName: null}]);

      container.clear();
      Lit.render(nothing, container);
      await raf();
      assert.deepEqual(nodeContents(container.additions), []);
      assert.deepEqual(nodeContents(container.removals), [{DIV: 'inner'}]);
      assert.deepEqual(container.updates, [{node: 'TEST-ELEMENT', attributeName: null}]);
    });

    it('observes its attributes for modifications', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      Lit.render(html`
        <test-element ?attribute=${false}>
        </test-element>`,
                 container);

      await raf();
      {
        const element = container.querySelector('test-element');
        assert.instanceOf(element, TestElement);
        assert.deepEqual(element.additions, []);
        assert.deepEqual(element.removals, []);
        assert.deepEqual(element.updates, []);
      }

      Lit.render(html`
        <test-element ?attribute=${true}>
        </test-element>`,
                 container);

      await raf();
      {
        const element = container.querySelector('test-element');
        assert.instanceOf(element, TestElement);
        assert.deepEqual(element.additions, []);
        assert.deepEqual(element.removals, []);
        assert.deepEqual(element.updates, [{node: 'TEST-ELEMENT', attributeName: 'attribute'}]);
      }
    });

    it('uses InterceptBindingDirective', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      const onClick = () => {};

      const interception = sinon.stub(Lit.CustomDirectives.InterceptBindingDirective.prototype, 'render');

      Lit.render(html`
        <test-element
          .template=${html`<button @click=${onClick}>button</button>`}></test-element>`,
                 container);

      await raf();

      sinon.assert.calledOnceWithExactly(interception, onClick);
    });

    it('preserves slotted light DOM children when setting template', () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      const renderHost = (showSlotted: boolean) => {
        Lit.render(html`<test-element .template=${html`<span>inside</span>`}>${
                       showSlotted ? html`<div slot="header" class="slotted-header"></div>` : nothing}</test-element>`,
                   container);
      };

      renderHost(true);
      const el = container.querySelector('test-element');
      assert.exists(el);
      assert.exists(el.querySelector('.slotted-header'));
      assert.exists(el.querySelector('template')?.content.querySelector('span'));

      renderHost(false);
      assert.isNull(el.querySelector('.slotted-header'));
      assert.exists(el.querySelector('template')?.content.querySelector('span'));

      renderHost(true);
      assert.exists(el.querySelector('.slotted-header'));
      assert.exists(el.querySelector('template')?.content.querySelector('span'));
    });

    class TestLightDOMTemplate extends UI.UIUtils.HTMLElementWithLightDOMTemplate {}
    customElements.define('test-light-dom-template', TestLightDOMTemplate);

    it('correctly patches callables inside directives and iterables', async () => {
      const el = new TestLightDOMTemplate();
      const container = document.createElement('div');
      renderElementIntoDOM(container);
      container.appendChild(el);

      const items = ['a', 'b'];
      const clickHandler1 = sinon.spy();
      const clickHandler2 = sinon.spy();
      const handlers = [clickHandler1, clickHandler2];

      const renderFunction = (item: string, index: number) => {
        return html`<button @click=${handlers[index]}>${item}</button>`;
      };

      el.template = html`<div>
        ${Lit.Directives.repeat(items, item => item, renderFunction)}
      </div>`;

      await raf();

      const template = el.querySelector('template');
      assert.exists(template);
      const buttons = template.content.querySelectorAll('button');
      assert.lengthOf(buttons, 2);

      const clonedButton1 = UI.UIUtils.HTMLElementWithLightDOMTemplate.cloneNode(buttons[0]) as HTMLButtonElement;
      clonedButton1.click();
      sinon.assert.calledOnce(clickHandler1);

      const clonedButton2 = UI.UIUtils.HTMLElementWithLightDOMTemplate.cloneNode(buttons[1]) as HTMLButtonElement;
      clonedButton2.click();
      sinon.assert.calledOnce(clickHandler2);
    });

    it('correctly patches callables inside a directive returned by a callback', async () => {
      const el = new TestLightDOMTemplate();
      const container = document.createElement('div');
      renderElementIntoDOM(container);
      container.appendChild(el);

      const items = ['a'];
      const clickHandler = sinon.spy();

      class InnerDirective extends Lit.Directive.Directive {
        render(renderItem: () => Lit.LitTemplate) {
          return html`<div>${renderItem()}</div>`;
        }
      }
      const innerDirective = Lit.Directive.directive(InnerDirective);

      const renderFunction = () => {
        return innerDirective(() => html`<button @click=${clickHandler}></button>`);
      };

      el.template = html`<div>
        ${Lit.Directives.repeat(items, item => item, renderFunction)}
      </div>`;

      await raf();

      const template = el.querySelector('template');
      assert.exists(template);
      const button = template.content.querySelector('button');
      assert.exists(button);

      const clonedButton = UI.UIUtils.HTMLElementWithLightDOMTemplate.cloneNode(button) as HTMLButtonElement;
      clonedButton.click();
      sinon.assert.calledOnce(clickHandler);
    });

    it('does not patch native class constructors', async () => {
      const el = new TestLightDOMTemplate();
      const container = document.createElement('div');
      renderElementIntoDOM(container);
      container.appendChild(el);

      class MockWidget {}

      let instantiatedWidget: MockWidget|null = null;
      class WidgetDirective extends Lit.Directive.Directive {
        render(ctor: typeof MockWidget) {
          instantiatedWidget = new ctor();
          return Lit.nothing;
        }
      }
      const widget = Lit.Directive.directive(WidgetDirective);

      // If MockWidget was wrongly wrapped by patchingWrapper, ctor would be a regular function.
      // Calling `new ctor()` would invoke the wrapper, which calls `fn.apply(this, args)`.
      // Since fn is a native class constructor, fn.apply throws a TypeError.
      assert.doesNotThrow(() => {
        el.template = html`${widget(MockWidget)}`;
      });

      await raf();

      assert.instanceOf(instantiatedWidget, MockWidget);
    });

    it('synchronizes widget config updates to cloned template', async () => {
      class MockWidget extends UI.Widget.Widget {
        payload = '';
      }

      class TestComponent2 extends UI.UIUtils.HTMLElementWithLightDOMTemplate {}
      if (!customElements.get('test-component-reactivity')) {
        customElements.define('test-component-reactivity', TestComponent2);
      }

      const container = document.createElement('div');
      renderElementIntoDOM(container);

      function renderMockWidget(payload: string) {
        Lit.render(html`
          <test-component-reactivity
            .template=${
                       html`<devtools-widget ${
                           UI.Widget.widget(MockWidget, {payload})}></devtools-widget>`}></test-component-reactivity>`,
                   container);
      }

      renderMockWidget('initial');

      await raf();

      const el = container.querySelector('test-component-reactivity');
      assert.exists(el);
      const template = el.querySelector('template');
      assert.exists(template);
      const lightWidgetStr = template.content.querySelector('devtools-widget');
      assert.exists(lightWidgetStr);

      // Simulate DevTools cloning the template into a shadow root
      const shadowRootMock = document.createElement('div');
      container.appendChild(shadowRootMock);
      const shadowWidgetStr = UI.UIUtils.HTMLElementWithLightDOMTemplate.cloneNode(lightWidgetStr);
      shadowRootMock.appendChild(shadowWidgetStr);

      const widget = UI.Widget.Widget.get(shadowWidgetStr) as MockWidget;
      assert.instanceOf(widget, MockWidget);
      assert.strictEqual(widget.payload, 'initial');

      // Re-render with new payload
      renderMockWidget('updated');

      await raf();

      // The update is successfully synchronized to the clone!
      assert.strictEqual(widget.payload, 'updated');
    });

    it('synchronizes widget config updates to cloned template for CHILD bindings and caches the DOM node', async () => {
      class MockWidget extends UI.Widget.Widget {
        payload = '';
      }

      class TestComponentCHILD extends UI.UIUtils.HTMLElementWithLightDOMTemplate {}
      if (!customElements.get('test-component-reactivity-child')) {
        customElements.define('test-component-reactivity-child', TestComponentCHILD);
      }

      const container = document.createElement('div');
      renderElementIntoDOM(container);

      function renderMockWidget(payload: string) {
        Lit.render(html`
          <test-component-reactivity-child
            .template=${html`${UI.Widget.widget(MockWidget, {payload})}`}></test-component-reactivity-child>`,
                   container);
      }

      renderMockWidget('initial');

      await raf();

      const el = container.querySelector('test-component-reactivity-child');
      assert.exists(el);
      const template = el.querySelector('template');
      assert.exists(template);
      const lightWidgetStr = template.content.querySelector('devtools-widget');
      assert.exists(lightWidgetStr);

      // Simulate DevTools cloning the template into a shadow root
      const shadowRootMock = document.createElement('div');
      container.appendChild(shadowRootMock);
      const shadowWidgetStr = UI.UIUtils.HTMLElementWithLightDOMTemplate.cloneNode(lightWidgetStr);
      shadowRootMock.appendChild(shadowWidgetStr);

      const widget = UI.Widget.Widget.get(shadowWidgetStr) as MockWidget;
      assert.instanceOf(widget, MockWidget);
      assert.strictEqual(widget.payload, 'initial');

      // Re-render with new payload
      renderMockWidget('updated');

      await raf();

      // The update is successfully synchronized to the clone!
      assert.strictEqual(widget.payload, 'updated');

      // Also ensure it is the same DOM node
      const updatedLightWidgetStr = template.content.querySelector('devtools-widget');
      assert.strictEqual(updatedLightWidgetStr, lightWidgetStr,
                         'DOM node should be cached and reused for CHILD binding');
    });

    it('recreates the DOM node if widgetClass changes for CHILD bindings', async () => {
      class MockWidgetA extends UI.Widget.Widget {
        payload = '';
      }

      class MockWidgetB extends UI.Widget.Widget {
        payload = '';
      }

      class TestComponentCHILDClass extends UI.UIUtils.HTMLElementWithLightDOMTemplate {}
      if (!customElements.get('test-component-reactivity-child-class')) {
        customElements.define('test-component-reactivity-child-class', TestComponentCHILDClass);
      }

      const container = document.createElement('div');
      renderElementIntoDOM(container);

      type CommonMockWidget = MockWidgetA|MockWidgetB;
      let currentClass: UI.Widget.WidgetFactory<CommonMockWidget> = MockWidgetA;

      function renderMockWidget(payload: string) {
        Lit.render(html`
          <test-component-reactivity-child-class
            .template=${html`${UI.Widget.widget(currentClass, {payload})}`}></test-component-reactivity-child-class>`,
                   container);
      }

      renderMockWidget('initial');
      await raf();

      const el = container.querySelector('test-component-reactivity-child-class');
      assert.exists(el);
      const template = el.querySelector('template');
      assert.exists(template);

      const lightWidgetStrA = template.content.querySelector('devtools-widget');
      assert.exists(lightWidgetStrA);

      // Re-render with new class
      currentClass = MockWidgetB;
      renderMockWidget('updated class');
      await raf();

      const lightWidgetStrB = template.content.querySelector('devtools-widget');
      assert.exists(lightWidgetStrB);
      assert.notStrictEqual(lightWidgetStrB, lightWidgetStrA, 'DOM node should be recreated when widgetClass changes');

      // Test inline factory recreation tracking
      currentClass = (elem: HTMLElement): MockWidgetB => new MockWidgetB(elem);
      renderMockWidget('updated factory');
      await raf();

      const lightWidgetStrC = template.content.querySelector('devtools-widget');
      assert.exists(lightWidgetStrC);
      assert.notStrictEqual(lightWidgetStrC, lightWidgetStrB,
                            'DOM node should be recreated for the initial inline factory array format');

      const prevFactoryStrC = lightWidgetStrC;
      currentClass = (elem: HTMLElement): MockWidgetB => new MockWidgetB(elem);
      renderMockWidget('updated identical factory string');
      await raf();

      const lightWidgetStrD = template.content.querySelector('devtools-widget');
      assert.strictEqual(
          lightWidgetStrD, prevFactoryStrC,
          'DOM node should NOT be recreated if the identical inline factory stringified representations match');
    });

    it('prunes discarded clones not attached to a Document or DocumentFragment', () => {
      const original = document.createElement('div');
      const clone1 = UI.UIUtils.HTMLElementWithLightDOMTemplate.cloneNode(original);
      const clone2 = UI.UIUtils.HTMLElementWithLightDOMTemplate.cloneNode(original);

      // clone1 is attached to a DocumentFragment (e.g. ShadowRoot)
      const fragment = document.createDocumentFragment();
      fragment.appendChild(clone1);

      // clone2 is detached (root is itself), so only clone1 is returned
      const clones = UI.UIUtils.HTMLElementWithLightDOMTemplate.getClones(original);
      assert.deepEqual(clones, [clone1]);
      assert.isFalse(clones.includes(clone2));

      // clone1 is removed from fragment (now also detached)
      fragment.removeChild(clone1);
      assert.deepEqual(UI.UIUtils.HTMLElementWithLightDOMTemplate.getClones(original), []);
    });

    it('resolves clonedRef on cloned nodes and preserves callback identity across template patches', () => {
      const el = new TestLightDOMTemplate();
      const callback = sinon.spy();
      const itemCallback = sinon.spy();
      const spanRef = Lit.Directives.createRef<HTMLSpanElement>();

      const renderTemplate = (label: string): void => {
        el.template = html`<div>
          <span ${UI.UIUtils.clonedRef(callback)} ${UI.UIUtils.clonedRef(spanRef)}>${label}</span>
          ${
            Lit.Directives.repeat(['item'], item => item,
                                  item => html`<p ${UI.UIUtils.clonedRef(itemCallback)}>${item}:${label}</p>`)}
        </div>`;
      };

      renderTemplate('first');

      const template = el.querySelector('template');
      assert.exists(template);
      const templateSpan = template.content.querySelector('span');
      assert.exists(templateSpan);
      const templateParagraph = template.content.querySelector('p');
      assert.exists(templateParagraph);

      sinon.assert.notCalled(callback);
      sinon.assert.notCalled(itemCallback);
      assert.isUndefined(spanRef.value);

      const clonedSpan = UI.UIUtils.HTMLElementWithLightDOMTemplate.cloneNode(templateSpan);
      assert.instanceOf(clonedSpan, HTMLSpanElement);
      const clonedParagraph = UI.UIUtils.HTMLElementWithLightDOMTemplate.cloneNode(templateParagraph);
      assert.instanceOf(clonedParagraph, HTMLParagraphElement);

      assert.strictEqual(spanRef.value, clonedSpan);
      assert.deepEqual(callback.args, [[clonedSpan]]);
      assert.deepEqual(itemCallback.args, [[clonedParagraph]]);

      renderTemplate('second');

      assert.strictEqual(spanRef.value, clonedSpan);
      assert.deepEqual(callback.args, [[clonedSpan]]);
      assert.deepEqual(itemCallback.args, [[clonedParagraph]]);
    });

    it('resolves clonedRef at once when bound after the clone was made', () => {
      const el = new TestLightDOMTemplate();
      const callback = sinon.spy();
      const renderTemplate = (withRef: boolean): void => {
        el.template = html`<span ${withRef ? UI.UIUtils.clonedRef(callback) : Lit.nothing}>label</span>`;
      };

      renderTemplate(false);
      const templateSpan = el.querySelector('template')?.content.querySelector('span');
      assert.exists(templateSpan);
      const clonedSpan = UI.UIUtils.HTMLElementWithLightDOMTemplate.cloneNode(templateSpan);
      // Only live clones resolve.
      document.createDocumentFragment().appendChild(clonedSpan);
      sinon.assert.notCalled(callback);

      renderTemplate(true);
      assert.deepEqual(callback.args, [[clonedSpan]]);

      renderTemplate(false);
      assert.deepEqual(callback.args, [[clonedSpan], [undefined]]);
    });

    it('resolves clonedRef for clones that a host registers by other means', () => {
      const el = new TestLightDOMTemplate();
      const spanRef = Lit.Directives.createRef<HTMLSpanElement>();
      el.template = html`<span ${UI.UIUtils.clonedRef(spanRef)}>label</span>`;
      const templateSpan = el.querySelector('template')?.content.querySelector('span');
      assert.exists(templateSpan);

      const rendered = document.createElement('span');
      document.createDocumentFragment().appendChild(rendered);
      UI.UIUtils.HTMLElementWithLightDOMTemplate.registerClone(templateSpan, rendered);
      assert.strictEqual(spanRef.value, rendered);
      assert.deepEqual(UI.UIUtils.HTMLElementWithLightDOMTemplate.getClones(templateSpan), [rendered]);
    });

    it('populates children, event listeners, and widget config before invoking clonedRef callbacks', () => {
      class MockWidget extends UI.Widget.Widget {
        payload = '';
      }
      const el = new TestLightDOMTemplate();
      const clickHandler = sinon.spy();
      let callbackTextContent: string|null|undefined;
      let callbackWidgetConfig: unknown;
      const callback = sinon.spy((cloned?: Element) => {
        if (cloned instanceof HTMLElement) {
          callbackTextContent = cloned.textContent;
          callbackWidgetConfig = UI.Widget.widgetConfigs.get(cloned);
          cloned.click();
        }
      });

      el.template = html`<devtools-widget
        ${UI.Widget.widget(MockWidget, {
        payload: 'initial',
      })}
        ${UI.UIUtils.clonedRef(callback)}
        @click=${clickHandler}>label</devtools-widget>`;

      const templateWidget = el.querySelector('template')?.content.querySelector('devtools-widget');
      assert.exists(templateWidget);

      UI.UIUtils.HTMLElementWithLightDOMTemplate.cloneNode(templateWidget);

      sinon.assert.calledOnce(callback);
      assert.strictEqual(callbackTextContent, 'label');
      sinon.assert.calledOnce(clickHandler);
      assert.isDefined(callbackWidgetConfig);
    });
  });

  describe('clonedRef', () => {
    const {clonedRef, HTMLElementWithLightDOMTemplate} = UI.UIUtils;

    it('resolves Ref objects to cloned elements and updates on re-clone', () => {
      const container = document.createElement('div');
      const buttonRef = Lit.Directives.createRef<HTMLButtonElement>();
      render(html`<button ${clonedRef(buttonRef)}></button>`, container);
      const templateButton = container.querySelector('button');
      assert.exists(templateButton);
      assert.isUndefined(buttonRef.value);

      const clone1 = HTMLElementWithLightDOMTemplate.cloneNode(templateButton);
      assert.instanceOf(clone1, HTMLButtonElement);
      assert.strictEqual(buttonRef.value, clone1);

      const clone2 = HTMLElementWithLightDOMTemplate.cloneNode(templateButton);
      assert.instanceOf(clone2, HTMLButtonElement);
      assert.strictEqual(buttonRef.value, clone2);
    });

    it('calls ref callbacks with undefined before a new clone', () => {
      const container = document.createElement('div');
      const callback = sinon.spy();
      render(html`<button ${clonedRef(callback)}></button>`, container);
      const templateButton = container.querySelector('button');
      assert.exists(templateButton);
      sinon.assert.notCalled(callback);

      const clone1 = HTMLElementWithLightDOMTemplate.cloneNode(templateButton);
      assert.instanceOf(clone1, HTMLButtonElement);
      assert.deepEqual(callback.args, [[clone1]]);

      const clone2 = HTMLElementWithLightDOMTemplate.cloneNode(templateButton);
      assert.instanceOf(clone2, HTMLButtonElement);
      assert.deepEqual(callback.args, [[clone1], [undefined], [clone2]]);
    });

    it('switches callbacks and Ref objects across renders using the active clone', () => {
      const container = document.createElement('div');
      const callback1 = sinon.spy();
      const callback2 = sinon.spy();
      const buttonRef = Lit.Directives.createRef<HTMLButtonElement>();
      const renderButton = (refValue: Lit.Directives.RefOrCallback): void => {
        render(html`<button ${clonedRef(refValue)}></button>`, container);
      };

      renderButton(callback1);
      const templateButton = container.querySelector('button');
      assert.exists(templateButton);
      const clone = HTMLElementWithLightDOMTemplate.cloneNode(templateButton);
      assert.instanceOf(clone, HTMLButtonElement);
      // The lazy lookup for a new ref only returns live clones.
      document.createDocumentFragment().appendChild(clone);
      assert.deepEqual(callback1.args, [[clone]]);

      renderButton(callback2);
      assert.deepEqual(callback1.args, [[clone], [undefined]]);
      assert.deepEqual(callback2.args, [[clone]]);

      renderButton(buttonRef);
      assert.deepEqual(callback2.args, [[clone], [undefined]]);
      assert.strictEqual(buttonRef.value, clone);
    });

    it('clears stale Ref values when bound to an uncloned element', () => {
      const container1 = document.createElement('div');
      const container2 = document.createElement('div');
      const buttonRef = Lit.Directives.createRef<HTMLButtonElement>();

      render(html`<button ${clonedRef(buttonRef)}></button>`, container1);
      const templateButton1 = container1.querySelector('button');
      assert.exists(templateButton1);
      const clone1 = HTMLElementWithLightDOMTemplate.cloneNode(templateButton1);
      assert.instanceOf(clone1, HTMLButtonElement);
      assert.strictEqual(buttonRef.value, clone1);

      render(html`<button ${clonedRef(buttonRef)}></button>`, container2);
      assert.isUndefined(buttonRef.value);
    });

    it('clears references when an element or directive disconnects', () => {
      const spanContainer = document.createElement('div');
      const callback = sinon.spy();
      const renderSpan = (selected: boolean): void => {
        render(html`<span ${selected ? clonedRef(callback) : Lit.nothing}></span>`, spanContainer);
      };

      renderSpan(true);
      const templateSpan = spanContainer.querySelector('span');
      assert.exists(templateSpan);
      const clonedSpan = HTMLElementWithLightDOMTemplate.cloneNode(templateSpan);
      assert.instanceOf(clonedSpan, HTMLSpanElement);
      assert.deepEqual(callback.args, [[clonedSpan]]);

      renderSpan(false);
      assert.deepEqual(callback.args, [[clonedSpan], [undefined]]);

      // A clone of an element without a connected directive does not call the callback.
      HTMLElementWithLightDOMTemplate.cloneNode(templateSpan);
      assert.deepEqual(callback.args, [[clonedSpan], [undefined]]);

      const buttonContainer = document.createElement('div');
      const buttonRef = Lit.Directives.createRef<HTMLButtonElement>();
      const renderButton = (active: boolean): void => {
        render(html`${active ? html`<button ${clonedRef(buttonRef)}></button>` : Lit.nothing}`, buttonContainer);
      };

      renderButton(true);
      const templateButton = buttonContainer.querySelector('button');
      assert.exists(templateButton);
      const clonedButton = HTMLElementWithLightDOMTemplate.cloneNode(templateButton);
      assert.instanceOf(clonedButton, HTMLButtonElement);
      assert.strictEqual(buttonRef.value, clonedButton);

      renderButton(false);
      assert.isUndefined(buttonRef.value);
    });

    it('throws when used outside an element position', () => {
      const container = document.createElement('div');
      assert.throws(() => render(html`<div title=${clonedRef()}></div>`, container), /must be bound to an element/);
      assert.throws(() => render(html`<div>${clonedRef()}</div>`, container), /must be bound to an element/);
    });

    it('restores the ref and receives new clones after the directive reconnects', () => {
      const container = document.createElement('div');
      const callback = sinon.spy();
      const part = render(html`<button ${clonedRef(callback)}></button>`, container);
      const templateButton = container.querySelector('button');
      assert.exists(templateButton);
      const clone1 = HTMLElementWithLightDOMTemplate.cloneNode(templateButton);
      document.createDocumentFragment().appendChild(clone1);
      assert.deepEqual(callback.args, [[clone1]]);

      // Disconnecting the part disconnects the directive and keeps the template DOM.
      part.setConnected(false);
      assert.deepEqual(callback.args, [[clone1], [undefined]]);
      HTMLElementWithLightDOMTemplate.cloneNode(templateButton);
      assert.deepEqual(callback.args, [[clone1], [undefined]]);

      // On reconnect the directive resolves the live clone again and receives new clones.
      part.setConnected(true);
      assert.deepEqual(callback.args, [[clone1], [undefined], [clone1]]);
      const clone2 = HTMLElementWithLightDOMTemplate.cloneNode(templateButton);
      assert.deepEqual(callback.args, [[clone1], [undefined], [clone1], [undefined], [clone2]]);
    });
  });

  describe('animateOn', () => {
    it('triggers an animation when the condition transitions from false to true', () => {
      const {animateOn} = UI.UIUtils;
      const container = document.createElement('div');
      const className = 'animate-me';

      function render(condition: boolean) {
        Lit.render(html`<div ${animateOn(condition, className)}></div>`, container);
      }

      render(false);
      const div = container.firstElementChild as HTMLElement;
      assert.isFalse(div.classList.contains(className));

      render(true);
      assert.isTrue(div.classList.contains(className));
    });

    it('does not trigger an animation when the condition remains true', () => {
      const {animateOn} = UI.UIUtils;
      const container = document.createElement('div');
      const className = 'animate-me';

      function render(condition: boolean) {
        Lit.render(html`<div ${animateOn(condition, className)}></div>`, container);
      }

      render(true);
      const div = container.firstElementChild as HTMLElement;
      assert.isTrue(div.classList.contains(className));

      // Manually remove the class to see if it gets re-added
      div.classList.remove(className);

      render(true);
      assert.isFalse(div.classList.contains(className));
    });

    it('does not trigger an animation when the condition remains false', () => {
      const {animateOn} = UI.UIUtils;
      const container = document.createElement('div');
      const className = 'animate-me';

      function render(condition: boolean) {
        Lit.render(html`<div ${animateOn(condition, className)}></div>`, container);
      }

      render(false);
      const div = container.firstElementChild as HTMLElement;
      assert.isFalse(div.classList.contains(className));

      render(false);
      assert.isFalse(div.classList.contains(className));
    });

    it('does not trigger an animation when the condition transitions from true to false', () => {
      const {animateOn} = UI.UIUtils;
      const container = document.createElement('div');
      const className = 'animate-me';

      function render(condition: boolean) {
        Lit.render(html`<div ${animateOn(condition, className)}></div>`, container);
      }

      render(true);
      const div = container.firstElementChild as HTMLElement;
      assert.isTrue(div.classList.contains(className));

      // Manually remove the class
      div.classList.remove(className);

      render(false);
      assert.isFalse(div.classList.contains(className));
    });

    it('triggers an animation when it transitions from false to true, then false, then true again', () => {
      const {animateOn} = UI.UIUtils;
      const container = document.createElement('div');
      const className = 'animate-me';

      function render(condition: boolean) {
        Lit.render(html`<div ${animateOn(condition, className)}></div>`, container);
      }

      render(false);
      const div = container.firstElementChild as HTMLElement;
      assert.isFalse(div.classList.contains(className));

      render(true);
      assert.isTrue(div.classList.contains(className));

      div.classList.remove(className);
      render(false);
      assert.isFalse(div.classList.contains(className));

      render(true);
      assert.isTrue(div.classList.contains(className));
    });
  });

  describe('deepElementFromEvent', () => {
    function setupShadowButtonWithOriginBanner() {
      const container = document.createElement('div');
      const originBanner = document.createElement('div');
      originBanner.style.position = 'fixed';
      originBanner.style.left = '0';
      originBanner.style.top = '0';
      originBanner.style.width = '40px';
      originBanner.style.height = '20px';
      originBanner.style.zIndex = '1000';

      const host = document.createElement('div');
      host.style.position = 'fixed';
      host.style.left = '60px';
      host.style.top = '50px';
      host.style.width = '40px';
      host.style.height = '20px';
      host.style.zIndex = '1000';
      const shadowRoot = host.attachShadow({mode: 'open'});
      const innerButton = document.createElement('button');
      innerButton.style.display = 'block';
      innerButton.style.margin = '0';
      innerButton.style.padding = '0';
      innerButton.style.border = '0';
      innerButton.style.width = '40px';
      innerButton.style.height = '20px';
      shadowRoot.appendChild(innerButton);

      container.append(originBanner, host);
      renderElementIntoDOM(container);
      return {originBanner, host, innerButton};
    }

    it('returns the composed shadow target for dispatched zero-coordinate MouseEvents instead of the element at (0, 0)',
       () => {
         const {originBanner, host, innerButton} = setupShadowButtonWithOriginBanner();
         assert.strictEqual(document.elementFromPoint(0, 0), originBanner);
         const resolvedTargets: Array<Node|null> = [];
         host.addEventListener('click', event => {
           resolvedTargets.push(UI.UIUtils.deepElementFromEvent(event));
         });

         innerButton.click();

         assert.lengthOf(resolvedTargets, 1);
         assert.strictEqual(resolvedTargets[0], innerButton);
       });

    it('returns null once a zero-coordinate MouseEvent finishes dispatch instead of hitting (0, 0)', () => {
      const {originBanner, host, innerButton} = setupShadowButtonWithOriginBanner();
      assert.strictEqual(document.elementFromPoint(0, 0), originBanner);
      const event = new MouseEvent('contextmenu', {bubbles: true, composed: true});
      innerButton.dispatchEvent(event);

      assert.strictEqual(event.target, host);
      assert.strictEqual(event.which, 1);
      assert.isNull(UI.UIUtils.deepElementFromEvent(event));
    });

    it('pierces shadow roots at event coordinates when pointer coordinates are present', () => {
      const {host, innerButton} = setupShadowButtonWithOriginBanner();
      const resolvedTargets: Array<Node|null> = [];
      host.addEventListener('click', event => {
        resolvedTargets.push(UI.UIUtils.deepElementFromEvent(event));
      });
      const rect = innerButton.getBoundingClientRect();

      host.dispatchEvent(new MouseEvent('click', {
        bubbles: true,
        clientX: Math.round(rect.left + rect.width / 2),
        clientY: Math.round(rect.top + rect.height / 2),
      }));

      assert.lengthOf(resolvedTargets, 1);
      assert.strictEqual(resolvedTargets[0], innerButton);
    });
  });
});

describe('bindToSetting (string)', () => {
  function setup(opts: UI.UIUtils.BindToSettingOpts = {}) {
    const {bindToSetting} = UI.UIUtils;
    const setting = createFakeSetting<string>('fake-setting', 'defaultValue');
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    const inputRef = Lit.Directives.createRef<HTMLInputElement>();
    const render = () => {
      Lit.render(html`<input ${Lit.Directives.ref(inputRef)} ${bindToSetting(setting, opts)}>`, container);
    };
    render();

    const input = inputRef.value;
    assert.exists(input);

    return {input, setting, container, render};
  }

  it('shows the current value on initial render', () => {
    const {input} = setup();

    assert.strictEqual(input.value, 'defaultValue');
  });

  it('adds jslog for tracking changes', async () => {
    const {input} = setup();

    assert.strictEqual(input.getAttribute('jslog'), 'Toggle; context: fake-setting; track: change');
  });

  it('does not add jslog if disabled via options', async () => {
    const {input} = setup({jslog: false});

    assert.isNull(input.getAttribute('jslog'));
  });

  it('changes the setting when the input changes', () => {
    const {setting, input} = setup();

    input.value = 'new value via user edit';
    input.dispatchEvent(new Event('change'));

    assert.strictEqual(setting.get(), 'new value via user edit');
  });

  it('does not change the setting on Enter during IME composition', () => {
    const {setting, input} = setup();

    input.value = 'uncommitted composition';
    const composingEvent = new KeyboardEvent('keydown', {key: 'Enter', cancelable: true, isComposing: true});
    input.dispatchEvent(composingEvent);

    assert.strictEqual(setting.get(), 'defaultValue');
    assert.isFalse(composingEvent.defaultPrevented);

    input.value = 'committed value';
    const enterEvent = new KeyboardEvent('keydown', {key: 'Enter', cancelable: true, isComposing: false});
    input.dispatchEvent(enterEvent);

    assert.strictEqual(setting.get(), 'committed value');
    assert.isTrue(enterEvent.defaultPrevented);
  });

  it('changes the input when the setting changes', () => {
    const {setting, input} = setup();

    setting.set('new value via change listener');

    assert.strictEqual(input.value, 'new value via change listener');
  });

  it('does not change the setting when validation fails', () => {
    const {setting, input} = setup({validator: arg => /[0-9]+/.test(arg)});

    input.value = 'text must not update the setting';
    input.dispatchEvent(new Event('change'));

    assert.strictEqual(setting.get(), 'defaultValue');

    input.value = '42';
    input.dispatchEvent(new Event('change'));

    assert.strictEqual(setting.get(), '42');
  });

  it('removes the change listener when the input is removed from the DOM', () => {
    const {setting, input, container} = setup();
    Lit.render(nothing, container);

    setting.set('new value via change listener');

    assert.isFalse(input.isConnected);
    assert.strictEqual(input.value, 'defaultValue');

    input.value = 'new value via user edit';
    input.dispatchEvent(new Event('change'));

    assert.strictEqual(setting.get(), 'new value via change listener');
  });

  it('does not stack listeners across multiple renders', () => {
    const {setting, input, render} = setup();
    const setSpy = sinon.spy(setting, 'set');
    for (let i = 0; i < 4; i++) {
      render();
    }

    input.value = 'new value via user edit';
    input.dispatchEvent(new Event('change'));

    sinon.assert.calledOnceWithExactly(setSpy, 'new value via user edit');
  });
});

describe('bindToSetting (boolean)', () => {
  function setup(opts: UI.UIUtils.BindToSettingOpts = {}) {
    const {bindToSetting} = UI.UIUtils;
    const setting = createFakeSetting<boolean>('fake-setting', true);
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    const inputRef = Lit.Directives.createRef<UI.UIUtils.CheckboxLabel>();
    const render = () => {
      Lit.render(
          html`<devtools-checkbox ${Lit.Directives.ref(inputRef)} ${bindToSetting(setting, opts)}></devtools-checkbox>`,
          container);
    };
    render();

    const input = inputRef.value;
    assert.exists(input);

    return {input, setting, container, render};
  }

  it('shows the current value on initial render', () => {
    const {input} = setup();

    assert.isTrue(input.checked);
  });

  it('adds jslog for tracking changes', async () => {
    const {input} = setup();

    assert.strictEqual(input.getAttribute('jslog'), 'Toggle; context: fake-setting; track: change');
  });

  it('does not add jslog if disabled via options', async () => {
    const {input} = setup({jslog: false});

    assert.isNull(input.getAttribute('jslog'));
  });

  it('changes the setting when the checkbox changes', () => {
    const {input, setting} = setup();

    input.checked = false;
    input.dispatchEvent(new Event('change'));

    assert.isFalse(setting.get());
  });

  it('changes the checkbox when the setting changes', () => {
    const {input, setting} = setup();

    setting.set(false);

    assert.isFalse(input.checked);
  });

  it('removes the change listener when the input is removed from the DOM', () => {
    const {setting, input, container} = setup();
    Lit.render(nothing, container);

    setting.set(false);

    assert.isFalse(input.isConnected);
    assert.isTrue(input.checked);

    input.checked = true;
    input.dispatchEvent(new Event('change'));

    assert.isFalse(setting.get());
  });

  it('does not stack listeners across multiple renders', () => {
    const {setting, input, render} = setup();
    const setSpy = sinon.spy(setting, 'set');
    for (let i = 0; i < 4; i++) {
      render();
    }

    input.checked = false;
    input.dispatchEvent(new Event('change'));

    sinon.assert.calledOnceWithExactly(setSpy, false);
  });
});

describe('bindToSetting (devtools-button)', () => {
  setupLocaleHooks();

  function setup(opts: UI.UIUtils.BindToSettingOpts = {}) {
    const {bindToSetting} = UI.UIUtils;
    const setting = createFakeSetting<boolean>('fake-setting', true);
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    const inputRef = Lit.Directives.createRef<Buttons.Button.Button>();
    Lit.render(
        html`<devtools-button ${Lit.Directives.ref(inputRef)} ${bindToSetting(setting, opts)}></devtools-button>`,
        container);

    const input = inputRef.value;
    assert.exists(input);

    return {input, setting, container};
  }

  it('shows the current value on initial render', () => {
    const {input} = setup();

    assert.isTrue(input.toggled);
  });

  it('adds jslog for tracking changes', () => {
    const {input} = setup();

    assert.strictEqual(input.getAttribute('jslog'), 'Toggle; context: fake-setting; track: click');
  });

  it('does not add jslog if disabled via options', () => {
    const {input} = setup({jslog: false});

    assert.isNull(input.getAttribute('jslog'));
  });

  it('changes the setting when the button is clicked', () => {
    const {input, setting} = setup();

    input.click();

    assert.isFalse(setting.get());
  });

  it('changes the button when the setting changes', () => {
    const {input, setting} = setup();

    setting.set(false);

    assert.isFalse(input.toggled);
  });

  it('removes the change listener when the input is removed from the DOM', () => {
    const {setting, input, container} = setup();
    Lit.render(nothing, container);

    setting.set(false);

    assert.isFalse(input.isConnected);
    assert.isTrue(input.toggled);
  });
});

describe('bindToSetting (select)', () => {
  setupLocaleHooks();

  function setup(opts: UI.UIUtils.BindToSettingOpts = {}, initialValue = 'a') {
    const {bindToSetting} = UI.UIUtils;
    const setting = createFakeSetting<string>('fake-setting', initialValue);
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    const selectRef = Lit.Directives.createRef<HTMLSelectElement>();
    Lit.render(html`
          <select ${Lit.Directives.ref(selectRef)} ${bindToSetting(setting, opts)}>
            <option value="a">A</option>
            <option value="b">B</option>
          </select>
        `,
               container);

    const select = selectRef.value;
    assert.isOk(select);

    return {select, setting, container};
  }

  it('shows the current value on initial render', () => {
    const {select} = setup({}, 'b');

    assert.strictEqual(select.value, 'b');
  });

  it('adds jslog for tracking changes', () => {
    const {select} = setup();

    assert.strictEqual(select.getAttribute('jslog'), 'DropDown; context: fake-setting; track: change');
  });

  it('does not add jslog if disabled via options', () => {
    const {select} = setup({jslog: false});

    assert.isNull(select.getAttribute('jslog'));
  });

  it('changes the setting when the select changes', () => {
    const {select, setting} = setup();

    select.value = 'b';
    select.dispatchEvent(new Event('change'));

    assert.strictEqual(setting.get(), 'b');
  });

  it('changes the select when the setting changes', () => {
    const {select, setting} = setup();

    setting.set('b');

    assert.strictEqual(select.value, 'b');
  });

  it('removes the change listener when the select is removed from the DOM', () => {
    const {setting, select, container} = setup();
    Lit.render(nothing, container);

    setting.set('b');

    assert.isFalse(select.isConnected);
    assert.strictEqual(select.value, 'a');
  });
});

describe('CheckboxLabel', () => {
  it('can be unchecked after the user checked it', () => {
    const checkbox = document.createElement('devtools-checkbox');
    renderElementIntoDOM(checkbox);
    checkbox.click();
    assert.isTrue(checkbox.checked);

    checkbox.checked = false;

    assert.isFalse(checkbox.checked);
  });

  it('can be made indeterminate again after the user clicked it', () => {
    const checkbox = document.createElement('devtools-checkbox');
    renderElementIntoDOM(checkbox);
    checkbox.indeterminate = true;
    checkbox.click();
    assert.isFalse(checkbox.indeterminate);

    checkbox.indeterminate = true;

    assert.isTrue(checkbox.indeterminate);
  });

  it('treats a non-boolean falsy checked value as unchecked instead of toggling', () => {
    const checkbox = document.createElement('devtools-checkbox');
    checkbox.checked = true;
    assert.isTrue(checkbox.checked);

    checkbox.checked = undefined as unknown as boolean;
    assert.isFalse(checkbox.checked);

    checkbox.checked = undefined as unknown as boolean;
    assert.isFalse(checkbox.checked);
  });

  it('stays unchecked across re-renders of a .checked binding that is undefined', () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    function renderCheckbox(checked: boolean|undefined): void {
      Lit.render(html`<devtools-checkbox .checked=${checked}>Label</devtools-checkbox>`, container);
    }

    renderCheckbox(true);
    renderCheckbox(undefined);
    const checkbox = querySelectorErrorOnMissing<UI.UIUtils.CheckboxLabel>(container, 'devtools-checkbox');
    assert.isFalse(checkbox.checked);

    renderCheckbox(false);
    renderCheckbox(undefined);
    assert.isFalse(checkbox.checked);
  });

  it('replaces the internal input with a new one when jslogContext changes', () => {
    const checkbox = document.createElement('devtools-checkbox');
    renderElementIntoDOM(checkbox);
    checkbox.checked = true;
    checkbox.disabled = false;
    checkbox.indeterminate = true;
    checkbox.name = 'test-name';
    checkbox.title = 'test-title';
    checkbox.ariaLabel = 'test-aria-label';
    checkbox.small = true;

    const firstInput = checkbox.shadowRoot?.querySelector('input');
    assert.exists(firstInput);
    assert.isNull(firstInput.getAttribute('jslog'));

    checkbox.focus();
    assert.strictEqual(checkbox.shadowRoot?.activeElement, firstInput);

    checkbox.jslogContext = 'test-context';
    const secondInput = checkbox.shadowRoot?.querySelector('input');
    assert.exists(secondInput);
    assert.notStrictEqual(secondInput, firstInput);
    assert.isFalse(firstInput.isConnected);
    assert.strictEqual(checkbox.jslogContext, 'test-context');
    assert.strictEqual(secondInput.getAttribute('jslog'), 'Toggle; track: change; context: test-context');
    assert.isTrue(secondInput.checked);
    assert.isFalse(secondInput.disabled);
    assert.isTrue(secondInput.indeterminate);
    assert.strictEqual(secondInput.name, 'test-name');
    assert.strictEqual(secondInput.title, 'test-title');
    assert.strictEqual(secondInput.ariaLabel, 'test-aria-label');
    assert.isTrue(secondInput.classList.contains('small'));
    assert.strictEqual(checkbox.shadowRoot?.activeElement, secondInput);

    // Setting the same jslogContext keeps the existing internal input.
    checkbox.jslogContext = 'test-context';
    assert.strictEqual(checkbox.shadowRoot?.querySelector('input'), secondInput);

    // Change events on the replaced input still propagate from the host element.
    const changeSpy = sinon.spy();
    checkbox.addEventListener('change', changeSpy);
    secondInput.dispatchEvent(new Event('change'));
    sinon.assert.calledOnce(changeSpy);

    checkbox.jslogContext = undefined;
    const thirdInput = checkbox.shadowRoot?.querySelector('input');
    assert.exists(thirdInput);
    assert.notStrictEqual(thirdInput, secondInput);
    assert.isNull(checkbox.jslogContext);
    assert.isNull(thirdInput.getAttribute('jslog'));
  });
});

describe('bindCheckbox', () => {
  function setup() {
    const setting = createFakeSetting<boolean>('fake-setting', true);
    const input = document.createElement('devtools-checkbox');
    UI.UIUtils.bindCheckbox(input, setting);

    return {setting, input};
  }

  it('shows the current value on initial render', () => {
    const {input} = setup();

    assert.isTrue(input.checked);
  });

  it('changes the setting when the checkbox changes', () => {
    const {input, setting} = setup();

    input.checked = false;
    input.dispatchEvent(new Event('change'));

    assert.isFalse(setting.get());
  });

  it('changes the checkbox when the setting changes', () => {
    const {input, setting} = setup();

    setting.set(false);

    assert.isFalse(input.checked);
  });

  describe('asyncFragmentLabel', () => {
    setupLocaleHooks();

    it('returns "Async call" if description is missing', () => {
      const stackTrace = StubStackTrace.create([], [{description: '', frames: []}]);
      assert.strictEqual(UI.UIUtils.asyncFragmentLabel(stackTrace, stackTrace.asyncFragments[0]), 'Async call');
    });

    it('returns the description as is for other descriptions', () => {
      const stackTrace = StubStackTrace.create([], [{description: 'Other description', frames: []}]);
      assert.strictEqual(UI.UIUtils.asyncFragmentLabel(stackTrace, stackTrace.asyncFragments[0]), 'Other description');
    });

    it('returns "Promise resolved (async)" if description is "Promise.resolve"', () => {
      const stackTrace = StubStackTrace.create([], [{description: 'Promise.resolve', frames: []}]);
      assert.strictEqual(UI.UIUtils.asyncFragmentLabel(stackTrace, stackTrace.asyncFragments[0]),
                         'Promise resolved (async)');
    });

    it('returns "Promise rejected (async)" if description is "Promise.reject"', () => {
      const stackTrace = StubStackTrace.create([], [{description: 'Promise.reject', frames: []}]);
      assert.strictEqual(UI.UIUtils.asyncFragmentLabel(stackTrace, stackTrace.asyncFragments[0]),
                         'Promise rejected (async)');
    });

    it('returns "await in <functionName>" if description is "await" and there is a previous frame', () => {
      const stackTrace = StubStackTrace.create(['url:1:functionName:10:1'], [{description: 'await', frames: []}]);
      assert.strictEqual(UI.UIUtils.asyncFragmentLabel(stackTrace, stackTrace.asyncFragments[0]),
                         'await in functionName');
    });

    it('returns "await" if description is "await" and there is no previous frame', () => {
      const stackTrace = StubStackTrace.create([], [{description: 'await', frames: []}]);
      assert.strictEqual(UI.UIUtils.asyncFragmentLabel(stackTrace, stackTrace.asyncFragments[0]), 'await');
    });

    it('returns "await in <functionName>" if description is "await" and the previous frame is another async fragment',
       () => {
         const stackTrace = StubStackTrace.create([], [
           {description: 'someAsyncCall', frames: ['url:1:asyncFunction:10:1']},
           {description: 'await', frames: []},
         ]);
         assert.strictEqual(UI.UIUtils.asyncFragmentLabel(stackTrace, stackTrace.asyncFragments[1]),
                            'await in asyncFunction');
       });
  });

  describe('maybeCreateNewBadge', () => {
    const promotionId = 'test-promotion-new-badge';
    setupLocaleHooks();

    beforeEach(() => {
      localStorage.removeItem(promotionId);
    });

    afterEach(() => {
      localStorage.removeItem(promotionId);
    });

    it('returns a new-badge template when the promotion should be shown', () => {
      const badgeTemplate = UI.UIUtils.maybeCreateNewBadge(promotionId);
      assert.isOk(badgeTemplate);

      const container = document.createElement('div');
      render(badgeTemplate, container);
      const badge = querySelectorErrorOnMissing(container, '.new-badge');
      assert.strictEqual(badge.textContent, 'NEW');
      assert.strictEqual(badge.getAttribute('jslog'), 'Badge; context: new-badge');
    });

    it('returns undefined when the promotion should not be shown', () => {
      sinon.stub(UI.UIUtils.PromotionManager.prototype, 'maybeShowPromotion').withArgs(promotionId).returns(false);

      assert.isUndefined(UI.UIUtils.maybeCreateNewBadge(promotionId));
    });
  });
});

describe('element value modifications', () => {
  function keyEvent(key: string,
                    modifiers: {ctrlEquivalent?: boolean, shift?: boolean, alt?: boolean} = {}): KeyboardEvent {
    const isMac = Host.Platform.isMac();
    return new KeyboardEvent('keydown', {
      key,
      ctrlKey: Boolean(modifiers.ctrlEquivalent) && !isMac,
      metaKey: Boolean(modifiers.ctrlEquivalent) && isMac,
      shiftKey: Boolean(modifiers.shift),
      altKey: Boolean(modifiers.alt),
      bubbles: true,
      cancelable: true,
    });
  }

  describe('getValueModificationDirection', () => {
    it('maps arrow and page keys to a direction', () => {
      assert.strictEqual(UI.UIUtils.getValueModificationDirection(keyEvent('ArrowUp')), 'Up');
      assert.strictEqual(UI.UIUtils.getValueModificationDirection(keyEvent('PageUp')), 'Up');
      assert.strictEqual(UI.UIUtils.getValueModificationDirection(keyEvent('ArrowDown')), 'Down');
      assert.strictEqual(UI.UIUtils.getValueModificationDirection(keyEvent('PageDown')), 'Down');
      assert.isNull(UI.UIUtils.getValueModificationDirection(keyEvent('Enter')));
    });
  });

  describe('createReplacementString', () => {
    it('increments and decrements hex colors per channel with modifier keys', () => {
      assert.strictEqual(UI.UIUtils.createReplacementString('#FF2', keyEvent('PageUp')), '#FF3');
      // Ctrl/Cmd adds 1 to the red channel and Shift adds 1 to the green channel.
      assert.strictEqual(
          UI.UIUtils.createReplacementString('#FF3', keyEvent('ArrowDown', {ctrlEquivalent: true, shift: true})),
          '#EE3');
      assert.strictEqual(UI.UIUtils.createReplacementString('#FF3', keyEvent('ArrowDown', {alt: true})), '#FF2');
      assert.strictEqual(UI.UIUtils.createReplacementString('#001100', keyEvent('PageUp', {shift: true})), '#001200');
      // The result is clamped and keeps the original length.
      assert.strictEqual(UI.UIUtils.createReplacementString('#FFF', keyEvent('ArrowUp')), '#FFF');
      assert.strictEqual(UI.UIUtils.createReplacementString('#001', keyEvent('ArrowDown', {alt: true})), '#000');
      // Hex values that are neither rgb nor rrggbb are left alone.
      assert.isNull(UI.UIUtils.createReplacementString('#FFFF', keyEvent('ArrowUp')));
    });

    it('increments numbers by 0.1 with Alt, 1 without modifiers, 10 with Shift and 100 with Ctrl/Cmd', () => {
      assert.strictEqual(UI.UIUtils.createReplacementString('.5', keyEvent('ArrowUp', {alt: true})), '0.6');
      assert.strictEqual(UI.UIUtils.createReplacementString('0.6', keyEvent('ArrowUp')), '1.6');
      assert.strictEqual(UI.UIUtils.createReplacementString('1.6', keyEvent('PageUp', {shift: true})), '11.6');
      assert.strictEqual(UI.UIUtils.createReplacementString('11.6px', keyEvent('PageDown', {ctrlEquivalent: true})),
                         '-88.4px');
    });

    it('leaves numbers that cannot be represented without an exponent unchanged', () => {
      assert.isNull(UI.UIUtils.createReplacementString('1000000000000000065537deg', keyEvent('ArrowUp')));
      assert.isNull(UI.UIUtils.createReplacementString('1000000000000000065537deg', keyEvent('PageUp')));
    });
  });

  describe('modifiedFloatNumber', () => {
    it('applies modifier deltas, multipliers and ranges', () => {
      assert.strictEqual(UI.UIUtils.modifiedFloatNumber(0.5, keyEvent('ArrowUp', {alt: true})), 0.6);
      assert.strictEqual(UI.UIUtils.modifiedFloatNumber(0.6, keyEvent('ArrowUp')), 1.6);
      assert.strictEqual(UI.UIUtils.modifiedFloatNumber(1.6, keyEvent('PageUp', {shift: true})), 11.6);
      assert.strictEqual(UI.UIUtils.modifiedFloatNumber(1, keyEvent('ArrowDown'), 0.5), 0.5);
      assert.strictEqual(UI.UIUtils.modifiedFloatNumber(0.5, keyEvent('ArrowDown'), undefined, {min: 0}), 0);
      assert.isNull(UI.UIUtils.modifiedFloatNumber(1e21, keyEvent('ArrowUp')));
      assert.isNull(UI.UIUtils.modifiedFloatNumber(1, keyEvent('Enter')));
    });
  });

  describe('handleElementValueModifications', () => {
    function setup(text: string, caretOffset: number): {element: HTMLElement, press: (event: KeyboardEvent) => void} {
      const element = document.createElement('span');
      element.textContent = text;
      renderElementIntoDOM(element);
      const range = document.createRange();
      range.setStart(element.firstChild as Text, caretOffset);
      range.setEnd(element.firstChild as Text, caretOffset);
      const selection = element.getComponentSelection();
      assert.exists(selection);
      selection.removeAllRanges();
      selection.addRange(range);
      element.addEventListener('keydown', event => {
        UI.UIUtils.handleElementValueModifications(event, element);
      });
      return {element, press: event => element.dispatchEvent(event)};
    }

    it('modifies a hex color in place', () => {
      const {element, press} = setup('#FF2', 1);
      press(keyEvent('PageUp'));
      assert.strictEqual(element.textContent, '#FF3');
      press(keyEvent('ArrowDown', {ctrlEquivalent: true, shift: true}));
      assert.strictEqual(element.textContent, '#EE3');
    });

    it('modifies a number in place', () => {
      const {element, press} = setup('.5', 1);
      press(keyEvent('ArrowUp', {alt: true}));
      assert.strictEqual(element.textContent, '0.6');
      press(keyEvent('ArrowUp'));
      assert.strictEqual(element.textContent, '1.6');
      press(keyEvent('PageUp', {shift: true}));
      assert.strictEqual(element.textContent, '11.6');
    });

    it('does not modify a huge number', () => {
      const text = 'rotate(1000000000000000065537deg)';
      const {element, press} = setup(text, 10);
      const upEvent = keyEvent('ArrowUp');
      press(upEvent);
      press(keyEvent('PageUp'));
      assert.strictEqual(element.textContent, text);
      assert.isFalse(upEvent.defaultPrevented);
    });
  });
});

describe('spinner', () => {
  it('applies rect clip-path on the spinner pseudo element', () => {
    const container = document.createElement('div');
    UI.UIUtils.installComponentRootStyles(container);
    const spinner = container.createChild('div', 'spinner');
    renderElementIntoDOM(container);

    const computedStyle = window.getComputedStyle(spinner, '::before');
    assert.strictEqual(computedStyle.clipPath, 'inset(0px calc(50% - 2px) calc(50% - 2px) 0px)');

    const smallSpinnerWrapper = container.createChild('div');
    smallSpinnerWrapper.style.setProperty('--clip-size', '9px');
    const smallSpinner = smallSpinnerWrapper.createChild('div', 'spinner');
    const smallComputedStyle = window.getComputedStyle(smallSpinner, '::before');
    assert.strictEqual(smallComputedStyle.clipPath, 'inset(0px calc(100% - 9px) calc(100% - 9px) 0px)');
  });

  it('renders loading spinner screenshot', async () => {
    const container = document.createElement('div');
    container.style.padding = '10px';
    container.style.display = 'inline-flex';
    container.style.gap = '20px';
    container.style.alignItems = 'center';
    UI.UIUtils.installComponentRootStyles(container);

    // Give spinner hosts a real box and disable animation for stable screenshot.
    const overrideStyle = document.createElement('style');
    overrideStyle.textContent = `
      .spinner {
        display: inline-block;
        position: relative;
        width: var(--dimension, var(--sys-size-11));
        height: var(--dimension, var(--sys-size-11));
      }
      .spinner::before {
        animation: none !important;
      }
    `;
    container.appendChild(overrideStyle);

    // Default spinner (e.g. StylesSidebarPane)
    container.createChild('span', 'spinner');

    // Small spinner with --clip-size (e.g. ProfileSidebarTreeElement)
    const smallSpinnerWrapper = container.createChild('div');
    smallSpinnerWrapper.style.setProperty('--dimension', '14px');
    smallSpinnerWrapper.style.setProperty('--clip-size', '9px');
    smallSpinnerWrapper.style.setProperty('--override-spinner-size', '2px');
    smallSpinnerWrapper.createChild('span', 'spinner');

    renderElementIntoDOM(container);
    await assertScreenshot('ui/legacy/loading_spinner.png');
  });
});

describe('ConfirmDialog', () => {
  setupLocaleHooks();

  let container: HTMLDivElement;
  let previousGlassPaneContainer: Element|undefined;

  beforeEach(() => {
    previousGlassPaneContainer = UI.GlassPane.GlassPane.container(document);
    container = document.createElement('div');
    container.style.position = 'relative';
    container.style.width = '100%';
    container.style.height = '100%';
    renderElementIntoDOM(container, {width: 480, height: 220});
    UI.GlassPane.GlassPane.setContainer(container);
  });

  afterEach(() => {
    while (UI.Dialog.Dialog.hasInstance()) {
      UI.Dialog.Dialog.getInstance()?.hide();
    }
    UI.GlassPane.GlassPane.setContainer(previousGlassPaneContainer ?? document.body);
  });

  function getDialogWidget(): HTMLElement {
    const dialog = UI.Dialog.Dialog.getInstance();
    assert.exists(dialog);
    return getElementWithinComponent(dialog.contentElement, '.widget', HTMLElement);
  }

  it('resolves true when confirmed', async () => {
    const confirmPromise = UI.UIUtils.ConfirmDialog.show('Delete selected items?', 'Confirm deletion', container);
    const widget = getDialogWidget();
    const buttons = widget.querySelectorAll('devtools-button');
    assert.lengthOf(buttons, 2);
    buttons[0].click();
    assert.isTrue(await confirmPromise);
  });

  it('resolves false when canceled', async () => {
    const cancelPromise = UI.UIUtils.ConfirmDialog.show('Delete selected items?', 'Confirm deletion', container);
    const widget = getDialogWidget();
    const buttons = widget.querySelectorAll('devtools-button');
    assert.lengthOf(buttons, 2);
    buttons[1].click();
    assert.isFalse(await cancelPromise);
  });

  it('caps dialog width at --sys-size-32 and renders screenshot', async () => {
    const resultPromise = UI.UIUtils.ConfirmDialog.show(
        'The selected database and contained data will be removed permanently.',
        'Delete database and all stored offline cache data?',
        container,
    );
    await raf();

    const widget = getDialogWidget();
    assert.strictEqual(window.getComputedStyle(widget).maxWidth, '384px');
    assert.isAtMost(Math.round(widget.getBoundingClientRect().width), 384);

    const cancelButton = widget.querySelectorAll('devtools-button')[1];
    assert.exists(cancelButton);
    try {
      await assertScreenshot('ui/legacy/confirm_dialog.png');
    } finally {
      cancelButton.click();
      assert.isFalse(await resultPromise);
    }
  });
});
