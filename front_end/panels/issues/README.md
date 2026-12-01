# Issues panel (`front_end/panels/issues/`)

## Overview

This module is the Issues drawer view. It shows browser issues as a tree: one row per
aggregated issue, with expandable "affected resources" sections under each row.
It lives in the `panels` layer, at the top of `core -> models -> ui -> panels`.

This module only presents issues. It must not collect or classify them. Issue
creation, aggregation, hiding and counting belong in `models/issues_manager`
(`IssuesManager`, `IssueAggregator`). Raw CDP access belongs in `core/sdk`. See
[core/sdk/README.md](../../core/sdk/README.md) for why cross-domain joins stay out of
the SDK. See [ui/legacy/README.md](../../ui/legacy/README.md) for how views are
registered.

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `issues.ts` | This module, entrypoints, the Elements panel, `devtools_panels_visibility` | Public barrel. |
| `:meta` | `issues-meta.ts` | `"../../entrypoints/*"` | Registers the `issues-pane` drawer view and the `Issue` revealer. |
| `:issues` | — (implementation, `devtools_ui_module`) | — | All view sources. Reach them through `:bundle`. |
| `:css_files` | `issuesPane.css`, `issuesTree.css` | — | Generated `*.css.js` styles. |
| `./components:bundle` | `components/components.ts` | This module, `devtools_panels_visibility` | `HideIssuesMenu` and `ElementsPanelLink` widgets. |
| `:unittests` | `*.test.ts` | `testonly` | Unit tests. |

`BUILD.gn` has the exact `visibility` lists. Ask an owner before you add a new consumer.

`issues.ts` defines the public surface. Files it does not re-export are internal.

- **Key classes:**
  - `IssuesPane` (`IssuesPane.ts`): the `UI.Widget.VBox` presenter. It listens to
    `IssueAggregator` events and owns the toolbar settings.
  - `IssueView` (`IssueView.ts`): one `UI.TreeOutline.TreeElement` per aggregated issue.
    It creates every affected-resource section in its constructor.
  - `AffectedResourcesView` (`AffectedResourcesView.ts`): abstract base for each
    section. It resolves frames and builds shared cell data.
  - `IssueKindView` and `HiddenIssuesRow`: group rows for "Group by kind" and hidden issues.
  - `IssueRevealer` (`IssueRevealer.ts`): opens `issues-pane` and calls `IssuesPane.reveal()`.

## Local Invariants & Anti-Patterns

### 1. Add affected-resource sections as `AffectedResourcesView` subclasses

The base class keeps the section label, `hidden` state and the parent's visibility in
sync through `updateAffectedResourceCount()`. Register the new section in the
`IssueView` constructor list.

```ts
// ❌ BAD: a hand-made section never updates its count or IssueView visibility.
const section = new UI.TreeOutline.TreeElement('Lazy-load images');
issueView.appendAffectedResource(section);
```

```ts
// ✅ GOOD: subclass the base, report the count, and register in IssueView.
export class AffectedLazyLoadImagesView extends AffectedResourcesView {
  protected override getResourceNameWithCount(count: number): Platform.UIString.LocalizedString {
    return i18nString(UIStrings.nElements, {n: count});
  }
  override update(): void {
    this.requestResolver.clear();
    this.#render();
  }
  #render(): void {
    let count = 0;
    for (const issue of this.issue.getLazyLoadImageIssues()) {
      count += issue.elementCount();
    }
    this.updateAffectedResourceCount(count);
    // ...then pass the rows to the injected view.
  }
}
// In the IssueView constructor, add to the #affectedResourceViews list:
//   new AffectedLazyLoadImagesView(this, this.#issue, 'lazy-load-image-details'),
```

### 2. Resolve frames with `createFrameCellData()`

Issues often arrive before their frame is reported. `createFrameCellData()` records
unresolved frame IDs and listens for `FRAME_ADDED_TO_TARGET` and `FRAME_NAVIGATED`.
When a missing frame arrives, the base class re-runs `update()`. A direct
`FrameManager.getFrame()` lookup has no listener, so the row keeps "Unknown".

