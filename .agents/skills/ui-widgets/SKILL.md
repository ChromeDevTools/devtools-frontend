---
name: devtools-ui-widgets
description: Guidelines for building UI widgets using the MVP architecture in DevTools. Covers Widget lifecycle, lit-html views, and state management.
---

## UI Widget Framework Guide (MVP Architecture)

Adhere strictly to the Model-View-Presenter (MVP) architecture.

* **Models** (`front_end/models/`): Handle business logic and application state. MUST NOT have knowledge of the UI.
* **Presenters (`Widget`)**: Orchestrate data flow, manage UI-specific state, and handle interactions.
* **Views (`function`)**: Purely presentational. Stateless functions that receive data/callbacks and render using `lit-html`.

**Refactoring Note:** When refactoring legacy widgets to this framework, the widget's class name MUST NOT be changed. Truly reusable UI primitives (`front_end/ui/components/**`, `front_end/ui/kit/**`) stay custom elements (`HTMLElement`) and should not be migrated to `DEFAULT_VIEW` or `UI.Widget`, whereas single-use custom elements under `front_end/panels/**/components/` used solely for encapsulation in one feature should migrate to `UI.Widget` with `@scope to (devtools-widget > *)` styles.

### Presenter (`Widget`) Rules

* Location: Co-located in the same file as its View.
* MUST extend a base `UI.Widget` class (e.g., `UI.Widget.Widget`). Note that `UI.Widget.Widget` is not an `HTMLElement` and must be appended via `.show()` or `UI.Widget.widget`
* Constructor MUST assign the injected view function to a private `#view` field.
* Constructor MUST call `super()`. If taking `element?: HTMLElement`, pass it to `super(element)`. `super(true)` is forbidden. Do not pass `classes` or `jslog` in `WidgetOptions` (`super(..., {classes: [...], jslog: ...})`); instead, pass container CSS classes and `jslog` via the third parameter of `render(template, target, {container: {classes: [...], attributes: {jslog: ...}}})` in the view function (and if the widget uses shadow DOM, pass `useShadowDom: 'pure'` and extend `Widget<ShadowRoot>` / `VBox<ShadowRoot>` with `target: HTMLElement|DocumentFragment` so `render()` applies `container.classes` and `container.attributes` to the shadow host `this.element`).
  * **Light DOM vs. `useShadowDom: 'pure'`:** Light DOM (`super(element)`) is the default. Use `useShadowDom: 'pure'` (`Widget<ShadowRoot>` / `VBox<ShadowRoot>`) only when `<slot>` projection is needed or an inline `<style>` tag pollutes ancestor `.textContent` assertions in tests (`axe_core_test_runner.js` already normalizes `ShadowRoot` to `element.host`). Note that on legacy `useShadowDom: true` widgets, `this.contentElement` is an inner `<div class="widget">` inside the shadow root rather than the host `this.element`, whereas `useShadowDom: 'pure'` sets `this.contentElement` to the `ShadowRoot` itself (`ui/lit/render.ts` applies `container` options to `shadowRoot.host`).
  * **Multi-branch `container` options:** Views with multiple `render()` branches that pass `{container: {classes, attributes}}` MUST pass identical `container` options on **every** `render()` branch, because omitting them strips previously applied `classes` and `attributes` (such as `jslog`) on branch switches.
  * **Dual-overload `Widget<ShadowRoot>` promotion:** When keeping a legacy positional constructor alongside `(element?: HTMLElement, view?: View)`, place `constructor(element?: HTMLElement, view?: View);` **last** before the implementation signature and type `View`'s target as `HTMLElement|ShadowRoot` so `ConstructorParameters` and `ViewFunctionHelpers` (`strictFunctionTypes`) resolve cleanly.
* Dependencies from `Universe` SHOULD be requested via static `INJECT`: `static override readonly INJECT = [...] as const;` and received as constructor parameter #2 (`[dep1, dep2]: UI.Widget.WidgetDependencies<typeof MyWidget>`).
* Styling MUST be handled within the View. `this.registerRequiredCSS()` is forbidden.
* Initial render MUST be triggered in `override wasShown(): void` by calling `this.requestUpdate()`. External model, workspace, `TargetManager`, and setting subscriptions SHOULD be attached in `wasShown()` via `this.registerMountDisposable(...)` / `this.registerMountDeferred(...)` (which automatically dispose on `wasHidden()` and `detach()`, and throw if called when `!this.isShowing()`), or detached symmetrically in `willHide()` for non-disposable resources. Reconcile incremental state changes that occurred while hidden rather than unconditionally calling `reset()` and wiping populated presenter state (such as open tree folders or selection) on every re-show. Prefer `this.isHidden()` over `!this.isShowing()` when checking whether a widget is not visible.
  * **`#needsUpdate` guard across `detach()` / re-show:** When a widget flushes `performUpdate()` in a legacy positional constructor or can have updates queued before `detach()` cancels them, guard `wasShown()` with `#needsUpdate = true` (set `this.#needsUpdate = true` before `this.requestUpdate()` in setters, clear `this.#needsUpdate = false` in `performUpdate()`, and check `if (this.#needsUpdate) { this.requestUpdate(); }` in `wasShown()`) instead of `#hasRendered = false` (which drops updates cancelled by `detach()`).
  * **Notifying manual-layout parents after dynamic child removal (`wasHidden()`):** Most widgets do not need manual parent resize notifications. When a dynamically dismissed child widget (such as `Infobar`) sits inside a manual-layout parent that requires `this.parentWidget()?.doResize()` after the child leaves the DOM, hook `override wasHidden()` rather than `dispose()` or `override onDetach()` (`dispose()` runs while `<devtools-widget>` is still connected, and `<devtools-widget>` disconnect skips `onDetach()`).
