# Chromium DevTools UI Engineering

## Objective and scope

This document defines how to build Chromium DevTools UI. It aims at improving consistency, maintainability and extensibility of the current code

**Consistency** here means to have one way to do one thing, in the context of this doc to have a single reusable component per repeated task.

**Maintainability** is addressed here through the [separation of concerns](https://en.wikipedia.org/wiki/Separation_of_concerns) while avoiding unnecessary indirection.

**Extensibility** requires the ease of understanding and imitation, i.e. being able to take an existing code, understand and use it as an example to solve another problem.

Additionally, all the changes need to be applicable to the existing code **point-wise** instead of requiring extensive rewriting.

## Reusable web components

Common UI primitives need to be implemented as web components. Examples include buttons, checkboxs, or data grids. Web components should not be used solely for encapsulation, we should not have single-use web components.

Not all reusable code should be a web component: in the Application panel we have several similar views showing key-value pairs in a datagrid with a preview sidebar. Making this a truly reusable component will lead to an unjustifiable complexity. Instead we should have extracted a base class or helpers implementing the common functionality.

In implementation we should prefer wrapping existing code under ui/legacy over new implementation. The former is the most feature-rich (including less obvious aspects like a11y) and has stood the test of time.

We should however strive to expose a “HTML-native” API: e.g. toolbar doesn’t need an `items` setter if its child HTML elements could define its content. Even the data grid doesn’t need to expose data grid nodes, when `<tr>` and `<td>`’s are enough.

## Model-View-Presenter architecture

We should strictly separate business logic from UI logic and presentation. This means that most of the UI code should be centered around a presenter (a subclass of `UI.Widget`) that gets a view function injected. All the logic that is not related to the DevTools UI (i.e., that would stay the same if we were to rewrite DevTools as a command-line tool) should belong to the model layer.

The presenter should make no assumptions about the details of the model or view code. It should not care what race conditions CDP exposes or how many layers of `<div class="wrapper">` the markup has.

For testability and simplicity, the view function should be injectable into the presenter's constructor. The presenter should also provide a default view. The recommended pattern is to define the default rendering logic in a separate, exported function named `DEFAULT_VIEW`. The presenter's constructor can then use this as the default value for its `view` parameter.

This approach has two main benefits:
1.  **Testability**: In unit tests, we can pass a simple stub as the view function, which allows us to test the presenter's logic without any DOM manipulation.
2.  **Clarity**: It cleanly separates the presenter's logic from its rendering logic.

Note that `VBox` and `HBox` inherit directly from `Widget`. They fully support view injection (`view = DEFAULT_VIEW`), `performUpdate()`, and `requestUpdate()` without modification.

To test the `DEFAULT_VIEW` function itself, we should use screenshot and e2e tests.

### Dependency Injection via `INJECT`

Subclasses of `UI.Widget.Widget` can declare dependencies from `Universe` to be automatically injected when instantiated (e.g. via `<devtools-widget>` or `UI.Widget.widget()`).

To opt into dependency injection, define a static `INJECT` array containing dependency constructors:

```ts
class MyWidget extends UI.Widget.Widget {
  static override readonly INJECT = [SDK.TargetManager.TargetManager, Common.Settings.Settings] as const;

  #targetManager: SDK.TargetManager.TargetManager;
  #settings: Common.Settings.Settings;

  constructor(
    element?: HTMLElement,
    [targetManager, settings]: UI.Widget.WidgetDependencies<typeof MyWidget> = [],
    view: View = DEFAULT_VIEW,
  ) {
    super(element);
    this.#targetManager = targetManager;
    this.#settings = settings;
  }
}
```

When `instantiateWidget` creates a widget with a non-empty `INJECT` array, it automatically resolves each requested constructor from the active `Universe` and passes the resolved instances array as parameter #2 to the constructor.

Use `UI.Widget.WidgetDependencies<typeof MyWidget>` to type the injected dependencies parameter.

## Declarative and orchestrated DOM updates

We should no longer use imperative API to update DOM. Instead we rely on orchestrated rendering of lit-html templates. The view function described above should be a call to lit-html `render`. The view function should be called from `UI.Widget`’s `performUpdate` method, which by default is scheduled using `requestAnimationFrame`.

To embed another presenter (`UI.Widget`) in the lit-html template, use `widget(<class>, {foo: 1, bar: 2})`

This will instantiate a `Widget` class with the web component as its `element` and, optionally, will set the properties provided in the second parameter. The widget won’t be re-instantiated on the subsequent template renders, but the properties would be updated. For this to work, the widget needs to accept `HTMLElement` as its first constructor parameter, optional injected dependencies as parameter #2 (if `INJECT` is declared), and properties need to be public members or setters.

For backwards compatibility, the first argument to `widget` can also be a factory function: `widget(element => new MyWidget(foo, bar, element))`. Similar to the class constructor version, `element` is the actual `<devtools-widget>` so the following two invocations of `widget` are equivalent: `widget(MyWidget)` and `widget(element => new MyWidget(element))`.

## Styling
To prevent style conflicts in widgets without relying on shadow DOM, we use the CSS [`@scope`](https://developer.mozilla.org/en-US/docs/Web/CSS/@scope) at-rule for style encapsulation. This ensures that styles defined for a widget do not leak out and affect other components.

The convention is to add the `@scope` rule directly into the widget's .css file. The scope's "lower boundary" is set to `(devtools-widget > *)`. This prevents the styles from cascading into the contents of any nested child widgets, while still allowing the parent to style the `<devtools-widget>` element itself.

First, define the styles within an @scope block in your CSS file:

```css
/* my-widget.css */
@scope to (devtools-widget > *) {
  /* Use :scope to style the widget's container element itself. */
  :scope {
    width: 100%;
    box-shadow: none;
  }

  .title {
    font-size: 1.2em;
    color: var(--sys-color-tonal-on-container);
  }
}
```

Then, import and use these styles in your widget's view function:
```ts
/* myWidget.ts */
import * as UI from '../../ui/legacy/legacy.js';
import {html, render} from '../../ui/lit/lit.js';
import myWidgetStyles from './myWidget.css.js';

const {widget} = UI.Widget;

export const DEFAULT_VIEW = (_input: ViewInput, _output: undefined, target: HTMLElement): void => {
  render(html`
    <style>
      ${myWidgetStyles}
    </style>
    <div class="container">
      <h3 class="title">My Widget</h3>
      ...
      ${widget(NestedWidget)}
    </div>
  `, target);
};
```

In this example, the `.title` style will apply within the parent widget but will not leak into the nested widget. Two automated lint rules enforce this encapsulation:

- `@devtools/no-unscoped-light-dom-styles` (ESLint): checks stylesheets injected by Light DOM widgets (`<style>${styles}</style>`, `this.registerRequiredCSS()`, and `appendStyle()`) and requires every style rule to sit inside a top-level `@scope` block. Pre-existing outliers are tracked in a self-cleaning `burndown` list in `eslint.config.mjs` (never add new files to that list).
- `plugin/check_scope_selectors` (stylelint): unconditionally forbids `:host` inside `@scope` (even with `:scope` or `&`), and flags ancestor selectors that receive an implicit `:scope ` descendant combinator and never match without `:scope` or `&` (`:host-context()`, `:root`, `html`, `body`, `.theme-with-dark-background`, `.platform-*`, and `.overlay-scrollbar-enabled`).

### Key `@scope` Traps and Best Practices

1. **`:scope` instead of `:host`**: `:host` is Shadow DOM-only and never matches inside `@scope`. Before replacing `:host` with `:scope` in a Light DOM stylesheet, check whether an ancestor shadow root exists in production: if no ancestor shadow root exists up to `document.body`, `:host` was dead and should be deleted instead of activated; if an ancestor shadow root exists, `:host` targeted that ancestor's shadow host rather than this widget's root container, so replacing `:host` with `:scope` silently moves those styles onto the child widget's container. Move rules still needed on the ancestor host into the ancestor's Shadow DOM stylesheet, and use `:scope` only when migrating a Shadow DOM widget itself to Light DOM or intentionally styling this widget's root container.
2. **Theme-aware tokens instead of theme or platform classes**: Because selectors inside `@scope` without `:scope` or `&` receive an implicit `:scope ` descendant prefix, selectors like `.theme-with-dark-background .foo` or `:host-context(.theme-with-dark-background) .foo` look for ancestor theme classes *inside* the scoped subtree and never match. Use theme-aware design tokens (`--sys-color-*` / `--app-color-*`) instead.
3. **Shared stylesheets**: Do not inject `inspectorCommonStyles` or `textButtonStyles` into Light DOM views (`installComponentRootStyles()` already applies them to the document and shadow roots). When a `.css` file (with no `:host`, `:root`, or ancestor theme selectors) is shared only between Light DOM and `useShadowDom` or `useShadowDom: 'pure'` widgets, wrap the `.css` file directly in `@scope to (devtools-widget > *)` (`:scope` matches the shadow host in `useShadowDom: 'pure'`) and import `./Foo.css.js` directly rather than via a namespace import (`Foo.barStyles`), preserving CSS hot reload in DevTools-on-DevTools. Wrap other shared stylesheets inline as `<style>@scope to (devtools-widget > *) { ${styles} }</style>` so their Shadow DOM consumers stay unaffected. Note that inline wrapping disables CSS hot reload in DevTools-on-DevTools for that `<style>` element. When a Light DOM stylesheet also injects rules into `<devtools-tree .template>` (for example rules using `:host-context(...)` or styling inside nested `<devtools-widget>` nodes), split those tree rules into a separate `*Tree.css` file so the Light DOM sheet can be wrapped in `@scope` cleanly.
4. **Lower boundary and imperative child widgets**: The `(devtools-widget > *)` lower boundary stops cascading into declarative `<devtools-widget>` children (`${widget(...)}`), but it does **not** stop at legacy imperatively attached `<div class="widget">` children (`childWidget.show(container)`). When parent-owned DOM must stay inside `@scope` across a layout-only `VBox`, use declarative `<div ${widget(UI.Widget.VBox)}>` instead of `<devtools-widget ${widget(UI.Widget.VBox)}>` (which starts a lower `@scope` boundary) or imperative `Directives.ref(...)` construction (which bypasses `registerWidgetConfig` and lifecycle tracking). Parent Light DOM `@scope to (devtools-widget > *)` rules still match elements slotted into Shadow DOM custom elements like `<devtools-split-view>` or `<devtools-tabbed-pane>`; they only stop at a child `<devtools-widget>` matching the `devtools-widget > *` lower boundary. Because `::slotted(...)` only matches top-level slotted elements and moving parent-specific classes into a shared child widget's sheet couples the child to its caller, only move slotted-element rules into a Shadow DOM `<devtools-widget>` child's stylesheet when the child widget owns that slot contract.
5. **`<devtools-data-grid>`**: Place `<style>` inside the `<table>` element when targeting the grid's internal Shadow DOM (`DataGridElement` clones `<style>` elements present in `templateRoot` on construction and syncs `<style>${styles}</style>` additions and text updates into its shadow root via `MutationObserver`). Views that also style the `<devtools-data-grid>` host element itself or sibling Light DOM nodes still need a `<style>` outside `<devtools-data-grid>`, since `DataGridElement` does not observe styles outside itself. Only direct Light DOM `<style>` children inside `<devtools-data-grid>` stay connected in Light DOM and require `@scope`; when using ``.template=${html`...`}``, `templateRoot` is an inert `<template>` fragment, so `<style>` inside it does not leak and `@devtools/no-unscoped-light-dom-styles` exempts it.
6. **Root wrapper class and `<style>` placement**: Because un-anchored selectors inside `@scope` gain an implicit `:scope ` descendant combinator, place `<style>${styles}</style>` above the widget's root wrapper `<div>` (as a direct child of `target`) rather than inside it, or qualify classes applied directly to the scoping root (such as `container: {classes: [...]}`) with `:scope.my-class`.
7. **Selectors anchored on ancestors of the scoping root**: The scoping root is the parent element of the `<style>` (usually the widget's `contentElement`). Un-anchored selectors (without `:scope` or `&`) that start from an element above it, such as the id of the container that hosts the widget, never match inside `@scope`, because of the implicit `:scope ` descendant prefix. For example, `#console-prompt .console-prompt-icon` stopped matching because `#console-prompt` wraps the prompt's `<devtools-widget>`; drop the ancestor part (`.console-prompt-icon`) and check that the rule still wins against competing rules once its specificity drops.
8. **Light DOM children of Shadow DOM widgets and leaked rules**: When a Light DOM child widget is only rendered inside a parent widget's shadow root, inject the stylesheets once in the parent's shadow root instead of a `<style>` per child (for example, `ConsolePinPane` injects `objectValueStyles` for all of its `ConsolePinPresenter` pins). Before scoping a sheet that used to leak, check whether other DOM in the same document or shadow root relied on the leaked rules (such as a `* { margin: 0; padding: 0; }` reset or `.link` rules), and keep those rules in the owner's stylesheet.

### Verifying styling changes

- **Baseline first**: Add or extend `assertScreenshot` coverage on the unmodified code and generate the baselines on Linux (`--on-diff=update`) or via the Linux trybots, then apply `@scope` and expect a 0 pixel diff on `./dt test`.
- **`.css` files over inline `<style>` text**: stylelint only checks `.css` files, and `lit-analyzer` (`no-invalid-css`) rejects a literal `@scope` in a static `<style>` block, so move inline styles into a `.css` file before scoping them.
- **ASCII-only screenshot content**: Glyphs such as `✓` (U+2713) or `❘` (U+2758) render with local fallback fonts but show up as empty boxes on the Linux bots, so screenshot goldens differ between local runs and the CQ.
- **Pending activity**: `assertScreenshot` waits until the page has no pending activity. An open `<devtools-tooltip>` (which repositions itself on every animation frame) or a periodic `Common.Throttler` loop (such as live expression evaluation) keeps it from settling. Screenshot the closed tooltip and check the tooltip content with `getComputedStyle`, or stub `Common.Throttler.Throttler.prototype.schedule` once the work you need has run.
- **Accessibility checks through shadow roots**: `assertNoAxeViolations(target)` (`front_end/testing/AxeHelpers.ts`) or `{auditA11y: true}` on `renderElementIntoDOM()` and `assertScreenshot()` checks slotted text such as the label of a `<devtools-checkbox>`, so tests do not need to query `checkbox.shadowRoot`. Prefer these over calling `getAxeViolations(target)` directly, which keeps `aria-toggle-field-name` disabled and skips `filterKnownAxeFalsePositives()`.

## Examples

```html
<devtools-widget ${widget(ElementsPanel)}>
  <devtools-split-view>
    <devtools-widget slot="main" ${widget(ElementsTree)}></devtools-widget>
    <devtools-tabbed-pane slot="sidebar">
      <devtools-widget id="styles" label="Styles" ${widget(StylesPane, {node: input.node})}></devtools-widget>
      <devtools-widget id="computed" label="Computed" ${widget(ComputedPane, {node: input.node})}></devtools-widget>
    </devtools-tabbed-pane>
  </devtools-split-view>
</devtools-widget>
```

```ts
type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;
const DEFAULT_VIEW: View = (input, _output, target) => {
  render(html`
    ${widget(MetricsPane, {node: input.node})}
    <devtools-toolbar>
      <devtools-toolbar-input type="filter" @change=${input.onFilter}></devtools-toolbar-input>
      <devtools-checkbox @change=${input.onShowAll}>Show All</devtools-checkbox>
      <devtools-checkbox @change=${input.onGroup}>Group</devtools-checkbox>
    </devtools-toolbar>
    <devtools-tree .template=${html`
      <ul role="tree">
        ${input.properties.map(p => html`
          <li role="treeitem">
            <span class="key">${p.key}</span>: <span class="value">${renderValue(p.value)}</span>
            ${p.subproperties.length ? html`
              <ul role="group">
                ${p.subproperties.map(sub => html`
                  <li role="treeitem">${sub.key}: ${renderValue(sub.value)}</li>`)}
              </ul>` : nothing}
          </li>`)}
      </ul>
    `}></devtools-tree>
  `, target);
};

class StylesPane extends UI.Widget.Widget {
  #view: View;

  constructor(element?: HTMLElement, view: View = DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }

  override performUpdate(): void {
    this.#view(inputPlaceholder, undefined, this.contentElement);
  }
}
```

[https://source.chromium.org/chromium/chromium/src/+/main:third\_party/devtools-frontend/src/front\_end/panels/protocol\_monitor/ProtocolMonitor.ts;l=197](https://source.chromium.org/chromium/chromium/src/+/main:third_party/devtools-frontend/src/front_end/panels/protocol_monitor/ProtocolMonitor.ts;l=197)

[https://source.chromium.org/chromium/chromium/src/+/main:third\_party/devtools-frontend/src/front\_end/panels/developer\_resources/DeveloperResourcesListView.ts;l=86](https://source.chromium.org/chromium/chromium/src/+/main:third_party/devtools-frontend/src/front_end/panels/developer_resources/DeveloperResourcesListView.ts;l=86)

[https://source.chromium.org/chromium/chromium/src/+/main:third\_party/devtools-frontend/src/front\_end/panels/timeline/TimelineSelectorStatsView.ts;l=113](https://source.chromium.org/chromium/chromium/src/+/main:third_party/devtools-frontend/src/front_end/panels/timeline/TimelineSelectorStatsView.ts;l=113)


### Unit tests

When testing presenters, rely on observable effects such as view updates or model calls.

#### View stubbing

```ts
// ✅ recommended: stub the view function using createViewFunctionStub.
import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';

const view = createViewFunctionStub(Presenter);
const presenter = new Presenter(undefined, view);

// ✅ recommended: expect a view stub call in response to presenter behavior.
renderElementIntoDOM(presenter);
const input = await view.nextInput;

// ✅ recommended: expect a view stub call in response to an event from the view.
input.onEvent();
assert.deepEqual(await view.nextInput, {});

// ❌ not recommended: Widget.updateComplete only reports a current view update
// operation status and might create flakiness depending on doSomething() implementation.
presenter.doSomething();
await presenter.updateComplete;
assert.deepEqual(view.lastCall.args[0], {});

// ❌ not recommended: awaiting for the present logic to finish might
// not account for async or throttled view updates.
await presenter.doSomething();
// ❌ not recommended: it is easy for such assertions to
// rely on the data not caused by the action being tested.
sinon.assert.calledWith(view, sinon.match({ data: 'smth' }));
```

#### Model stubbing

```ts
// ✅ recommended: stub models that the presenter relies on.
// Note there are many good ways to stub/mock models with sinon
// depending on the use case and existing model code structure.
const cssModel = sinon.createStubInstance(SDK.CSSModel.CSSModel);

const presenter = new Presenter();
// ✅ recommended: expect model calls as the result of invoking
// presenter's logic.
const modelCall = expectCall(cssModel.headersForSourceURL, {
  fakeFn: () => {
    return [];
  },
});
// ✅ recommended: expect view calls to result in output based
// on the mocked model.
const viewCall = view.nextInput;

presenter.doSomething();

// ✅ recommended: assert arguments provided to model calls.
const [url] = await modelCall;
assert.strictEqual(url, '...');

assert.deepEqual((await viewCall).headersForSourceURL, []);

// ❌ not recommended: mocking CDP responses to make the models behave in a certain way
// while testing a presenter is fragile.
const connection = new MockCDPConnection();
connection.setSuccessHandler('CSS.getHeaders', () => ({}));
createTarget({connection});
const presenter = new Presenter();
presenter.doSomething();
```

#### Testing widgets with `INJECT` dependencies

When rendering widgets into DOM in unit tests (e.g. via `renderElementIntoDOM`), DOM test helpers automatically supply a default `TestUniverse` for resolving `INJECT` dependencies.

If a test requires a custom `TestUniverse` instance, pass it via `setTestUniverseForWidgets`:

```ts
import {setTestUniverseForWidgets} from '../../testing/DOMHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';

const customUniverse = new TestUniverse();
setTestUniverseForWidgets(customUniverse);
```

# Migrating Widgets and other "legacy" components

This section provides a series of examples for migrating from imperative DOM manipulation to a declarative approach using lit-html templates.

## Setting `className` on `this.element`

Instead of setting `className` directly on `this.element`, define the component's structure declaratively using a lit-html template. When classes or attributes (`jslog`) must be set directly on `target` itself (for example when `target` is positioned externally via `.positionAt()`), use the `container` option in DevTools' custom `render()` (`front_end/ui/lit/render.ts`).

**Before:**
```typescript
class SomeWidget extends UI.Widget.Widget {
  constructor(element?: HTMLElement) {
    super(element, {jslog: `${VisualLogging.deviceModeRuler().track({click: true})}`});
    this.element.className = 'some-class';
  }
}
```

**After (when creating an inner wrapper):**
```typescript
export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div class="some-class"></div>`,
    target);
};
```

**After (when classes or attributes must be applied directly to `target` itself):**
```typescript
export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div class="some-content">...</div>`,
    target, {
      container: {
        classes: ['some-class'],
        attributes: {jslog: VisualLogging.deviceModeRuler().track({click: true})},
      },
    });
};
```

## Appending a new element

Instead of using `appendChild` with `document.createElement`, define the new element within a lit-html template.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    this.contentElement.appendChild(document.createElement('div'));
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <div></div>
    </div>`,
    target);
};
```

## Setting multiple attributes and `textContent`

Combine setting `className`, attributes, and `textContent` into a single declarative lit-html template.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    this.contentElement.className = 'some-class';
    this.contentElement.setAttribute('aria-label', 'some-label');
    this.contentElement.textContent = 'some-text';
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div class="some-class" aria-label="some-label">some-text</div>`,
    target);
};
```

## Creating a child, adding a class, and adding an event listener

Use a lit-html template to create the element, set multiple classes, and attach event listeners declaratively.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    this.container = this.contentElement.createChild('div', 'some-class');
    this.container.classList.add('container');
    this.container.addEventListener('click', this.onClick.bind(this));
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <div class="some-class container" @click=${input.onClick}></div>
    </div>`,
    target);
};
```

## Setting inline styles

Set inline styles directly within the lit-html template using the `style` attribute.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    this.contentElement.style.width = '100%';
    this.contentElement.style.marginLeft = '10px';
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div style="width:100%; margin-left:10px"></div>`,
    target);
};
```

When inline style values are dynamic, use `Directives.styleMap` rather than interpolating expressions into a `style="..."` attribute string:

```typescript
export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div style=${Directives.styleMap({width: `${input.width}px`, marginLeft: '10px'})}></div>`,
    target);
};
```

## Creating and appending a styled element

Replace `document.createElement`, setting `className`, and `appendChild` with a declarative lit-html template.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    const div = document.createElement('div');
    div.className = 'some-class';
    this.contentElement.appendChild(div);
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <div class="some-class"></div>
    </div>`,
    target);
};
```

## Creating a child with text content

Define the element and its text content directly within a lit-html template.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    this.contentElement.createChild('span', 'some-class').textContent = 'some-text';
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <span class="some-class">some-text</span>
    </div>`,
    target);
};
```

## Migrating `UI.Toolbar.ToolbarFilter`

Replace the imperative creation of a `ToolbarFilter` with the declarative `<devtools-toolbar-input>` component.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    const toolbar = this.contentElement.createChild('devtools-toolbar');
    const filterInput = new UI.Toolbar.ToolbarFilter('some-placeholder', 0.5, 1, undefined, this.complete.bind(this), false, 'some-filter');
    filterInput.addEventListener(UI.Toolbar.ToolbarInput.Event.TEXT_CHANGED, this.onFilterChanged.bind(this));
    filterInput.element.classList.add('completions');
    filterInput.element.setAttribute('aria-hidden', 'true');
    toolbar.appendToolbarItem(filterInput);
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <devtools-toolbar>
        <devtools-toolbar-input class="completions" type="filter" placeholder="some-placeholder"
            list="completions" id="some-filter" aria-hidden="true"
            @change=${input.onFilterChanged} style="flex-grow:0.5; flex-shrink:1">
          <datalist id="completions">
            ${input.completions.map(completion => html`<option value=${completion}></option>`)}
          </datalist>
        </devtools-toolbar-input>
      </devtools-toolbar>
    </div>`,
    target);
};
```

## Migrating `UI.Toolbar.ToolbarInput`

Replace the imperative creation of a `ToolbarInput` with the declarative `<devtools-toolbar-input>` component.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    const toolbar = this.contentElement.createChild('devtools-toolbar');
    const filterInput = new UI.Toolbar.ToolbarInput('some-placeholder', 'accessible-placeholder', 0.5, 1);
    toolbar.appendToolbarItem(filterInput);
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <devtools-toolbar>
        <devtools-toolbar-input type="text" placeholder="some-placeholder"
            aria-label="accessible-placeholder" style="flex-grow:0.5; flex-shrink:1"></devtools-toolbar-input>
      </devtools-toolbar>
    </div>`,
    target);
};
```

## Migrating `Adorners.Adorner.Adorner`

Replace the imperative creation of an `Adorner` with the declarative `<devtools-adorner>` component.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    const adornerContent = document.createElement('span');
    adornerContent.innerHTML = '<div style="font-size: 12px;">💫</div>';
    const adorner = new Adorners.Adorner.Adorner();
    adorner.classList.add('fix-perf-icon');
    adorner.data = {
      name: i18nString(UIStrings.fixMe),
      content: adornerContent,
      jslogContext: 'fix-perf',
    };
    this.contentElement.appendChild(adorner);
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <devtools-adorner class="fix-perf-icon" aria-label=${i18nString(UIStrings.fixMe)}
          jslog=${VisualLogging.adorner('fix-perf')}>
        <span><div style="font-size: 12px;">💫</div></span>
      </devtools-adorner>
    </div>`,
    target);
};
```

## Migrating `UI.Toolbar.ToolbarButton`

Replace the imperative creation of a `ToolbarButton` with the declarative `<devtools-button>` component. Follow three binding rules on `<devtools-button>`:
- Place `.iconName=${...}` **before** `.variant=${...}`. `Button.set variant` immediately triggers `#render()` and throws an error when `iconName` is not yet set on `ICON` or `TOOLBAR` buttons.
- Bind `.title=${...}` as a JavaScript property rather than the `title=${...}` HTML attribute whenever the tooltip can change across renders. `Buttons.Button.Button` overrides `set title` to re-render the inner `<button>`'s `title` and `aria-label`, with no `attributeChangedCallback` for `title`.
- For icon-only buttons, bind `.accessibleLabel` (in addition to `.title`) because `<devtools-button>` sets `role="presentation"` on its host element and forwards `.accessibleLabel` to its inner `<button>`.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    const toolbar = this.contentElement.createChild('devtools-toolbar');
    const editButton = new UI.Toolbar.ToolbarButton(i18nString(UIStrings.editName), 'edit', undefined, 'edit-name');
    editButton.addEventListener(UI.Toolbar.ToolbarButton.Events.CLICK, this.onClick.bind(this));
    toolbar.appendToolbarItem(editButton);
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <devtools-toolbar>
        <devtools-button
            .iconName=${'edit'}
            .variant=${Buttons.Button.Variant.TOOLBAR}
            .title=${i18nString(UIStrings.editName)}
            .accessibleLabel=${i18nString(UIStrings.editName)}
            .jslogContext=${'edit-name'}
            @click=${input.onClick}></devtools-button>
      </devtools-toolbar>
    </div>`,
    target);
};
```

