# Security panel (`front_end/panels/security/`)

## Overview

This module owns the Security panel, including the page security overview, origin sidebar, and
per-origin TLS and certificate view. It also owns `SecurityModel` for the CDP `Security` domain.
Generic CDP plumbing belongs in [core/sdk](../../core/sdk/README.md), which also supplies
per-origin request data. Links into the Network panel go through `panels/network/forward`, not the
[Network panel](../network/README.md) itself.

## Public Interface & Entrypoints

The public entrypoint is `security.ts`. `SecurityModel` is registered with `autostart: false`.
Web tests use the PascalCase names of `Events.VisibleSecurityStateChanged` and `OriginGroup`
values, so do not rename them.

## Local Invariants & Anti-Patterns

### 1. Merge an origin's state with `securityStateCompare()`

An origin keeps the worst state of all its requests. `#processRequest()` first treats blockable
and optionally blockable mixed content as `Insecure`. Then it replaces the stored state only when
`securityStateCompare(newState, storedState) < 0` — i.e., `newState` ranks earlier in
`Info < InsecureBroken < Insecure < Neutral < Secure < Unknown`. Because `Unknown` ranks last, a
failed or canceled request never hides a known state.

```ts
// ❌ BAD: a later failed request turns a Secure origin into Unknown.
originState.securityState = request.securityState();
```

```ts
// ✅ GOOD: SecurityPanel.#processRequest()
if (securityStateCompare(securityState, originState.securityState) < 0) {
  originState.securityState = securityState;
  // ...
}
```

### 2. Replace the maps that you pass to child widgets

`#sidebarOrigins` and `#filterRequestCounts` are `ReadonlyMap`s. The setters on
`SecurityPanelSidebar` and `SecurityMainView` return early when they get the same object. Copy the
map, change the copy, and then call `requestUpdate()`.

```ts
// ❌ BAD: same Map object, so the sidebar's `origins` setter does nothing.
const origins = this.#sidebarOrigins as Map<Platform.DevToolsPath.UrlString, Protocol.Security.SecurityState>;
origins.set(origin, securityState);
this.requestUpdate();
```

```ts
// ✅ GOOD
const newSidebarOrigins = new Map(this.#sidebarOrigins);
newSidebarOrigins.set(origin, securityState);
this.#sidebarOrigins = newSidebarOrigins;
this.requestUpdate();
```

### 3. Count and reveal mixed content with the same filter key

`#updateFilterRequestCounts()` counts requests by `NetworkForward.UIFilter.MixedContentFilterValues`.
`SecurityMainView` reads the same keys for its "View # requests in Network panel" button. The
button reveals a Network filter with that key. If you add a mixed content case, change both places.

```ts
// ❌ BAD: opens the Network panel without the matching filter.
void UI.ViewManager.ViewManager.instance().showView('network');
```

```ts
// ✅ GOOD: SecurityMainView.#showNetworkFilter
void Common.Revealer.reveal(NetworkForward.UIFilter.UIRequestFilter.filters(
    [{filterType: NetworkForward.UIFilter.FilterType.MixedContent, filterValue: filterKey}]));
```

### 4. Give each explanation a state that `#orderExplanations()` knows

`SecurityMainView.#orderExplanations()` keeps only `Insecure`, `Neutral`, `Secure`, and `Info`
explanations, in that order. It drops any other state without a warning. `performUpdate()` puts
`Info` explanations in the extra list. Set `mixedContentType` when the explanation needs the
Network button.

```ts
// ❌ BAD: InsecureBroken is not in the order list, so this explanation never shows.
explanations.push(new SecurityStyleExplanation(
    Protocol.Security.SecurityState.InsecureBroken, title, summary, description));
```

```ts
// ✅ GOOD: from #explainContentSecurity().
explanations.push(new SecurityStyleExplanation(
    Protocol.Security.SecurityState.Insecure, title, i18nString(UIStrings.activeMixedContent),
    i18nString(UIStrings.youHaveRecentlyAllowedNonsecure), [], Protocol.Security.MixedContentType.Blockable));
```

## Verification

```bash
./dt test front_end/panels/security
autoninja -C out/Default front_end/panels/security:unittests
./dt lint front_end/panels/security
./dt test test/e2e/security
```

In unit tests, create the panel with `SecurityPanel.instance({forceNew: true})` after
`createTarget()`. Dispatch `SDK.NetworkManager.Events.RequestFinished` on the model's
`networkManager()`.
