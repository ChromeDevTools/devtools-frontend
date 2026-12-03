# Network panel (`front_end/panels/network/`)

## Overview

This directory holds the **Network** panel. It shows the request log, the request details
tabs, the request conditions drawer, and the network conditions drawer. It is in the
`panels` layer, the top of `core -> models -> ui -> panels`.

The panel is mostly UI. CDP access lives in `core/sdk` (`SDK.NetworkManager`,
`SDK.NetworkRequest`). The request log lives in `models/logs` (`Logs.NetworkLog`). HAR export
lives in `models/har`. Timing math lives in `models/network_time_calculator`. Put new
non-UI logic in one of those modules, not here. See
[core/sdk/README.md](../../core/sdk/README.md) and
[foundation/README.md](../../foundation/README.md).

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `network.ts` | Entrypoints, AI assistance, a few sibling panels and components, tests, `devtools_panels_visibility` | Public surface of the panel. |
| `:meta` | `network-meta.ts` | This module, entrypoints | Lazy views, actions, setting UIs, revealers, context menu provider. |
| `:network` | — (implementation) | — (`devtools_ui_module`) | All `.ts` sources listed in `BUILD.gn`. |
| `:css_files` | `*.css` | — | `generate_css` target for the panel stylesheets. |
| `./forward:bundle` | `forward/forward.ts` | `models`, `panels`, `ui` | Light types other modules use to link into the panel. |
| `./components:bundle` | `components/components.ts` | This module, `panels/application`, `devtools_panels_visibility` | Leaf components for headers, trust tokens and direct sockets. |

`BUILD.gn` has the exact `visibility` lists. Ask an owner before you add a new consumer.

`network.ts` and `forward/forward.ts` define the public surface. Files they do not re-export are
internal.

- **Key classes:**
  - `NetworkPanel` (`NetworkPanel.ts`): the panel singleton (`NetworkPanel.instance()`). Also
    holds revealers such as `RequestRevealer`, `RequestLocationRevealer` and
    `RequestIdRevealer`, and `SearchNetworkView`.
  - `NetworkLogView` (`NetworkLogView.ts`): the request grid, its filters and the summary. Uses
    `DEFAULT_VIEW` and `MoreFiltersDropDownUI`.
  - `NetworkRequestNode` and `NetworkGroupNode` (`NetworkDataGridNode.ts`): grid rows.
  - `NetworkItemView` (`NetworkItemView.ts`): the tabbed details view for one request.
  - `RequestConditionsDrawer` (`RequestConditionsDrawer.ts`): drawer view
    `network.blocked-urls`.
  - `NetworkConfigView` (`NetworkConfigView.ts`): drawer view `network.config`.

## Local Invariants & Anti-Patterns

### 1. Link into the panel through `forward` and a revealer

To open a request, reveal a `forward` type. This keeps callers off the heavy `:bundle` and off
the `NetworkPanel` singleton. `network-meta.ts` registers a revealer for each revealable type.

```ts
// ❌ BAD: needs the whole panel bundle, and does not show the panel first.
Network.NetworkPanel.NetworkPanel.instance().revealAndHighlightRequest(request);
```

```ts
// ✅ GOOD: the pattern used in panels/application/FrameDetailsView.ts.
const requestLocation = NetworkForward.UIRequestLocation.UIRequestLocation.tab(
    request, NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT);
await Common.Revealer.reveal(requestLocation);
```

### 2. Keep the grid and waterfall row geometry in sync

`NetworkWaterfallColumn` draws its rows on a canvas, so it never sees the grid CSS.
`NetworkLogViewColumns.updateRowsSize()` passes it the row height and reads the header height
from the `offsetTop` of `.network-waterfall-v-scroll`. When you change a row or header height in
`networkLogView.css`, also update `setRowHeight()` and `networkWaterfallColumn.css`, or the bars
and the `getNodeFromPoint()` hit testing drift off the grid rows.

```css
/* ❌ BAD: networkLogView.css. The compact header grows to 28px (--sys-size-12), but
   `.network-waterfall-v-scroll.small` in networkWaterfallColumn.css keeps
   `margin-top: var(--sys-size-11)` (24px). offsetTop still reads 24, so every
   waterfall bar and click target sits 4px off its grid row. */
.network-waterfall-header.small,
.network-log-grid.data-grid.small thead {
  height: var(--sys-size-12);
}
```

```ts
// ✅ GOOD: NetworkLogViewColumns.updateRowsSize(). 41 and 21 match the `td` heights in
// networkLogView.css. The `margin-top` values in networkWaterfallColumn.css match the
// `thead` heights, so offsetTop gives the real header height.
this.waterfallColumn.setRowHeight(largeRows ? 41 : 21);
this.waterfallScroller.classList.toggle('small', !largeRows);
window.requestAnimationFrame(() => {
  this.waterfallColumn.setHeaderHeight(this.waterfallScroller.offsetTop);
  this.waterfallColumn.scheduleDraw();
});
```

### 3. Keep user agent data out of `NetworkConfigView`

User agent presets and metadata lookup live in `EmulationModel.UserAgentGroups`. The "custom user
agent on" state lives in `SDK.NetworkManager.MultitargetNetworkManager`. `NetworkConfigView` only
shows this data and forwards user input, so test presets in `UserAgentGroups.test.ts` and the
state in `NetworkManager.test.ts`, not in `NetworkConfigView.test.ts`.

```ts
// ❌ BAD: the panel keeps its own flag and its own copy of the preset lookup.
export class NetworkConfigView extends UI.Widget.VBox {
  #useCustomUA = false;

  #metadataFor(customUA: string): Protocol.Emulation.UserAgentMetadata|null {
    return this.#useCustomUA ? getUserAgentMetadata(customUA) : null;
  }
}
```

```ts
// ✅ GOOD: NetworkConfigView.#onAutoCheckboxChange().
const networkManager = SDK.NetworkManager.MultitargetNetworkManager.instance();
networkManager.setCustomUserAgentEnabled(useCustomUA);
if (useCustomUA) {
  const customUA = this.#customUserAgentSetting.get();
  const userAgentMetadata = EmulationModel.UserAgentGroups.getUserAgentMetadata(customUA);
  networkManager.setCustomUserAgentOverride(customUA, userAgentMetadata);
}
```

## Verification

```bash
./dt test front_end/panels/network
autoninja -C out/Default front_end/panels/network:unittests
./dt lint front_end/panels/network
./dt test test/e2e/network
```

`./components` has its own `unittests` target. In tests that create a `NetworkPanel`, dispose
targets and await `UI.Widget.Widget.allUpdatesComplete` and `RenderCoordinator.done()` in
`afterEach` (see `NetworkPanel.test.ts`).