## Migrating various HTML elements with multiple properties

Replace imperative creation of standard HTML elements like `<a>`, `<img>`, and `<input>` with their declarative equivalents in a lit-html template, setting their properties as attributes.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'some-placeholder';
    input.value = 'some-value';
    input.disabled = !this.enabled;
    input.checked = true
    this.contentElement.append(input);

    const anchor = document.createElement('a');
    anchor.href = 'https://www.google.com';
    anchor.innerText = 'some-text';
    anchor.dataset.someKey = 'some-value';
    anchor.role = 'some-role';
    this.contentElement.insertBefore(anchor, input);

    const img = document.createElement('img');
    img.src = 'https://www.google.com/some-image.png';
    img.alt = 'some-alt';
    img.draggable = true;
    img.height = 100;
    img.hidden = 'hidden';
    img.href = 'https://www.google.com';
    img.id = 'some-id';
    img.name = 'some-name';
    img.rel = 'some-rel';
    img.scope = 'some-scope';

    input.insertAdjacentElement('beforebegin', img);
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <a href="https://www.google.com" data-some-key="some-value" role="some-role">some-text</a>
      <img src="https://www.google.com/some-image.png" alt="some-alt" draggable="true" height="100"
          hidden="hidden" href="https://www.google.com" id="some-id" name="some-name" rel="some-rel"
          scope="some-scope">
      <input type="text" placeholder="some-placeholder" value="some-value"
          ?disabled=${!input.enabled} checked>
    </div>`,
    target);
};
```