* MUST hold all UI state as private class fields (e.g., `#counter`).
* To schedule a UI update, MUST call `this.requestUpdate()` asynchronously across all presenter methods, property setters, and event handlers. `performUpdate()` MUST NOT be called directly (except in `UI.Dialog.Dialog` / `UI.GlassPane.GlassPane` wrappers where `requestUpdate()` is unavailable because they wrap an internal `#widget` instead of extending `Widget`—note `UI.Panel.Panel` extends `VBox` -> `Widget` and **does** inherit `requestUpdate()`, as does `UI.Dialog.DialogWidget`—or when synchronous layout measurement is documented as strictly required). Presenter and presenter-node classes MUST NOT expose imperative view-refresh methods (e.g., `updateTrailingIcons()`, `updateIcon()`); all visual output should be derived declaratively in the view function.
  * **Never call `this.requestUpdate()` reentrantly inside `performUpdate()`:** Doing so triggers `UpdateState.INTERRUPTED`, aborts the active update controller, and queues a redundant animation frame. Call `this.requestUpdate()` at top-level event and action entrypoints instead of inside helpers called during `performUpdate()`.
  * **Blink `web_tests` & synchronous `performUpdate()` exceptions:** When migrating a widget whose constructor previously built DOM synchronously, check whether legacy callers or Blink `web_tests` (`a11y-axe-core/`, `lighthouse/`, `console/`, `heap_profiler/`) inspect DOM synchronously right after construction. Never call `this.performUpdate()` synchronously solely as a workaround for legacy Blink `web_tests`—land a preceding `chromium/src` CL updating those web tests (or their `*TestRunner.js` helpers) to `await UI.Widget.Widget.allUpdatesComplete` instead. Synchronous `this.performUpdate()` is justified only when production callers require immediate DOM: (1) a caller immediately invokes `.focus()` on a child right after unhiding its container, or (2) `PopoverHelper`, tooltip bounds, or a legacy positional caller measures or inspects layout synchronously before `requestAnimationFrame` (including under `sinon.useFakeTimers()` where `clock.restore()` runs before the next frame).

### View (`function`) Rules