```ts
// ❌ BAD: a direct lookup never re-runs update() when the frame arrives later.
const frame = SDK.FrameManager.FrameManager.instance().getFrame(details.frame.frameId);
const url = frame?.url || i18nString(UIStrings.unknown);
```

```ts
// ✅ GOOD: AffectedHeavyAdView builds frame cells with createFrameCellData().
#appendAffectedHeavyAds(heavyAds: Iterable<IssuesManager.HeavyAdIssue.HeavyAdIssue>): void {
  const rows: HeavyAdRow[] = [];
  const issueCategory = this.issue.getCategory();
  for (const heavyAd of heavyAds) {
    const details = heavyAd.details();
    rows.push({
      reason: this.#limitToString(details.reason),
      status: this.#statusToString(details.resolution),
      frame: this.createFrameCellData(details.frame.frameId, issueCategory),
    });
  }
  this.#view({rows}, undefined, this.affectedResources);
  this.updateAffectedResourceCount(rows.length);
}
```

### 3. Top-level rows come from `#buildTreeData()`, and `HiddenIssuesRow` stays last

`DEFAULT_VIEW` attaches and detaches the top-level `IssueView` and `IssueKindView` rows
through `syncRootTreeElements()`. `IssuesPane` only lists them in `#buildTreeData()` and
always ends the list with `#hiddenIssuesRow`. Move rows by hand only when they sit under
an `IssueKindView` or `HiddenIssuesRow` parent. An early detach can empty the tree while
`performUpdate()` waits for markdown. Pulling `HiddenIssuesRow` out to reorder moves the
selection.

```ts
// ❌ BAD: #clearViews() also detaches top-level rows that the view owns.
view.parent?.removeChild(view);
```

```ts
// ✅ GOOD: only nested rows are detached here. The view drops stale top-level rows.
#clearViews<T>(views: Map<T, UI.TreeOutline.TreeElement>, preservedSet?: Set<T>): void {
  for (const [key, view] of Array.from(views.entries())) {
    if (preservedSet?.has(key)) {
      continue;
    }
    if (view.parent instanceof IssueKindView || view.parent instanceof HiddenIssuesRow) {
      view.parent.removeChild(view);
    }
    if (view instanceof IssueView) {
      this.#issueCategories.delete(view);
    }
    views.delete(key);
  }
}
// In #buildTreeData(): treeElements.push(this.#hiddenIssuesRow);
```

### 4. Fix the default selection in `performUpdate()` after the tree settles

`<devtools-tree>` attaches new rows in a `MutationObserver` callback. When a selected row
is removed, the selection falls to its neighbor, which is often `HiddenIssuesRow`. So
`IssuesPane.performUpdate()` repairs the selection after `await Promise.resolve()`, not
inside `applyRootTreeElements()`. Code that needs the rows, like `IssuesPane.reveal()`,
must `await this.updateComplete` first.

```ts
// ❌ BAD: applyRootTreeElements() picks a row before category rows are attached.
const treeOutline = root.treeOutline;
if (treeOutline && !treeOutline.selectedTreeElement) {
  treeOutline.firstChild()?.select(/* omitFocus= */ true);
}
```

```ts
// ✅ GOOD: IssuesPane.performUpdate() waits for the tree, then fixes the selection.
this.#view(input, undefined, this.contentElement);
if (this.#showTree) {
  await Promise.resolve();
  const treeOutline = this.#hiddenIssuesRow.treeOutline;
  const selected = treeOutline?.selectedTreeElement;
  if (treeOutline &&
      (!selected || selected.hidden || (selected === this.#hiddenIssuesRow && !wasHiddenRowSelected))) {
    const firstChild = treeOutline.firstChild();
    if (firstChild && !firstChild.hidden && firstChild !== selected) {
      firstChild.select(/* omitFocus= */ !hadFocus);
    }
  }
}
```

## Verification

```bash
./dt test front_end/panels/issues
autoninja -C out/Default front_end/panels/issues:unittests
./dt lint front_end/panels/issues
./dt test test/e2e/issues
```