## Migrating `UI.UIUtils` helpers

Replace `UI.UIUtils` helper functions like `createLabel` and `createTextButton` with their declarative component counterparts like `<label>` and `<devtools-button>`.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    const select = document.createElement('select');
    select.add(UI.UIUtils.createOption('Option 1', '1', 'option-1'));
    this.contentElement.appendChild(UI.UIUtils.createLabel('Some label:', 'some-label', select));
    this.contentElement.appendChild(UI.UIUtils.createTextButton('Some button', onClick, {
      className: 'some-class',
      jslogContext: 'some-button',
      variant: Buttons.Button.Variant.PRIMARY,
      title: i18nString(UIStrings.someTitle),
      iconName: 'some-icon'
    }));
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <label class="some-label">Some label:
        <select>
          <option value="1" jslog=${VisualLogging.dropDown('1').track({click: true})}>Option 1</option>
        </select>
      </label>
      <devtools-button class="some-class"
          .iconName=${'some-icon'}
          .variant=${Buttons.Button.Variant.PRIMARY}
          .title=${i18nString(UIStrings.someTitle)}
          .jslogContext=${'some-button'}
          @click=${input.onClick}>Some button</devtools-button>
    </div>`,
    target);
};
```

## Migrating `UI.UIUtils.createTextChild`