* MUST be a pure function, typically named `DEFAULT_VIEW`, in the same file as the Presenter.
* MUST use the signature: `(input: ViewInput, output: ViewOutput, target: HTMLElement): void` (ESLint's `isViewFunction` requires 3 identifier parameters ending with `input`, `output`, and `target`/`element`/`container`, returning `void` or `Promise<void>` or omitting the return annotation).
  * `input`: Data and event handlers from the Presenter.
  * `output`: Callbacks for imperative actions (e.g., focus) provided to the Presenter. If unused, inline `output: undefined` directly in the view function signature (`type View = (input: ViewInput, output: undefined, target: HTMLElement) => void`) and pass `undefined` from the presenter—never declare a `type ViewOutput = undefined` or `type Output = undefined` alias, and never use `{}`, `object`, `Record<string, never>`, or an empty `ViewOutput` interface (which `@devtools/no-empty-view-output` forbids).
  * `target`: The HTML element (or `ShadowRoot` / `DocumentFragment`) to render into.
* The `input` parameter MUST NOT be destructured. Always use `input.propertyName`.
* Responsibility: Render a `lit-html` template into `target`.
  * **Template Formatting & Whitespace:** The custom `html` tag from `ui/lit/lit.js` (`front_end/ui/lit/strip-whitespace.ts`) automatically strips `\n\s*` outside of `<...>` tags at runtime, so multi-line formatting between text interpolations and inline elements (`<span>`, etc.) does not introduce whitespace text nodes.
* **Event & callback contracts:** Unpack DOM events (`event.preventDefault()`, `(e.target as HTMLInputElement).checked`, `e.detail`) and construct/show context menus (`const contextMenu = new UI.ContextMenu.ContextMenu(event); input.onContextMenu(item, contextMenu); void contextMenu.show();`) inside `DEFAULT_VIEW` rather than forwarding DOM `Event` objects to the presenter. Pass domain `Item` objects in callbacks (`onSelect: (item: Item) => void`), never array indices that go stale across concurrent rebuilds. Because `ui/lit/render.ts` passes no `host` option to Lit, `@event=${fn}` bindings require arrow functions or `.bind(this)` (Lit swaps the stored callback on re-render without re-registering DOM listeners).
* MUST NOT hold state, fetch data, or perform business logic.

#### Helper Functions in Views vs. Child Widgets

Complex views and repeated item rows should be broken down using pure helper functions returning `LitTemplate` inside `DEFAULT_VIEW` (iterating over pure data arrays on `input`), rather than extracting stateless single-row or single-item child `UI.Widget` subclasses. Only extract a child `UI.Widget` when the sub-component owns independent lifecycle (`wasShown`/`willHide`), external subscriptions, or an isolated DOM mutation boundary (such as editable `<devtools-prompt>` rows inside `<devtools-tree>`).

```ts
// clang-format off
const DEFAULT_VIEW = (input: ViewInput, _output: undefined, target: HTMLElement): void => {
  const renderHeader = (): LitTemplate => {
    return html`<h1>${input.title}</h1>`;
  };
  // ...
  render(html`
    <div class="child-widget">
      ${renderHeader()}
    </div>
  `, target);
};
// clang-format on
```

### Composition

* To render a child widget, the parent's View MUST use the lit-html directive `UI.Widget.widget`.
* **Prefer `${widget(WidgetClass, {params})}` directly as a child expression** over `<devtools-widget ${widget(WidgetClass, {params})}></devtools-widget>`. Never double-wrap `<devtools-widget>${widget(WidgetClass, {params})}</devtools-widget>` (because `widget()` as a child expression already renders `<devtools-widget>`), and never wrap `${widget(ChildWidget, ...)}` in an extra container `<div>` just to attach layout classes or attributes. Only use an explicit `<devtools-widget>` tag when you need to set HTML attributes/classes, apply additional directives (such as `widgetRef` or `ref`), or provide child nodes (an outer `<div>` is only needed for `WrapperWidget`, whose host sets `display: contents`).
* **Strongly prefer the two-argument `widget(WidgetClass, {params})` form** over the single-argument factory callback `widget(element => new WidgetClass(element, ...))`. The two-argument form automatically updates properties and calls `requestUpdate()` on subsequent renders, whereas a factory callback only runs once on initial instantiation.
* If a child widget currently exposes imperative setter methods (e.g., `setStorageKey(key)` or `setStorageBucket(bucket)`) instead of public properties/setters, convert them into standard TypeScript setters (`set storageKey(key)`, `set storageBucket(bucket)`) on the child widget so it can be instantiated and updated declaratively via the two-argument `widget(WidgetClass, {params})` directive. Setter implementations should short-circuit when the value is unchanged and call `this.requestUpdate()`.
* Configuration is passed via the parameters.
* Properties passed from a parent MUST be declared as public fields or setters on the child presenter class.
* The framework automatically updates these properties and calls `requestUpdate()` on the child when the parent re-renders.
* **Memoize `widget()` reference props:** `WidgetDirective` compares each `widgetParams` entry with strict `!==` and calls `child.requestUpdate()` whenever any reference changes. Memoize object, array, `Set`, and callback props instead of allocating fresh literals or `.bind(this)` closures in `performUpdate()`.
* **Avoid `UI.Widget.WrapperWidget`:** Do **NOT** pass `UI.Widget` instances (such as `new ChildWidget()`, `UI.TabbedPane.TabbedPane` / `tabbedLocation.tabbedPane()`, `StackLocation.widget()`, `UI.ListWidget.ListWidget`, or `UI.SplitWidget.SplitWidget`) via `ViewInput` to wrap in `UI.Widget.WrapperWidget`.
  * **Child widgets:** Refactor the child widget to accept `element?: HTMLElement` in its constructor and setters for its state, and instantiate it declaratively in the view with `${widget(ChildWidget, {...})}`.
  * **`TabbedPane` and `StackLocation`:** Create tabbed panes and stack panes declaratively in the view using `<devtools-tabbed-pane>` (or `${widget(UI.TabbedPane.TabbedPane, ...)}`) and `<devtools-stack-pane>` rather than passing a `TabbedPane` or `StackLocation.widget()` instance through `ViewInput` to `WrapperWidget`.
  * **`UI.ListWidget.ListWidget` and `UI.ListWidget.Delegate`:** Do NOT keep `this.list` and `UI.ListWidget.Delegate` on the presenter (calling `this.list.clear()`, `this.list.appendItem()`, `this.list.addNewItem()`, rendering `renderItem`/`beginEdit` into a `DocumentFragment`, and mounting `this.list` via `WrapperWidget`). Replace `ListWidget` + `ListWidget.Delegate` with `<devtools-list>` (`ui/components/lists/lists.js`) driven by pure `ViewInput` data and callbacks (using `<devtools-prompt>`, an inline editor row, or `UI.Dialog.Dialog` for editing). If legacy `ListWidget.Editor` DOM/screenshot goldens must be preserved temporarily in an incremental CL, move `ListWidget` + `ListWidget.Delegate` ownership into the view layer (e.g. a small view-layer child class extending `UI.ListWidget.ListWidget` directly and instantiated via `${widget(...)}` in `DEFAULT_VIEW`, without `WrapperWidget`) so the presenter only passes pure data and callbacks in `ViewInput`.
  * `WrapperWidget` is only justified when reparenting a shared stateful singleton across multiple containers (such as `ConsoleView.instance()` or `SourcesView`) or bridging an opaque `UI.Widget` returned by an external factory. Remember that `WrapperWidget` sets `display: contents` on its `<devtools-widget>` host element, so never put sizing, border, or background classes on that `<devtools-widget>` host (wrap it in a `<div>` instead).
* **External imperative DOM hosts & `widgetCounterMap`:** `Node.prototype.appendChild`, `insertBefore`, `removeChild`, and `removeChildren` throw on widget elements, and `markAsExternallyManaged()` under-counts ancestor `widgetCounterMap` on `detach()` (`#showWidget` skips incrementing while `detach()` still decrements). When mounting a widget into external imperative DOM (such as CodeMirror panels), call `widget.show(container, undefined, true)` after the external host connects `container` to the DOM, paired with `widget.detach()` before `container` is removed.
* **`SwatchPopoverHelper` triggers:** Bind `@mousedown=${(e: Event) => e.consume()}` on the trigger element so `SwatchPopoverHelper`'s document `mousedown` listener does not close the popover before `click` fires, and `await child.updateComplete` (obtained via `widgetRef`) before `SwatchPopoverHelper.show()`.
* **Non-widget render adapters:** For CodeMirror `WidgetType.toDOM()` or `ListWidget.Delegate.renderItem()`, render a 3-parameter view `(input, _output: undefined, target: DocumentFragment): void` into `document.createDocumentFragment()` and return `fragment.firstElementChild`. For `UI.Toolbar.Provider` items that do not need a full `Widget`, pass a real element to `new UI.Toolbar.ToolbarItem(document.createElement('button'))` and call `render(tpl, toolbarItem.element, {container: {classes, attributes, listeners}})` directly (never render into a `DocumentFragment` and reparent `fragment.firstElementChild`, which detaches Lit's `ChildPart` markers), or return `<devtools-button>` templates from `toolbarItems()`.
* **Listening to Child Widget Events (`eventMixin`):** When a child `UI.Widget` uses `Common.ObjectWrapper.eventMixin(UI.Widget.Widget)`, calling `this.dispatchEventToListeners(Events.FOO, payload)` also dispatches a non-bubbling `new CustomEvent(Events.FOO, {detail: payload})` on the widget's host `<devtools-widget>` element. Parent Lit templates can listen declaratively with `<devtools-widget ${widget(ChildWidget, {...})} @Foo=${(e: CustomEvent<Payload>) => input.onFoo(e.detail)}></devtools-widget>` (Lit preserves the case of `@Foo` from the template string). This only works on the `<devtools-widget>` element itself (the `CustomEvent` does not bubble) and only for `UI.Widget` classes using `eventMixin` (plain `ObjectWrapper` subclasses do not have `dispatchDOMEvent`).

## Refactoring Legacy Components

When migrating imperative components (extending `UI.Widget.VBox`, `UI.Panel.Panel`, or `HTMLElement`) to the MVP architecture:

1.  **Analyze Rendering Logic:** Identify where DOM is created (constructor, `wasShown`, imperative methods). This logic moves to the `DEFAULT_VIEW`.
2.  **Convert Base Class:**
    *   Prefer extending `UI.Widget.Widget` (or `UI.Panel.Panel` for panels, which extends `VBox` -> `Widget` and **does** inherit `requestUpdate()`).
    *   **Special Case:** `UI.Dialog.Dialog` and `UI.GlassPane.GlassPane` wrap an internal `#widget` instead of extending `Widget`, so render into `this.contentElement` directly via a view function (or compose `UI.Dialog.DialogWidget` declaratively via ``${widget(UI.Dialog.DialogWidget, {open, content: html`...`})}`` in a parent view rather than subclassing it).
3.  **State Migration:** Move DOM-stored state to `#private` class fields and schedule updates via `this.requestUpdate()`.
4.  **Update Usage:** Replace `new MyComponent()` instantiations with declarative `${widget(MyComponent, {params})}` in parent templates.
5.  **Scoping Styles:** Ensure your CSS file uses an `@scope to (devtools-widget > *)` block to prevent style leaks. Land `@scope` CSS wrapping in its own small, standalone CL separate from widget migration CLs so visual regressions are easy to bisect:
    ```css
    @scope to (devtools-widget > *) {
      ...
    }
    ```

## Key Implementation Details (Gotchas)

### Styling Strategy
DevTools widgets typically render into Light DOM (the default for `UI.Widget`). To ensure styles are scoped to the component and do not leak into child widgets, wrap your CSS in an `@scope` block:

```css
/* myWidget.css */
@scope to (devtools-widget > *) {
  :scope {
    display: flex;
  }
  .my-class { ... }
}
```

Then, include the styles in your `DEFAULT_VIEW`:

```ts
import myWidgetStyles from './myWidget.css.js';
// ...
render(html`
  <style>${myWidgetStyles}</style>
  <div class="my-widget">...</div>
`, target);
```

**Automated Lint Enforcement:**
- `@devtools/no-unscoped-light-dom-styles` (ESLint): checks stylesheets injected by Light DOM widgets (`<style>${styles}</style>`, `this.registerRequiredCSS()`, `appendStyle()`) and requires all rules to sit inside a top-level `@scope` block.
- `plugin/check_scope_selectors` (stylelint): unconditionally forbids `:host` inside `@scope` (even with `:scope` or `&`), and flags ancestor selectors that receive an implicit `:scope ` descendant combinator and cannot match without `:scope` or `&` (`:host-context()`, `:root`, `html`, `body`, `.theme-with-dark-background`, `.platform-*`, `.overlay-scrollbar-enabled`).

**Key `@scope` Gotchas & Rules:**
*   **`:scope` instead of `:host`**: `:host` is Shadow DOM-only and never matches inside `@scope`. Before replacing `:host` with `:scope` in a Light DOM stylesheet, check whether an ancestor shadow root exists in production: if no ancestor shadow root exists up to `document.body`, `:host` was dead and should be deleted instead of activated; if an ancestor shadow root exists, `:host` targeted that ancestor's shadow host rather than this widget's root container, so replacing `:host` with `:scope` silently moves those styles onto the child widget's container. Move rules still needed on the ancestor host into the ancestor's Shadow DOM stylesheet, and use `:scope` only when migrating a Shadow DOM widget itself to Light DOM or intentionally styling this widget's root container.
*   **Root wrapper class and `<style>` placement**: Because un-anchored selectors inside `@scope` gain an implicit `:scope ` descendant combinator, place `<style>${styles}</style>` above the widget's root wrapper `<div>` rather than inside it, or qualify classes applied to the scoping root (such as `container: {classes: [...]}`) with `:scope.my-class`.
*   **Theme-aware tokens instead of theme or platform classes**: Because un-anchored selectors inside `@scope` receive an implicit `:scope ` prefix, selectors like `.theme-with-dark-background .foo` or `:host-context(...)` look inside the widget for the ancestor class and never match. Use theme-aware design tokens (`--sys-color-*` / `--app-color-*`) instead.
*   **Design-system size tokens (`--sys-size-*`)**: Use `--sys-size-*` tokens from `front_end/design_system_tokens.css` instead of raw `px` values in `.css` files, and `calc(-1 * var(--sys-size-X))` for negative sizes (see `docs/styleguide/ux/styles.md`). Exceptions: `0`, media/container query breakpoints, and inline test fixture styles.
*   **Shared stylesheets**: Do not inject `inspectorCommonStyles` or `textButtonStyles` into Light DOM views (`installComponentRootStyles()` already injects them globally into the document and shadow roots). When a `.css` file (with no `:host`, `:root`, or ancestor theme selectors) is shared only between Light DOM and `useShadowDom` / `useShadowDom: 'pure'` widgets, wrap the `.css` file directly in `@scope to (devtools-widget > *)` (`:scope` matches the shadow host in `useShadowDom: 'pure'`) and import `./Foo.css.js` directly rather than via a namespace import (`Foo.barStyles`), preserving CSS hot reload. Wrap other shared stylesheets inline as `<style>@scope to (devtools-widget > *) { ${styles} }</style>` so Shadow DOM consumers stay unaffected. When a stylesheet also injects rules into `<devtools-tree .template>` (for example using `:host-context(...)` or styling inside nested `<devtools-widget>` nodes), split the tree rules into a separate `*Tree.css` file so the Light DOM sheet can be wrapped in `@scope` cleanly.
*   **Lower boundary and imperative child widgets**: The `(devtools-widget > *)` lower boundary stops cascading into declarative `<devtools-widget>` children (`${widget(...)}`), but it does **not** stop at legacy imperatively attached `<div class="widget">` children (`childWidget.show(container)`). When parent-owned DOM must stay inside `@scope` across a layout-only `VBox`, use declarative `<div ${widget(UI.Widget.VBox)}>` instead of `<devtools-widget ${widget(UI.Widget.VBox)}>` (which starts a lower `@scope` boundary) or imperative `Directives.ref(...)` construction (which bypasses `registerWidgetConfig` and lifecycle tracking). Parent Light DOM `@scope to (devtools-widget > *)` rules still match elements slotted into Shadow DOM custom elements like `<devtools-split-view>` or `<devtools-tabbed-pane>`; they only stop at a child `<devtools-widget>` matching the `devtools-widget > *` lower boundary. Because `::slotted(...)` only matches top-level slotted elements and moving parent-specific classes into a shared child widget's sheet couples the child to its caller, only move slotted-element rules into a Shadow DOM `<devtools-widget>` child's stylesheet when the child widget owns that slot contract.
*   **Small, Standalone CLs**: Always land `@scope` CSS wrapping in a dedicated, standalone CL separate from logic, template, or widget-promotion CLs so visual regressions are easy to bisect.

**Note:** The `{host: input}` option in `render()` is generally **not required** unless you are using specific Shadow DOM patterns that necessitate it. The `@scope` strategy is the preferred method for style isolation in DevTools widgets.

### Legacy Interop & Refs
*   **Raw Elements:** Use `Directives.ref` (from `ui/lit/lit.js`) to obtain a reference to a raw `HTMLElement` only when strictly required for legacy imperative APIs (e.g., `splitWidget.installResizer(element)`). When a shared DevTools UI primitive (`ui/kit`, `ui/components`, `ui/legacy`) would force callers to use `ref(...)` + imperative setters just to link elements together (such as a `<devtools-menu>` trigger anchor), extend the shared primitive with an HTML-native ID/attribute API in a standalone prerequisite CL rather than adding `ref(...)` boilerplate at call sites.
*   **Child Widgets:** Use `UI.Widget.widgetRef` to obtain the class instance of a child widget inside the view function if you need to call imperative methods on it. **Do NOT store child widget instances on `ViewOutput` as a final result** (doing so is only acceptable temporarily in intermediate migration CLs). Instead, either supply all needed configuration declaratively through setters/inputs on the child widget, or if imperative calls are strictly necessary, expose narrow action functions on `ViewOutput` (e.g., `output.doLayout = () => splitWidget.doLayout()`, `output.revealPosition = pos => childWidget.revealPosition(pos)`). Do not keep `get*ForTest()` methods that return child widget instances via `ViewOutput`; tests should query rendered `<devtools-widget>` elements via `.getWidget()` or assert on `ViewInput` via `createViewFunctionStub`. **Do** preserve existing live presenter notification hooks (such as `updatedForTest()`) at their original call points when legacy Blink `web_tests` await them via `TestRunner.addSniffer`.

### Visibility (`?hidden` Attribute Only)
Toggle element visibility declaratively using the HTML `?hidden` attribute:
```ts
html`<div ?hidden=${!input.isVisible}>...</div>`
```
Never combine a `.hidden` CSS class (`classMap({hidden: ...})` or `classList.toggle('hidden', ...)`) with `?hidden` (`inspectorCommon.css` already defines `[hidden] { display: none !important; }`).
*   **`UI.Toolbar.Provider` Widgets (`new ToolbarItem(this.element)`):** `Widget.#showWidget()` unconditionally removes `'hidden'` from `this.element` when `Toolbar.appendToolbarItem` (or `show()`) mounts the widget. Any `UI.Widget` wrapping `this.element` in `UI.Toolbar.ToolbarItem` that can start hidden must re-apply `this.#toolbarItem.setVisible(...)` in `override show(...)` and `override wasShown()`, with a unit test mounting the widget into a `<devtools-toolbar>` while initially hidden.

### Declarative Default Focus (`autofocus` / `?autofocus`)
`UI.Widget.prototype.focus()` natively queries `[autofocus]` via `getDefaultFocusedElement()` across both plain HTML elements (e.g. `<devtools-tree autofocus>`) and child widgets. Mark the default focus target with `autofocus` or `?autofocus=${...}` directly in the Lit template (ensuring at most one element has `autofocus` in any render state) instead of overriding `focus()`, calling `this.setDefaultFocusedElement(...)`, plumbing focus closures through `ViewOutput`, or mutating `element.autofocus` / `setAttribute('autofocus', ...)` / `toggleAttribute('autofocus', ...)` imperatively in TypeScript or `ref(...)` callbacks.

### Directives & Built-in Elements
*   **Leaf `ref()` text helpers & `<canvas>`:** Never attach a `textContent`-mutating `ref()` helper (`setTextContentTruncatedIfNeeded`, `highlightRangesWithStyleClass`) to an element that also contains `${...}` `ChildPart` expressions (mutating `textContent` removes Lit's `ChildPart` markers and throws on re-render); isolate it on an empty leaf `<span ${ref(...)}></span>`. In `<canvas ${ref(el => ...)}>`, always call `ctx.clearRect(0, 0, el.width, el.height)` before `ctx.drawImage(...)` because inline `ref` closures re-run on every render.
*   **`ifDefined` & `styleMap`:** Destructure `const {ifDefined} = Directives;` (`lit-analyzer` rejects `Directives.ifDefined(...)` on string attributes), and use `Directives.styleMap({...})` for dynamic inline styles instead of interpolated `style="..."` strings.
*   **`<devtools-data-grid>`:** Key `Directives.repeat` by data item identity (`item => item`) rather than array index whenever cells contain `${widget(...)}`, because `DataGridElement` clones `<td>` cells with `cloneNode(true)` and misses in-place widget updates unless the `<tr>` is replaced. Place `<style>` inside `<table>` to target the grid's internal Shadow DOM (`DataGridElement` clones initial `<style>` elements and syncs `<style>${styles}</style>` updates into its shadow root via `MutationObserver`); views that also style the `<devtools-data-grid>` host element or sibling Light DOM nodes still need a `<style>` outside the grid. Direct Light DOM `<style>` children inside `<devtools-data-grid>` stay connected in Light DOM and require `@scope`, whereas ``.template=${html`...`}`` renders into an inert `<template>` fragment that does not leak and is exempted by `@devtools/no-unscoped-light-dom-styles`.
*   **`<devtools-button>`, `<devtools-checkbox>`, & `<devtools-icon>`:** On `<devtools-button>`, place `.iconName=${...}` **before** `.variant=${...}` (`set variant` renders immediately and throws if `iconName` is unset for `ICON`/`TOOLBAR` variants) and bind `.title=${...}` as a JS property rather than `title=${...}` so dynamic updates re-render the inner `<button>`. On `<devtools-checkbox>`, preserve `title=${title}` alongside `${UI.UIUtils.bindToSetting(setting)}` (when migrating `CheckboxLabel` or `SettingsUI.SettingsUI.createSettingCheckbox`) for `[title="..."]` E2E selectors; raw `<input type="checkbox">` elements are banned in Lit templates by `@devtools/no-raw-checkbox-input`. For `<devtools-icon>`, keep a side-effect `import '../../ui/kit/kit.js';` (and `../../ui/kit:bundle` in `BUILD.gn`) so the custom element registers in isolated tests.

### `<devtools-tree>` & Editable `<devtools-prompt ?editing>` Rows
*   Keep `<devtools-tree>` (`ui/legacy/legacy.js`) contracts intact without widening `front_end/ui/legacy/Treeoutline.ts` (`TreeViewElement`/`TreeViewTreeElement`). Drive selection and expansion purely via `?selected`, `?open`, `@select`, and `@expand`. Guard `@select` handlers with `Boolean(e.detail?.selectedByUser)` when presenter selection is already set, because `TreeViewElement.focus()` selects the first child with `selectedByUser: false`.
*   Keep `<devtools-prompt ?editing>` persistently mounted in the DOM and toggle `?editing` declaratively; do not duplicate `aria-label` on inner prompts when the `<li role="treeitem">` already labels the row. Pair `UI.UIUtils.markBeingEdited(container, true)` and `UI.UIUtils.markBeingEdited(container, false)` so `UI.UIUtils.isBeingEdited` suppresses focus theft.
*   **Child widget isolation for editable tree rows:** Because `<devtools-tree>` clones light DOM into shadow DOM and re-clones an `<li role="treeitem">` whenever any descendant attribute mutates, place editable prompts inside a small child `UI.Widget` (`${widget(RowPromptWidget, {...})}`) so toggling `?editing` updates the child widget in place without triggering a tree re-clone and blurring the active input.
*   Custom elements inside `<devtools-tree>` templates whose state is passed via JS properties (`.data`) must override `cloneNode(deep)` to copy `.data` and reflect dynamic state via DOM attributes so shadow clones update reliably. Place reflective attributes such as `data-badge=${badge}` on an inner `<span>` (never on `<li role="treeitem">`, where `TreeViewElement.updateNode` returns early without calling `refreshSoon()`), and style `.tree-outline li > .tree-element-title` with `display: flex; align-items: center; width: 100%` so custom icons/spans do not wrap and clip.

### Dependencies

* **View Dependencies:** The `DEFAULT_VIEW` is typically a module-level function. Ensure all dependencies (enums, constants, other components) are imported at the top of the file so they are available in the function scope.
* **Presenter (`Universe`) Dependencies:** To access dependencies managed by `Universe` (e.g. `SDK.TargetManager.TargetManager`, `Common.Settings.Settings`), declare a static `INJECT` array on the `Widget` subclass:
  ```ts
  export class MyWidget extends UI.Widget.Widget {
    static override readonly INJECT = [SDK.TargetManager.TargetManager, Common.Settings.Settings] as const;

    #targetManager: SDK.TargetManager.TargetManager;
    #settings: Common.Settings.Settings;
    #view: View;

    constructor(
      element?: HTMLElement,
      [targetManager, settings]: UI.Widget.WidgetDependencies<typeof MyWidget> = [],
      view: View = DEFAULT_VIEW,
    ) {
      super(element);
      this.#targetManager = targetManager;
      this.#settings = settings;
      this.#view = view;
    }
  }
  ```
  `instantiateWidget` automatically resolves dependencies from `Universe` via `UniverseRequestEvent` and passes them as constructor parameter #2. When mounting widgets declaratively via `widget(...)` inside `renderElementIntoDOM`, a default `TestUniverse` answers `UniverseRequestEvent` automatically (override via `setTestUniverseForWidgets`); when instantiating `new MyWidget(...)` directly in presenter unit tests, construct `const universe = new TestUniverse();` and pass `[universe.targetManager, ...]` as constructor parameter #2.

## Step-by-Step Implementation Example

### 1\. Create the Widget File and Styles

Example: `front_end/panels/my_example/MyExampleWidget.ts`.

```css
/* front_end/panels/my_example/myExampleWidget.css */
@scope to (devtools-widget > *) {
  p {
    color: blue;
  }
}
```

```ts
// front_end/panels/my_example/MyExampleWidget.ts

import * as UI from '../../ui/legacy/legacy.js';
import {html, render} from '../../ui/lit/lit.js';

import myExampleWidgetStyles from './myExampleWidget.css.js';

// 1. Define Input data shape. (Assuming Child Widget configuration for completeness)
export interface ViewInput {
  title: string;
  counter: number;
  onButtonClick: () => void;
}

// 2. Define the View function (output is undefined when no imperative actions exist).
// clang-format off
const DEFAULT_VIEW = (input: ViewInput, _output: undefined, target: HTMLElement): void => {
  render(html`
    <style>${myExampleWidgetStyles}</style>
    <div class="child-widget">
      <h3>${input.title}</h3>
      <p>Counter: ${input.counter}</p>
      <button autofocus @click=${input.onButtonClick}>Increment</button>
    </div>
  `, target);
};
// clang-format on

// 3. Type alias for the view.
type View = typeof DEFAULT_VIEW;

// 4. Define the Presenter.
export class MyExampleWidget extends UI.Widget.Widget {
  #counter: number = 0;

  // Public field REQUIRED to receive data from a parent.
  title: string = 'Default Title';

  #view: View;

  constructor(element?: HTMLElement, view: View = DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }

  override wasShown(): void {
    super.wasShown();
    // Initial render trigger.
    this.requestUpdate();
  }

  #handleButtonClick = (): void => {
    this.#counter++;
    this.requestUpdate();
  };

  override performUpdate(): void {
    const viewInput = {
      title: this.title,
      counter: this.#counter,
      onButtonClick: this.#handleButtonClick,
    };
    this.#view(viewInput, undefined, this.contentElement);
  }
}
```

### 2\. Compose Widgets (Parent Widget)

Example: `front_end/panels/parent/ParentWidget.ts`. Demonstrates passing state via `widgetConfig` and a view with no `output`.

```ts
// front_end/panels/parent/ParentWidget.ts

import * as UI from '../../ui/legacy/legacy.js';
import {html, render} from '../../ui/lit/lit.js';
import * as MyExample from '../my_example/my_example.js';

import parentWidgetStyles from './parentWidgetStyles.css.js';

const {widget} = UI.Widget;

interface ViewInput {
  title: string;
  onTitleChange: () => void;
}

// Parent View
// clang-format off
const DEFAULT_VIEW = (input: ViewInput, _output: undefined, target: HTMLElement): void => {
  render(html`
    <style>${parentWidgetStyles}</style>
    <div class="parent-container">
      <h1>Parent Widget</h1>
      <button @click=${input.onTitleChange}>Change Child Title</button>

      <!-- Pass properties to the child widget. -->
      ${widget(MyExample.MyExampleWidget.MyExampleWidget, {title: input.title})}
    </div>
  `, target);
};
// clang-format on

type View = typeof DEFAULT_VIEW;

// Parent Presenter
export class ParentWidget extends UI.Widget.Widget {
  #childTitle: string = 'Initial Title';
  #view: View;

  constructor(element?: HTMLElement, view: View = DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }

  override wasShown(): void {
    super.wasShown();
    this.requestUpdate();
  }

  #handleChangeTitleClick = (): void => {
    this.#childTitle = `Title set at ${new Date().toLocaleTimeString()}`;
    this.requestUpdate();
  };

  override performUpdate(): void {
    this.#view({
      title: this.#childTitle,
      onTitleChange: this.#handleChangeTitleClick,
    }, undefined, this.contentElement);
  }
}
```

### 3\. Testing Widgets

Ship unit tests in the **same CL** as the presenter/view change (never defer tests to a follow-up test-only CL). Testing focuses on the Presenter's logic using `createViewFunctionStub`, while template layout is covered by `assertScreenshot` / E2E tests (per `docs/ui_engineering.md`). When adding targeted unit tests for view rendering, name the suite `describe('view', ...)` (never `describe('... DEFAULT_VIEW', ...)`), and avoid 80–150 line synthetic `DEFAULT_VIEW` DOM assertion suites that duplicate presenter tests. Note that `new MyWidget()` defaults `this.element` to `<div class="widget">`, so Light DOM stylesheets written with an explicit `@scope (devtools-widget)` root require `new MyWidget(document.createElement('devtools-widget'))` (or mounting via `${widget(MyWidget)}`) in unit and screenshot tests.

* **`describe` + modular hooks / `TestUniverse`**: Use plain `describe` (from `'mocha'`) with modular setup hooks (`setupLocaleHooks()`, `setupSettingsHooks()`, `setupRuntimeHooks()`) and `TestUniverse` (see `foundation-test-migration`). Do **not** use `describeWithEnvironment` in new or migrated unit tests. For direct presenter tests (`new MyWidget(...)` with `createViewFunctionStub`) on widgets declaring `INJECT`, instantiate `const universe = new TestUniverse();` and pass `[universe.targetManager, ...]` as constructor argument #2 (`new MyWidget(...)` runs before `renderElementIntoDOM(widget)` calls `widget.show(container)`, so `setTestUniverseForWidgets` does not populate `INJECT` constructor parameters there). For widgets mounted declaratively via the `widget(...)` directive, `renderElementIntoDOM` supplies a default `TestUniverse` automatically via `UniverseRequestEvent` (overridable with `setTestUniverseForWidgets`).
* **`createViewFunctionStub`**: Stubs the view to capture `input` data.
* **`renderElementIntoDOM`**: Marks the widget as root and attaches it to the DOM to trigger lifecycle methods (like `wasShown`). In view unit tests that render templates containing `${widget(...)}`, always mount the target container with `renderElementIntoDOM(container)` instead of rendering into a detached `<div>` so child widget lifecycle (`wasShown`/`willHide`), `TestUniverse` injection, and DOM teardown succeed cleanly.
* **`view.nextInput`**: A promise that resolves with the next `input` when the widget re-renders.
* **Simulating Events**: Invoke callbacks directly (e.g., `view.input.onButtonClick()`), do not interact with the DOM.

```ts
// front_end/panels/my_example/MyExampleWidget.test.ts

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {
  renderElementIntoDOM,
} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';

import * as MyExample from './my_example.js';

const {MyExampleWidget} = MyExample.MyExampleWidget;

describe('MyExampleWidget', () => {
  setupLocaleHooks();

  // Helper to set up the widget with a stubbed view.
  async function createWidget() {
    // 1. Stub the view function.
    const view = createViewFunctionStub(MyExampleWidget);

    // 2. Instantiate the widget, injecting the stub.
    const widget = new MyExampleWidget(undefined, view);

    // 3. Render the widget into the DOM (triggers `wasShown`).
    renderElementIntoDOM(widget);

    // 4. Wait for the initial render.
    await view.nextInput;

    return {view, widget};
  }

  it('renders with initial state', async () => {
    const {view} = await createWidget();
    assert.strictEqual(view.input.counter, 0);
  });

  it('increments counter on button click', async () => {
    const {view} = await createWidget();

    // Simulate the click by invoking the callback.
    view.input.onButtonClick();

    // Wait for the re-render.
    const finalInput = await view.nextInput;

    assert.strictEqual(finalInput.counter, 1);
  });

  it('updates its title when a new one is passed in', async () => {
    const {view, widget} = await createWidget();

    widget.title = 'New Test Title';
    widget.requestUpdate();

    const finalInput = await view.nextInput;
    assert.strictEqual(finalInput.title, 'New Test Title');
  });
});
```

## Improving this Guide

This document is a living guide. If you find that the instructions are incomplete, lead to errors, or could be improved, please suggest updates. Your goal is to make this guide as helpful as possible for both human developers and your future AI counterparts.
