# Network panel (`front_end/panels/network/`)

## Overview

This module owns the **Network** panel UI: the request log view, request details tabs, request
conditions drawer, and network conditions drawer. CDP access belongs in
[core/sdk](../../core/sdk/README.md), and request log storage belongs in `models/logs`. HAR
export belongs in `models/har`, and timing math belongs in `models/network_time_calculator`. Put
new non-UI logic in those [foundation](../../foundation/README.md) modules, not here.

## Public Interface & Entrypoints

`network.ts` is the public barrel, restricted to entrypoints, AI assistance, a few sibling
panels and components, tests, and `devtools_panels_visibility`; ask an owner before adding a
new consumer. Modules in `models`, `panels`, and `ui` can import light types from
`forward/forward.ts` to link into the panel. Leaf components for headers, trust tokens, and
direct sockets live in a separate `components/components.ts` bundle visible to this module,
`panels/application`, and `devtools_panels_visibility`.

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