Instead of using `createTextChild`, include the text directly inside the element in the lit-html template.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    UI.UIUtils.createTextChild(this.contentElement.createChild('div', 'some-class'), 'some-text');
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <div class="some-class">some-text</div>
    </div>`,
    target);
};
```

## Migrating `Buttons.Button.Button` with ARIA and Tooltip helpers

Replace the imperative creation of a `Button` and subsequent modifications with ARIA and Tooltip helpers with a single declarative `<devtools-button>` component in `DEFAULT_VIEW`.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    this.button = new Buttons.Button.Button();
    this.button.data = {
      jslogContext: 'some-button',
      variant: Buttons.Button.Variant.PRIMARY,
      title: i18nString(UIStrings.someTitle),
    };
    UI.ARIAUtils.markAsPresentation(this.button);
    UI.Tooltip.Tooltip.install(this.button, i18nString(UIStrings.someTooltip));
  }
}
```

**After:**
```typescript

export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <devtools-button role="presentation"
        .variant=${Buttons.Button.Variant.PRIMARY}
        .title=${i18nString(UIStrings.someTooltip)}
        .jslogContext=${'some-button'}></devtools-button>`,
    target);
};
```

## Migrating `Icon`

Replace the imperative `Icon` creation with the declarative `<devtools-icon>` component. Keep a side-effect `import '../../ui/kit/kit.js';` (and `"../../ui/kit:bundle"` in `BUILD.gn`) so the `<devtools-icon>` custom element stays registered in isolated unit and screenshot tests.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    const icon = new Icon();
    icon.data = {iconName: 'checkmark', color: 'var(--icon-checkmark-green)', width: '14px', height: '14px'};
    this.contentElement.appendChild(icon);
  }
}
```

**After:**
```typescript

import '../../ui/kit/kit.js';

export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <devtools-icon name="checkmark"
          style="color:var(--icon-checkmark-green); width:14px; height:14px"></devtools-icon>
    </div>`,
    target);
};
```

## Migrating Checkboxes

Replace various imperative checkbox creation methods with the declarative `<devtools-checkbox>` component. Raw `<input type="checkbox">` elements are disallowed in Lit templates by the `@devtools/no-raw-checkbox-input` ESLint rule; always use `<devtools-checkbox>` instead. For settings-backed checkboxes, use the `UI.UIUtils.bindToSetting` directive. When migrating `UI.UIUtils.CheckboxLabel.create(title, ...)` or `SettingsUI.SettingsUI.createSettingCheckbox(title, setting)`, preserve `title=${title}` on `<devtools-checkbox>` so E2E helpers that query `[title="..."]` continue to match.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    this.contentElement.appendChild(UI.UIUtils.CheckboxLabel.create(
          i18nString(UIStrings.someTitle), true, i18nString(UIStrings.someTooltip),
          undefined, 'some-checkbox', true));
    this.contentElement.appendChild(UI.UIUtils.CheckboxLabel.create());
    this.contentElement.appendChild(UI.UIUtils.CheckboxLabel.createWithStringLiteral(
        ':hover', undefined, undefined, 'some-other-checkbox'));

    const toolbar = this.contentElement.createChild('devtools-toolbar');
    toolbar.appendToolbarItem(new UI.Toolbar.ToolbarCheckbox(
        i18nString(UIStrings.someToolbarTitle), i18nString(UIStrings.someToolbarTooltip),
        this.someToolbarCheckboxClicked.bind(this), 'some-toolbar-checkbox'));
    toolbar.appendToolbarItem(new UI.Toolbar.ToolbarSettingCheckbox(
        this.someSetting, i18nString(UIStrings.someToolbarTooltip), i18nString(UIStrings.alternateToolbarTitle)));
    toolbar.appendToolbarItem(new UI.Toolbar.ToolbarSettingCheckbox(this.someOtherSetting));
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  const {bindToSetting} = UI.UIUtils;
  render(html`
    <div>
      <devtools-checkbox class="small" title=${i18nString(UIStrings.someTooltip)} .jslogContext=${'some-checkbox'} checked>
        ${i18nString(UIStrings.someTitle)}
      </devtools-checkbox>
      <devtools-checkbox></devtools-checkbox>
      <devtools-checkbox class="small" .jslogContext=${'some-other-checkbox'}>:hover</devtools-checkbox>
      <devtools-toolbar>
        <devtools-checkbox title=${i18nString(UIStrings.someToolbarTooltip)}
            @click=${input.onToolbarCheckboxClick}
            .jslogContext=${'some-toolbar-checkbox'}>${i18nString(UIStrings.someToolbarTitle)}</devtools-checkbox>
        <devtools-checkbox title=${i18nString(UIStrings.someToolbarTooltip)}
            ${bindToSetting(input.someSetting)}>${i18nString(UIStrings.alternateToolbarTitle)}</devtools-checkbox>
        <devtools-checkbox title=${input.someOtherSetting.title()}
            ${bindToSetting(input.someOtherSetting)}>${input.someOtherSetting.title()}</devtools-checkbox>
      </devtools-toolbar>
    </div>`,
    target);
};
```

## Binding an action to a button

Use the `bindToAction` directive to create a button that is bound to a registered action. The button's properties (e.g., `title`, `disabled`) will be automatically updated when the action's state changes.

**Before:**
```typescript
class SomeWidget extends UI.Widget.Widget implements UI.Toolbar.ItemsProvider {
  constructor() {
    super();
    this.toolbarItemsInternal = [];
    this.toolbarItemsInternal.push(UI.Toolbar.Toolbar.createActionButton('elements.refresh-event-listeners'));
  }

  toolbarItems(): UI.Toolbar.ToolbarItem[] {
    return this.toolbarItemsInternal;
  }
}
```

**After:**
```typescript
export const DEFAULT_VIEW = (input, _output, target) => {
  const {bindToAction} = UI.UIUtils;
  render(html`
    <div>
      <devtools-toolbar>
        <devtools-button ${bindToAction('elements.refresh-event-listeners')}></devtools-button>
      </devtools-toolbar>
    </div>`,
    target);
};
```

### Long-press action buttons

Imperative long-press action buttons (`UI.Toolbar.Toolbar.createLongPressActionButton`) are migrated declaratively by nesting secondary `<devtools-button>` elements inside `<devtools-button ${bindToAction('...')}>`. The parent button triggers the primary action on click, and holding the button down opens a menu presenting the nested buttons:

```typescript
export const DEFAULT_VIEW = (input, _output, target) => {
  const {bindToAction} = UI.UIUtils;
  render(html`
    <devtools-toolbar>
      <devtools-button ${bindToAction('debugger.toggle-pause')}>
        <devtools-button
            .iconName=${'stop'}
            .variant=${Buttons.Button.Variant.TOOLBAR}
            .title=${i18nString(UIStrings.terminateCurrentJavascriptCall)}
            @click=${input.onTerminateExecution}>
        </devtools-button>
        <devtools-button
            .iconName=${'play'}
            .variant=${Buttons.Button.Variant.TOOLBAR}
            .title=${i18nString(UIStrings.resumeWithAllPausesBlockedForMs)}
            @click=${input.onLongResume}>
        </devtools-button>
      </devtools-button>
    </devtools-toolbar>`,
    target);
};
```

## Binding a setting to a checkbox

Use the `bindToSetting` directive to bind a boolean setting to a `<devtools-checkbox>` component.

**Before:**
```typescript
class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    const toolbar = this.contentElement.createChild('devtools-toolbar');
    const showAllPropertiesSetting = Common.Settings.Settings.instance().createSetting('show-all-properties', false);
    toolbar.appendToolbarItem(new UI.Toolbar.ToolbarSettingCheckbox(
        showAllPropertiesSetting, i18nString(UIStrings.showAllTooltip), i18nString(UIStrings.showAll)));
  }
}
```

**After:**
```typescript
export const DEFAULT_VIEW = (input, _output, target) => {
  const {bindToSetting} = UI.UIUtils;
  const showAllPropertiesSetting = Common.Settings.Settings.instance().createSetting('show-all-properties', false);
  render(html`
    <div>
      <devtools-toolbar>
        <devtools-checkbox title=${i18nString(UIStrings.showAllTooltip)} ${bindToSetting(showAllPropertiesSetting)}>
          ${i18nString(UIStrings.showAll)}
        </devtools-checkbox>
      </devtools-toolbar>
    </div>`,
    target);
};
```

## Migrating `UI.Toolbar.ToolbarComboBox`

Replace the imperative creation of a `ToolbarComboBox` with a declarative `<select>` element.

**Before:**
```typescript
class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    const toolbar = this.contentElement.createChild('devtools-toolbar');
    toolbar.appendToolbarItem(new UI.Toolbar.ToolbarComboBox(
       this.someToolbarComboBoxClicked.bind(this), 'Combox',
       'the-toolbar-combox', 'some-toolbar-combox'));
  }
}
```

**After:**
```typescript
export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <devtools-toolbar>
        <select class="the-toolbar-combox" title="Combox" aria-label="Combox"
            jslog=${VisualLogging.dropDown('some-toolbar-combox').track({change: true})}
            @change=${input.onComboBoxChange}></select>
      </devtools-toolbar>
    </div>`,
    target);
};
```

## Migrating various Toolbar items

Replace various imperative `UI.Toolbar` methods like `appendSeparator`, `appendSpacer`, and `setEnabled` with their declarative equivalents.

**Before:**
```typescript
class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    const toolbar = this.contentElement.createChild('devtools-toolbar');
    toolbar.wrappable = true;
    toolbar.appendSeparator();
    const combo = new UI.Toolbar.ToolbarComboBox(this.onSelect.bind(this), 'aria-label', undefined, 'combo-box');
    combo.createOption('Option 1', '1', 'option-1');
    const option2 = document.createElement('option');
    option2.value = '2';
    option2.textContent = 'Option 2';
    combo.addOption(option2);
    toolbar.appendToolbarItem(combo);
    toolbar.appendSpacer();
    const button = new UI.Toolbar.ToolbarButton('Click me', 'largeicon-add');
    button.setEnabled(false);
    toolbar.appendToolbarItem(button);
    const otherButton = new UI.Toolbar.ToolbarButton('Other button', 'largeicon-delete');
    otherButton.setEnabled(this.isEnabled);
    toolbar.appendToolbarItem(otherButton);
    toolbar.appendToolbarItem(new UI.Toolbar.ToolbarSeparator());
    toolbar.appendToolbarItem(new UI.Toolbar.ToolbarSeparator(false));
    toolbar.appendToolbarItem(new UI.Toolbar.ToolbarSeparator(true));
  }
}
```

**After:**
```typescript
export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <devtools-toolbar wrappable>
        <div class="toolbar-divider"></div>
        <select title="aria-label" aria-label="aria-label"
            jslog=${VisualLogging.dropDown('combo-box').track({change: true})}
            @change=${input.onSelect}>
          <option value="1" jslog=${VisualLogging.item('option-1').track({click: true})}>Option 1</option>
          <option value="2">Option 2</option>
        </select>
        <div class="toolbar-spacer"></div>
        <devtools-button .iconName=${'largeicon-add'} .variant=${Buttons.Button.Variant.TOOLBAR}
            .title=${'Click me'} disabled></devtools-button>
        <devtools-button .iconName=${'largeicon-delete'} .variant=${Buttons.Button.Variant.TOOLBAR}
            .title=${'Other button'} ?disabled=${!input.isEnabled}></devtools-button>
        <div class="toolbar-divider"></div>
        <div class="toolbar-divider"></div>
        <div class="toolbar-spacer"></div>
      </devtools-toolbar>
    </div>`,
    target);
};
```

## Migrating `iframe` creation

Replace `document.createElement('iframe')` and `setAttribute` calls with a declarative `<iframe>` tag in a lit-html template.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', '');
    iframe.tabIndex = -1;
    this.contentElement.appendChild(iframe);
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <iframe sandbox tabindex="-1"></iframe>
    </div>`,
    target);
};
```

## Migrating `UI.UIUtils.createInput`

Replace the `createInput` helper with a standard `<input>` element in a lit-html template.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    this.contentElement.appendChild(UI.UIUtils.createInput('add-source-map', 'text', 'url'));
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <input class="harmony-input add-source-map" spellcheck="false" type="text"
          jslog=${VisualLogging.textField('url').track({keydown: 'Enter', change: true})}>
    </div>`,
    target);
};
```

## Migrating `SortableDataGrid`, `ViewportDataGrid`, `DataGridImpl`

Replace the imperative `SortableDataGrid`, `ViewportDataGrid`, or `DataGridImpl` with the declarative `<devtools-data-grid>` component. Columns are defined using `<th>` elements inside a `<table>`. When rows contain child widgets via `${widget(...)}`, key `Directives.repeat` by the data item identity (`item => item`) rather than by array index (`(_item, index) => index`). `DataGridElement` clones `<td>` subtrees with `cloneNode(true)`, so in-place widget parameter updates on an existing `<template>` row do not propagate to shadow clones unless the `<tr>` is replaced.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    this.#columns = [
      {
        id: 'node-id',
        title: i18nString(UIStrings.element),
        sortable: true,
        weight: 50,
        align: undefined,
      },
      {
        id: 'declaration',
        title: i18nString(UIStrings.declaration),
      },
      {
        id: 'source-url',
        title: i18nString(UIStrings.source),
        sortable: false,
        weight: 100,
        align: DataGrid.DataGrid.Align.RIGHT,
      },
    ];

    this.#dataGrid = new DataGrid.SortableDataGrid.SortableDataGrid({
      displayName: i18nString(UIStrings.someTitle),
      columns: this.#columns,
      deleteCallback: undefined,
      refreshCallback: undefined,
    });
    this.#dataGrid.setStriped(true);
    this.#dataGrid.addEventListener(
        DataGrid.DataGrid.Events.SORTING_CHANGED, this.#sortMediaQueryDataGrid.bind(this));

    this.#dataGrid.asWidget().show(this.element);
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <devtools-data-grid name=${i18nString(UIStrings.someTitle)} striped
          @sort=${input.onSort}>
        <table>
          <tr>
            <th id="node-id" weight="50" sortable>${i18nString(UIStrings.element)}</th>
            <th id="declaration">${i18nString(UIStrings.declaration)}</th>
            <th id="source-url" weight="100" align="right">${i18nString(UIStrings.source)}</th>
          </tr>
          ${Directives.repeat(input.items, item => item, item => html`
            <tr>
              <td>${item.id}</td>
              <td>${item.declaration}</td>
              <td>${widget(SourceCellWidget, {sourceUrl: item.sourceUrl})}</td>
            </tr>
          `)}
        </table>
      </devtools-data-grid>
    </div>`,
    target);
};
```

## Migrating `DataGridNode.createCell`

Prefer migrating the whole grid to `<devtools-data-grid>`. When migrating `DataGridNode.createCell` incrementally, delegate to a 3-parameter module-level view function (`CELL_VIEW`). Because `this.createTD(columnId)` already returns a `<td>` element, render cell contents directly into `cell` and apply cell classes via `{container: {classes: [...]}}` rather than nesting a second `<td>` inside `cell`.

**Before:**
```typescript

class ElementNode extends DataGrid.SortableDataGrid.SortableDataGridNode<ElementNode> {
  override createCell(columnId: string): HTMLElement {
    const cell = this.createTD(columnId);
    cell.classList.add('node-id');
    cell.createChild('span', 'node-id-text').textContent = this.data.id;
    return cell;
  }
}
```

**After:**
```typescript

const CELL_VIEW = (input: {id: string}, _output: undefined, target: HTMLElement): void => {
  render(html`<span class="node-id-text">${input.id}</span>`, target, {
    container: {classes: ['node-id']},
  });
};

class ElementNode extends DataGrid.SortableDataGrid.SortableDataGridNode<ElementNode> {
  override createCell(columnId: string): HTMLElement {
    const cell = this.createTD(columnId);
    CELL_VIEW({id: String(this.data.id)}, undefined, cell);
    return cell;
  }
}
```

## Migrating `SplitWidget`

Replace the imperative `SplitWidget` with the declarative `<devtools-split-view>` component. Nested widgets can be rendered using `<devtools-widget>`.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    this.#splitWidget = new UI.SplitWidget.SplitWidget(this.vertical, false, undefined, 200);
    this.#splitWidget.show(this.element);

    this.#mainContainer = new UI.SplitWidget.SplitWidget(true, true);
    this.#resultsContainer = new UI.EmptyWidget.EmptyWidget('', '');
    this.#elementContainer = new DetailsView();

    this.#mainContainer.setMainWidget(this.#resultsContainer);
    this.#mainContainer.setSidebarWidget(this.#elementContainer);
    this.#mainContainer.setVertical(false);
    this.#mainContainer.setSecondIsSidebar(this.dockedLeft);

    this.#sideBar = new SidebarPanel();
    this.#sideBar.setMinimumSize(100, 25);
    this.#splitWidget.setSidebarWidget(this.#sideBar);
    this.#splitWidget.setMainWidget(this.#mainContainer);
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <devtools-split-view direction=${input.vertical ? 'column' : 'row'} sidebar-position="first"
          sidebar-initial-size="200">
        <devtools-widget slot="sidebar" ${widget(SidebarPanel,
            {minimumSize: new Geometry.Size(100, 25)})}></devtools-widget>
        <devtools-split-view slot="main"
            direction="row" sidebar-position=${input.dockedLeft ? 'second' : 'first'}>
          <devtools-widget slot="main" ${widget(UI.EmptyWidget.EmptyWidget)}></devtools-widget>
          <devtools-widget slot="sidebar" ${widget(DetailsView)}></devtools-widget>
        </devtools-split-view>
      </devtools-split-view>
    </div>`,
    target);
};
```

### Avoid `WrapperWidget` for Child Widgets, `TabbedPane`, and `StackLocation`
**Do NOT instantiate child widgets or layout containers (`new ChildWidget()`, `UI.TabbedPane.TabbedPane` / `tabbedLocation.tabbedPane()`, `StackLocation.widget()`, `UI.ListWidget.ListWidget`, `UI.SplitWidget.SplitWidget`) in the constructor/presenter and pass them via `ViewInput` to `UI.Widget.WrapperWidget`.**
- **Child widgets:** Refactor the child widget to accept `element?: HTMLElement` in its constructor and setters for its state, and instantiate it declaratively in the view with `${widget(ChildWidget, {...})}`.
- **`TabbedPane` and `StackLocation`:** Create tabbed panes and stack panes declaratively in the view using `<devtools-tabbed-pane>` (or `${widget(UI.TabbedPane.TabbedPane, ...)}`) and `<devtools-stack-pane>` rather than passing a `TabbedPane` or `StackLocation` widget instance through `ViewInput` to `WrapperWidget`.

`WrapperWidget` is only justified when reparenting a shared stateful singleton across multiple containers (such as `ConsoleView.instance()` or `SourcesView`) or bridging an opaque `UI.Widget` returned by an external factory. When using `WrapperWidget`, note that it sets `display: contents` on its `<devtools-widget>` host element, so never put sizing, border, or background classes on the `<devtools-widget>` hosting `WrapperWidget` (wrap it in a `<div>` instead).

### `<devtools-split-view>` Migration Rules & `showMode` Ownership
1. **Reconciled `show` attribute values & presenter-owned `showMode` (no `save-show-mode`):** `<devtools-split-view>`'s `show` attribute accepts `'both'`, `'main'`, or `'sidebar'`, whereas `UI.SplitWidget.ShowMode` (emitted in `@change` `e.detail` and stored in settings) uses `'Both'`, `'OnlyMain'`, and `'OnlySidebar'`. Map `ShowMode` to `'both' | 'main' | 'sidebar'` in `DEFAULT_VIEW`. Do **not** add a `save-show-mode` attribute or call `enableShowModeSaving()` on `<devtools-split-view>`, because internal `SplitWidget` mutations desynchronize Lit's `show=${...}` binding across `direction` changes. Instead, let the presenter own `showMode` (per orientation when needed), persist it alongside `size` in the split-view setting, and bind `show=${...}` declaratively.
2. **Guard `@change` against bubbling child events:** `<devtools-split-view>` dispatches a non-bubbling `new CustomEvent('change', {detail: widget.showMode()})` on itself, while native `<input>` and `<select>` controls inside slotted light-DOM panes dispatch bubbling `Event('change')` events with `e.detail === undefined`. Guard `@change` listeners with `if (e.target === e.currentTarget && e instanceof CustomEvent)` before reading `e.detail`.
3. **Migrating `UI.Panel.PanelWithSidebar` subclasses:** `PanelWithSidebar` already slots its own `mainWidget` and `sidebarWidget` `VBox` instances into `this.splitWidget().element`, so rendering `<devtools-widget slot="main|sidebar">` into `this.splitWidget().element` creates untracked duplicate children. Change the base class to `UI.Panel.Panel` (which extends `VBox` -> `Widget` and inherits `requestUpdate()`) and render `<devtools-split-view>` declaratively in `DEFAULT_VIEW`.
4. **Exclude `.hidden` in E2E visibility selectors:** `<devtools-split-view>` hides inactive panes via `hideWidget()` (adding `.hidden`) rather than detaching them from the DOM. Update E2E `waitFor` and `waitForNone` selectors to exclude `.hidden` (for example, `.drawer-tabbed-pane:not(.hidden)`).

## Migrating `UI.ARIAUtils` helpers

Replace calls to `UI.ARIAUtils` helper functions with the corresponding ARIA attributes directly in the lit-html template.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    this.button = this.contentElement.createChild('button');
    UI.ARIAUtils.markAsMenuButton(this.button);
    const tree = this.contentElement.createChild('ul');
    UI.ARIAUtils.markAsTree(tree);
    UI.ARIAUtils.markAsTreeitem(tree.createChild('li'));
    const alert = this.contentElement.createChild('span');
    alert.textContent = 'Alert';
    UI.ARIAUtils.markAsAlert(alert);
    const slider = this.contentElement.createChild('input');
    UI.ARIAUtils.markAsSlider(slider, 10);

    UI.ARIAUtils.setDescription(this.button, 'Some button');
    UI.ARIAUtils.setInvalid(slider, this.valid);

    const progress = this.contentElement.createChild('div');
    UI.ARIAUtils.markAsProgressBar(progress);
    UI.ARIAUtils.setProgressBarValue(progress, 0.5, '50% done');
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <button role="button" aria-haspopup="true" aria-description="Some button"></button>
      <ul role="tree">
        <li role="treeitem"></li>
      </ul>
      <span role="alert" aria-live="polite">Alert</span>
      <input role="slider" aria-valuemin="10" aria-valuemax="100" aria-invalid=${input.valid}>
      <div role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0.5"
          aria-valuetext="50% done"></div>
    </div>`,
    target);
};
```

## Migrating `EmptyWidget`

Replace the imperative `EmptyWidget` with a declarative `widget` and configure it to render an `EmptyWidget`.

**Before:**
```typescript

class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    const widget = new UI.EmptyWidget.EmptyWidget(i18nString(UIStrings.nothingToSeeHere), this.explanation);
    widget.link = Platform.DevToolsPath.urlString`https://www.google.com`;
    widget.show(this.element);
  }
}
```

**After:**
```typescript


export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      ${widget(UI.EmptyWidget.EmptyWidget, {
          header: i18nString(UIStrings.nothingToSeeHere),
          text: input.explanation,
          link: Platform.DevToolsPath.urlString`https://www.google.com`,
      })}
    </div>`,
    target);
};
```

## Migrating `TextPrompt` and `InplaceEditor`

Replace imperative `TextPrompt` or `UI.InplaceEditor` creation with the declarative `<devtools-prompt>` component, providing completions via `<datalist>`.

### Critical Rules for `<devtools-prompt>`:
1. **Prompt Owns the Content (`<slot>`)**: When `editing` is `false`, `<devtools-prompt>` renders `<span class="entrypoint"><slot></slot></span>` in shadow DOM. Therefore, `<devtools-prompt>` **must contain the display text/title directly as a child** (`<devtools-prompt ...>${title}</devtools-prompt>`) and live inside the element container (e.g., inside `<devtools-checkbox>`).
2. **Do Not Conditionally Swap Elements**: Do NOT render `<devtools-prompt>` conditionally *in place of* a `<span>` or text node (`isEditing ? html`<devtools-prompt>...` : html`<span>${title}</span>``). Mount `<devtools-prompt>` unconditionally, holding the text content at all times, and only toggle its boolean property `?editing=${item === input.editingItem}`.
3. **Conditional Input Styling**: Because `<devtools-prompt>` is present in both display and editing modes, any input-mode borders or background classes must be applied conditionally (e.g., `class=${Directives.classMap({'condition-input': isEditing})}`) so non-editing rows remain unbordered.
4. **Preserve `UI.UIUtils.markBeingEdited`**: Pair `UI.UIUtils.markBeingEdited(container, true)` and `UI.UIUtils.markBeingEdited(container, false)` when starting and finishing `<devtools-prompt ?editing>` edits so `UI.UIUtils.isBeingEdited(...)` continues to suppress focus theft during active renames. Update E2E tests that previously waited on `.being-edited` to wait on `devtools-prompt[editing]`.

**Before (`InplaceEditor` or imperative `TextPrompt`):**
```typescript
class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    const prompt = new UI.TextPrompt.TextPrompt();
    prompt.initialize(async (expression, prefix) => {
      const options = ['completion1', 'completion2'];
      return options.filter(opt => opt.startsWith(prefix)).map(text => ({text}));
    });
    const promptElement = this.contentElement.createChild('span');
    prompt.attach(promptElement);
  }

  #startEditing(item: string, element: HTMLElement): void {
    const config = new UI.InplaceEditor.Config(this.#commit.bind(this), this.#cancel.bind(this), element);
    UI.InplaceEditor.InplaceEditor.startEditing(element, config);
  }
}
```

**After (Declarative `<devtools-prompt>` inside Lit):**
```typescript
export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <datalist id="my-completions">
        <option>completion1</option>
        <option>completion2</option>
      </datalist>
      <devtools-checkbox .checked=${input.enabled}>
        <devtools-prompt
            value=${input.item}
            completions="my-completions"
            ?editing=${input.item === input.editingItem}
            class=${Directives.classMap({'prompt-editing-border': input.item === input.editingItem})}
            @commit=${(e: CustomEvent) => input.onCommit(input.item, e.detail)}
            @cancel=${() => input.onCancel(input.item)}>
          ${input.title}
        </devtools-prompt>
      </devtools-checkbox>
    </div>`,
    target);
};
```

## Migrating `TreeOutline`

Replace imperative `TreeOutline` and `TreeElement` creation with the declarative `<devtools-tree>` component.

**Before:**
```typescript
class SomeWidget extends UI.Widget.Widget {
  constructor() {
    super();
    const tree = new UI.TreeOutline.TreeOutlineInShadow();
    this.contentElement.appendChild(tree.element);

    const root = tree.rootElement();
    const node1 = new UI.TreeOutline.TreeElement('Node 1');
    root.appendChild(node1);

    const node2 = new UI.TreeOutline.TreeElement('Node 2', true);
    root.appendChild(node2);

    const child1 = new UI.TreeOutline.TreeElement('Child 1');
    node2.appendChild(child1);
  }
}
```

**After:**
```typescript
export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <devtools-tree .template=${html`
        <ul role="tree">
          <li role="treeitem">Node 1</li>
          <li role="treeitem" open>
            Node 2
            <ul role="group">
              <li role="treeitem">Child 1</li>
            </ul>
          </li>
        </ul>
      `}></devtools-tree>
    </div>`,
    target);
};
```

In a more complex case you might want to skip rendering of the collapsed nodes
subtrees and temporarily expand nodes to show search matches. This could be done
as follows:

```typescript
export const DEFAULT_VIEW = (input, _output, target) => {
  render(html`
    <div>
      <devtools-tree .template=${html`
        <ul role="tree">
          ${input.topLevelNodes.map(node => html`
            <li role="treeitem" ?open=${containsSearchResult(node)}>
              ${node.name}
              ${node.children.length ? html`
                <ul role="group">
                  ${ifExpanded(node.children.map(renderChild))}
                </ul>
              ` : nothing}
            </li>`)}
        </ul>
      `}></devtools-tree>
    </div>`,
    target);
};
```

Here `open` attribute overrides the expansion state set by the user. Once `open`
attribute is removed, the expansion state is reversed to the last state set by
the user.

`ifExpanded` is a lit directive provided on `UI.TreeOutline` and it makes its
argument render only if the current tree node is expanded.

### TreeOutline Migration Guidelines

1. **Keep `Treeoutline.ts` contracts intact**: Do not widen `front_end/ui/legacy/Treeoutline.ts`
   (`TreeViewElement` or `TreeViewTreeElement`) or add public getters (such as `get scriptsTree()`)
   on presenters. Render leading icons, labels, tooltips, and trailing actions inline inside
   `<li role="treeitem">` and drive selection, expansion, and default focus declaratively via
   `?selected`, `?open`, `@select`, `@expand`, and `autofocus`. Guard `@select` handlers with
   `Boolean(e.detail?.selectedByUser)` when presenter selection is already set, because
   `TreeViewElement.focus()` selects the first child with `selectedByUser: false` when no item is
   selected yet. Style `.tree-outline li > .tree-element-title` with
   `display: flex; align-items: center; width: 100%` when rendering custom icons or spans so flex
   children do not wrap and get clipped by `overflow: hidden`. Return `nothing` rather than an
   empty container for trailing icons when none exist, and do not duplicate `class="tree-element-title"`
   on inner spans (which compounds opacity styling).
2. **Persistent prompt & child widget isolation for editable rows**:
   Always keep `<devtools-prompt value=${...} ?editing=${...}>` persistently mounted in the row
   template and toggle `?editing` declaratively, pairing `UI.UIUtils.markBeingEdited(container, true)`
   and `UI.UIUtils.markBeingEdited(container, false)` so `UI.UIUtils.isBeingEdited` suppresses
   focus theft. Do not duplicate `aria-label` on inner prompts
   when the enclosing `<li role="treeitem">` already provides the accessible name. Furthermore,
   because `<devtools-tree>` clones light DOM into shadow DOM and re-clones an entire `<li role="treeitem">`
   on light-DOM attribute mutations, wrap editable prompts inside a small child `UI.Widget`
   (`${widget(WatchExpressionPromptWidget, {...})}`, as in `WatchExpressionsSidebarPane.ts`). This allows
   toggling `?editing` to update the child widget in place without triggering a tree re-clone that
   steals focus and blurs the active input.
3. **Custom elements with JavaScript property state**:
   Custom elements rendered inside `<devtools-tree>` whose state is set via JS properties (`.data`)
   must override `cloneNode(deep)` to copy `.data` and reflect dynamic state via a DOM attribute
   (such as `data-badge=${...}` on an inner `<span>`) so `<devtools-tree>`'s `MutationObserver` detects changes and
   refreshes shadow clones. Do **not** put that reflective attribute on `<li role="treeitem">` itself,
   because `TreeViewElement.updateNode` returns early when the mutation target is `<li role="treeitem">`
   without scheduling `refreshSoon()` to re-clone row content.

## Refactoring UI.Toolbar.Provider

As part of the migration, sometimes classes need to be broken up into smaller pieces. Classes implementing
`UI.Toolbar.Provider` logic are good examples of this, if they implement `View` logic in addition to their
`UI.Toolbar.Provider` responsibilities. The View logic needs to be moved to a separate class.


**Before:**
```typescript
export class NodeIndicator implements UI.Toolbar.Provider {
  readonly #element: Element;
  readonly #item: UI.Toolbar.ToolbarItem;

  private constructor() {
    // Creates `this.#element` and `this.#item` imperatively (e.g. using document.createElement/createChild).
  }
  static instance(opts: { forceNew: boolean|null, } = {forceNew: null}): NodeIndicator {
    // Creates an instance of this class and returns it.
  }
  #update(input): void { /* Handles updates to `this.#element` and `this.#item`. */}
  item(): UI.Toolbar.ToolbarItem|null {
    return this.#item;
  }
}
```

**After:**
```typescript
type View = (input: ViewInput, output: undefined, target: HTMLElement|ShadowRoot) => void;

export const DEFAULT_VIEW: View = (input, _output, target) => {
  // Implementation of the View using render().
  render(html`<span>${input.label}</span>`, target);
};

export class NodeIndicator extends UI.Widget.Widget<ShadowRoot> {
  readonly #view: View;

  constructor(element?: HTMLElement, view: View = DEFAULT_VIEW) {
    super(element, {useShadowDom: 'pure'});
    this.#view = view;
  }

  override wasShown(): void {
    super.wasShown();
    this.requestUpdate();
  }

  override performUpdate(): void {
    const input: ViewInput = {
      // Whatever input the View needs.
      label: 'Node',
    };
    this.#view(input, undefined, this.contentElement);
  }
}

let nodeIndicatorProviderInstance: NodeIndicatorProvider;
export class NodeIndicatorProvider implements UI.Toolbar.Provider {
  #toolbarItem: UI.Toolbar.ToolbarItem;
  #widgetElement: UI.Widget.WidgetElement<NodeIndicator>;

  private constructor() {
    this.#widgetElement = document.createElement('devtools-widget') as UI.Widget.WidgetElement<NodeIndicator>;
    new NodeIndicator(this.#widgetElement);

    this.#toolbarItem = new UI.Toolbar.ToolbarItem(this.#widgetElement);
  }

  item(): UI.Toolbar.ToolbarItem|null {
    return this.#toolbarItem;
  }

  static instance(opts: {forceNew: boolean|null} = {forceNew: null}): NodeIndicatorProvider {
    const {forceNew} = opts;
    if (!nodeIndicatorProviderInstance || forceNew) {
      nodeIndicatorProviderInstance = new NodeIndicatorProvider();
    }

    return nodeIndicatorProviderInstance;
  }
}
```

If a widget-backed `ToolbarItem` needs to start hidden, call `toolbarItem.setVisible(false)` after `show()` or from `performUpdate()` rather than in the provider constructor. Calling `setVisible(false)` while `<devtools-widget>` is still detached adds `.hidden` to the host element, which `Widget.show()` strips when `Toolbar.appendToolbarItem()` connects the item.

### Lightweight `ToolbarItem` Button Views

When a toolbar item owner only renders a custom `<button>` without needing an independent `UI.Widget` lifecycle, pass a real element directly to `new UI.Toolbar.ToolbarItem(document.createElement('button'))` and render into `toolbarItem.element` via a 3-parameter view function using `render(..., target, {container})`. Never render into `document.createDocumentFragment()` and pass `fragment.firstElementChild` to `ToolbarItem`, because reparenting the element into a toolbar detaches it from Lit's `ChildPart` markers inside the fragment:

```typescript
interface ButtonViewInput {
  title: string;
  tooltip: string;
  onClick: () => void;
}

const BUTTON_VIEW = (input: ButtonViewInput, _output: undefined, target: HTMLElement): void => {
  render(html`<span class="content">${input.title}</span>`, target, {
    container: {
      classes: ['history-dropdown-button'],
      attributes: {
        'aria-haspopup': 'true',
        title: input.tooltip,
        jslog: `${VisualLogging.dropDown('history')}`,
      },
      listeners: {click: input.onClick},
    },
  });
};
```

## Highlighting text

### (UI.UIUtils.highlightRangesWithStyleClass or Highlighting.HighlightManager)

Use the `<devtools-highlight>` component to highlight text ranges within its
container. The component takes two attributes: `ranges`, which is a
space-separated list of `offset,length` pairs, and `current-range`, which is a
single `offset,length` pair to highlight with a different color.

The component will automatically sort and merge the ranges provided.

```html
<div style="position:relative">
  <devtools-highlight ranges="10,2 1,3 2,3" current-range="5,3">
    This is some text to highlight.
  </devtools-highlight>
</div>
```

In this example, the ranges `1,3` and `2,3` will be merged into `1,4`. The
ranges `10,2` and the current range `5,3` will also be highlighted.

## Migrating `UI.ListControl`

Replace `UI.ListControl` (and `UI.ListModel` / `UI.ListControl.ListDelegate`) in `ListMode.NonViewport` with declarative Lit rendering inside `DEFAULT_VIEW`. Preserve `ListControl`'s accessibility, keyboard, and visual-logging behavior:

1. **Container & item ARIA parity**: Render a scrollable container (`overflow-y: auto` in CSS) with `role="listbox"` (or `role="menu"` with `aria-label` for menu dropdowns) and direct `role="option"` (or `role="menuitem"`) children via `.map((item, index) => ...)`, setting `aria-setsize=${input.items.length}`, `aria-posinset=${index + 1}`, and `aria-selected=${isSelected ? 'true' : 'false'}`. Choose one WAI-ARIA composite focus pattern and never mix both:
   - **Roving `tabindex` on items** (recommended when items track `keydown` via `VisualLogging.item()`): set `tabindex="-1"` on the container (with **no** `aria-activedescendant`), bind `tabindex=${isFocused ? 0 : -1}`, `?autofocus=${isFocused && !item.hidden}`, and `@keydown` on each `role="option"`, and expose a `focusItem` callback on `ViewOutput` so the presenter moves DOM focus and scrolls the target option into view after `await this.updateComplete`.
   - **Container focus with `aria-activedescendant`** (used in transient popups such as `TimelineHistoryManager` `DropDown`): keep DOM focus, `tabindex="0"` (or `tabindex="-1" autofocus`), `@keydown`, and `aria-activedescendant=${ifDefined(selectedId)}` on the container, and omit `tabindex` on items.
2. **Keyboard navigation & default `jslog`**: Handle `ArrowUp` and `ArrowDown` with wrap-around while skipping hidden items, plus `Home` and `End` (`PageUp` and `PageDown` are no-ops in `NonViewport` mode). On items that do not define a custom `jslog`, apply `ListControl`'s default `VisualLogging.item().track({click: true, resize: true, keydown: 'ArrowUp|ArrowDown|PageUp|PageDown|Home|End'})`.
3. **Domain `Item` callbacks & view-owned `ContextMenu`**: Pass read-only domain or view-model `Item` objects (along with `selectedItem: Item|null` and `focusedItem: Item|null`) in `ViewInput` and callbacks (`onSelect: (item: Item) => void`) rather than array indices, which become stale across concurrent rebuilds. Construct `new UI.ContextMenu.ContextMenu(event)`, invoke `input.onContextMenu(item, contextMenu)`, and call `void contextMenu.show()` inside `DEFAULT_VIEW` so DOM `Event` objects stay in the view.
4. **Separate `#rebuildItems()` from `performUpdate()` & remove dead `:first-child` CSS**: Rebuild item objects only when model data changes (`#rebuildItems()`), never inside `performUpdate()`, so UI toggles (such as filter or ignore-list checkboxes) do not recreate items or reset selection. Audit stylesheet rules on list items for `:first-child`: `UI.ListControl` always prepended an empty top spacer `<div>`, so `:first-child` item rules never matched before migration and activate once items render as direct children.

**Before:**
```typescript
class CallStackPane extends UI.Widget.VBox implements UI.ListControl.ListDelegate<Item> {
  readonly #items = new UI.ListModel.ListModel<Item>();
  readonly #list = new UI.ListControl.ListControl(this.#items, this, UI.ListControl.ListMode.NonViewport);

  constructor() {
    super();
    this.contentElement.appendChild(this.#list.element);
  }

  createElementForItem(item: Item): Element {
    const element = document.createElement('div');
    element.className = 'list-item';
    element.textContent = item.title;
    return element;
  }

  heightForItem(_item: Item): number {
    return 0;
  }

  isItemSelectable(_item: Item): boolean {
    return true;
  }

  selectedItemChanged(_from: Item|null, _to: Item|null, _fromEl: HTMLElement|null, _toEl: HTMLElement|null): void {}
  updateSelectedItemARIA(_fromEl: Element|null, _toEl: Element|null): boolean {
    return false;
  }
}
```

**After:**
```typescript
export interface ViewInput {
  items: readonly Item[];
  selectedItem: Item|null;
  focusedItem: Item|null;
  onSelect: (item: Item) => void;
  onNavigate: (item: Item, key: 'ArrowUp'|'ArrowDown'|'Home'|'End') => void;
  onContextMenu: (item: Item, menu: UI.ContextMenu.ContextMenu) => void;
}

export interface ViewOutput {
  focusItem?: (item: Item) => void;
}

type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;

export const DEFAULT_VIEW: View = (input, output, target) => {
  const {classMap, ref} = Directives;
  const itemElements = new WeakMap<Item, HTMLElement>();
  output.focusItem = (item: Item): void => {
    const element = itemElements.get(item);
    element?.focus();
    element?.scrollIntoView({block: 'nearest'});
  };
  render(html`
    <div class="item-list"
        role="listbox"
        tabindex="-1"
        ?hidden=${input.items.length === 0}>
      ${input.items.map((item, index) => {
        const isSelected = item === input.selectedItem;
        const isFocused = item === input.focusedItem;
        return html`
          <div ${ref(el => {
                if (el instanceof HTMLElement) {
                  itemElements.set(item, el);
                } else {
                  itemElements.delete(item);
                }
              })}
              class=${classMap({'list-item': true, selected: isSelected})}
              role="option"
              aria-setsize=${input.items.length}
              aria-posinset=${index + 1}
              aria-selected=${isSelected ? 'true' : 'false'}
              ?hidden=${item.hidden}
              tabindex=${isFocused ? 0 : -1}
              ?autofocus=${isFocused && !item.hidden}
              jslog=${VisualLogging.item().track({
                click: true,
                resize: true,
                keydown: 'ArrowUp|ArrowDown|PageUp|PageDown|Home|End',
              })}
              @click=${() => input.onSelect(item)}
              @contextmenu=${(event: Event) => {
                const menu = new UI.ContextMenu.ContextMenu(event);
                input.onContextMenu(item, menu);
                void menu.show();
              }}
              @keydown=${(event: KeyboardEvent) => {
                if (event.key === 'ArrowUp' || event.key === 'ArrowDown' ||
                    event.key === 'Home' || event.key === 'End') {
                  input.onNavigate(item, event.key);
                  event.consume(true);
                }
              }}>
            ${item.title}
          </div>`;
      })}
    </div>
  `, target);
};

class CallStackPane extends UI.Widget.VBox {
  readonly #view: View;
  readonly #viewOutput: ViewOutput = {};
  #items: Item[] = [];
  #selectedItem: Item|null = null;
  #focusedItem: Item|null = null;

  constructor(element?: HTMLElement, view: View = DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }

  override wasShown(): void {
    super.wasShown();
    this.requestUpdate();
  }

  override performUpdate(): void {
    this.#view(
        {
          items: this.#items,
          selectedItem: this.#selectedItem,
          focusedItem: this.#focusedItem,
          onSelect: item => {
            this.#selectedItem = item;
            this.#focusedItem = item;
            this.requestUpdate();
          },
          onNavigate: (item, key) => void this.#onNavigate(item, key),
          onContextMenu: (_item, _menu) => {},
        },
        this.#viewOutput,
        this.contentElement,
    );
  }

  async #onNavigate(item: Item, key: 'ArrowUp'|'ArrowDown'|'Home'|'End'): Promise<void> {
    const visible = this.#items.filter(candidate => !candidate.hidden);
    if (visible.length === 0) {
      return;
    }
    const curr = visible.indexOf(item);
    const targetItem = key === 'Home' ? visible[0] :
        key === 'End'                 ? visible[visible.length - 1] :
        key === 'ArrowDown'           ? visible[curr === -1 ? 0 : (curr + 1) % visible.length] :
                                        visible[curr <= 0 ? visible.length - 1 : curr - 1];
    this.#focusedItem = targetItem;
    this.requestUpdate();
    await this.updateComplete;
    this.#viewOutput.focusItem?.(targetItem);
  }
}
```

## Migrating `UI.ListWidget.ListWidget`

Replace the legacy imperative `UI.ListWidget.ListWidget` (which rendered inline editing controls and required custom delegates) with the modern `<devtools-list>` component.

**Anti-pattern — Do NOT pass `list: UI.ListWidget.ListWidget` in `ViewInput` to `WrapperWidget`:**
Do not keep `this.list = new UI.ListWidget.ListWidget(this)` and `implements UI.ListWidget.Delegate` on the presenter (imperatively calling `this.list.clear()`, `this.list.appendItem()`, `this.list.addNewItem()`), render `renderItem`/`beginEdit` into `DocumentFragment` adapters, and mount `this.list` via `UI.Widget.WrapperWidget`. That leaks a view widget into the presenter's state and misuses `WrapperWidget`. Instead:
- **Recommended (`<devtools-list>`)**: Replace `UI.ListWidget` and `UI.ListWidget.Delegate` with `<devtools-list>`, passing pure data (`items`, `editingItem`, `validationError`) and domain-item callbacks (`onEdit: (item: Item) => void`, `onDelete: (item: Item) => void`, `onCommitEdit`, `onCancelEdit`) in `ViewInput`, and rendering all markup inside `DEFAULT_VIEW`.
- **Incremental fallback (if preserving legacy `ListWidget.Editor` DOM/screenshot goldens temporarily)**: Move `ListWidget` and `ListWidget.Delegate` ownership out of the presenter and into the view layer — pass only pure data and callbacks in `ViewInput`, encapsulate `ListWidget` + `ListWidget.Delegate` inside a small view-layer child `Widget` instantiated via `${widget(...)}` in `DEFAULT_VIEW`, and expose a narrow action callback on `ViewOutput` (e.g. `output.addNewItem = () => ...`) if needed.

### Guidelines
1. **Dialogue Modals for Complex Editors:** If the editor contains multiple input fields (e.g., location details, headers), show the editor in a modal card dialog powered by `UI.Dialog.Dialog`.
2. **Inline Prompts or Rows for Trivial Editors:** If the editor is trivial (i.e., a single text input, such as URL pattern or regex ignore-list rules), handle editing inline using a `<devtools-prompt>` component (see `RequestConditionsDrawer.ts`) or an inline editor row in the template (see `EditFileSystemView.ts`). When using `<devtools-prompt>`, clicking the item focuses the prompt and toggles `editing` mode inline, dispatching `@commit` and `@cancel` events to update the state.
3. **Persistent `.editor-container` & `.value` Binding for Inline Multi-Field Editors:** When rendering an inline multi-field editor that hosts child widgets via `${widget(...)}`, keep `.editor-container` mounted in the DOM and toggle `?hidden=${!input.editorState}` rather than conditionally returning `nothing`, so child widgets are not disconnected and recreated between add and edit flows. When `#onEditorInput` calls `this.performUpdate()` synchronously so submit-button disabled state updates immediately on `'input'`, bind `.value=${editorState.values[name]}` without `Directives.live(...)` (and reset `#editorValues` on cancel or commit) so a synchronous re-render on the first control in a batch helper does not overwrite pending DOM `.value` assignments on sibling controls.
4. **Conditionally render list:** Use `<devtools-list>` and conditionally render it inside the card only if the list has elements (`input.items.length > 0`). This ensures empty state layout rules are correctly applied and prevents extra spacing/gaps.
5. **Declarative dialog views:** Define the edit/add modal content in a separate, customizable 3-parameter view function (e.g. `DEFAULT_DIALOG_VIEW = (input, _output: undefined, target) => ...`). Instantiating `UI.Dialog.Dialog` in the class is fine, but its content rendering should be driven declaratively by the dialog view function.
6. **Common styles integration:** Ensure `{includeCommonStyles: true}` is passed when rendering elements into the DOM inside test setups to import proper layout variables and global typography styles (e.g. Roboto).

**Before:**
```typescript
class SettingsTab extends UI.Widget.VBox implements UI.ListWidget.Delegate<Location> {
  private readonly listWidget: UI.ListWidget.ListWidget<Location>;
  constructor() {
    super();
    this.listWidget = new UI.ListWidget.ListWidget(this);
    this.listWidget.show(this.element);
  }

  renderItem(item: Location, editable: boolean): Element {
    const element = document.createElement('div');
    element.createChild('span').textContent = item.title;
    return element;
  }

  beginEdit(item: Location): UI.ListWidget.Editor<Location> {
    const editor = new UI.ListWidget.Editor<Location>();
    editor.createInput('title', 'text', 'Title', titleValidator);
    return editor;
  }

  commitEdit(item: Location, editor: UI.ListWidget.Editor<Location>, isNew: boolean): void {
    item.title = editor.control('title').value;
    this.update();
  }
}
```

**After:**
```typescript
export interface SettingsTabInput {
  items: readonly Location[];
  onAddClicked: () => void;
  onEdit: (item: Location) => void;
  onDelete: (item: Location) => void;
}

export const DEFAULT_VIEW: View = (input, _output, target) => {
  render(html`
    <devtools-card heading="Locations">
      ${input.items.length > 0 ? html`
        <devtools-list
          .editable=${true}
          .deletable=${true}
          @edit=${(e: Lists.List.ItemEditEvent) => {
            const item = input.items[e.detail.index];
            if (item) {
              input.onEdit(item);
            }
          }}
          @delete=${(e: Lists.List.ItemRemoveEvent) => {
            const item = input.items[e.detail.index];
            if (item) {
              input.onDelete(item);
            }
          }}>
          ${input.items.map((item, index) => html`
            <div slot="slot-${index}">
              <span>${item.title}</span>
            </div>
          `)}
        </devtools-list>
      ` : nothing}
      <devtools-button .variant=${Buttons.Button.Variant.OUTLINED} @click=${input.onAddClicked}>
        Add location
      </devtools-button>
    </devtools-card>
  `, target);
};

export interface SettingsTabDialogInput {
  editingValues: {title: string};
  validationErrors: {title: string | null};
  onTitleInput: (val: string) => void;
  onCancel: () => void;
  onSave: () => void;
}

export const DEFAULT_DIALOG_VIEW = (
    input: SettingsTabDialogInput,
    _output: undefined,
    target: HTMLElement,
): void => {
  render(html`
    <div class="editor-container">
      <input type="text" .value=${input.editingValues.title} @input=${(e: Event) => input.onTitleInput((e.target as HTMLInputElement).value)}>
      <devtools-button .variant=${Buttons.Button.Variant.OUTLINED} @click=${input.onCancel}>
        Cancel
      </devtools-button>
      <devtools-button .variant=${Buttons.Button.Variant.PRIMARY} @click=${input.onSave}>
        Save
      </devtools-button>
    </div>
  `, target);
};
```
