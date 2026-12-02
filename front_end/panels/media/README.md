# Media panel (`front_end/panels/media/`)

## Overview

This module is the Media panel. It lists the media players on the page. For the selected player
it shows properties, events, messages, and a timeline. It can also save one player's data as a
JSON file.

This is a `panels` module. Dependencies go `core -> models -> ui -> panels`. `MediaModel` is the
only CDP code here. It enables the `Media` domain and turns its events into typed events.
Generic CDP plumbing belongs in [core/sdk](../../core/sdk/README.md). Generic widgets belong in
[ui/legacy](../../ui/legacy/README.md).

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `media.ts` | Entrypoints, the Elements panel, `devtools_panels_visibility` | Public barrel. |
| `:meta` | `media-meta.ts` | `"../../entrypoints/*"` | Lazy `medias` panel view. |
| `:media` | — (implementation) | — | `devtools_ui_module` with the implementation `.ts` files. |
| `:css_files` | — | — | `generate_css` for the panel's `.css` files. |
| `:unittests` | — | — | Unit tests. |

`media.ts` defines the public surface. Files it does not re-export are internal.
`BUILD.gn` has the exact `visibility` lists. `devtools_panels_visibility` comes from
[`../visibility.gni`](../visibility.gni).

The Elements panel can open a player from a DOM node. It calls `waitForInitialPlayers()` and
then `selectPlayerByDOMNodeId()` on `MainView`. Keep both methods working.

- **Key classes:**
  - `MainView` (`MainView.ts`): the panel. It owns all player data and observes `MediaModel`.
  - `MediaModel` (`MediaModel.ts`): the `SDKModel` for the CDP `Media` domain.
  - `PlayerDataDownloadManager` (`MainView.ts`): a copy of each player's data for
    "Save player info".
  - `PlayerListView` (`PlayerListView.ts`): the sidebar list of players.
  - `PlayerDetailView` (`PlayerDetailView.ts`): the tabs for one player.
  - `TickingFlameChart` (`TickingFlameChart.ts`): the base of the timeline tab
    (`PlayerEventsTimeline` in `EventTimelineView.ts`).

## Local Invariants & Anti-Patterns

### 1. Enable `MediaModel` only while the panel is shown

`MediaModel` is registered with `autostart: false`. `MainView` calls `ensureEnabled()` when it
adds its listeners in `wasShown()` or `modelAdded()`. It observes models with `{scoped: true}`.
Don't enable the domain or listen for events in a constructor.

```ts
// ❌ BAD: turns on CDP Media events for a new target even if the panel is hidden.
modelAdded(model: MediaModel): void {
  this.addEventListeners(model);
}
```

```ts
// ✅ GOOD: MainView.modelAdded(). wasShown() adds listeners for the other models.
modelAdded(model: MediaModel): void {
  if (this.isShowing()) {
    this.addEventListeners(model);  // Calls model.ensureEnabled().
  }
}
```

### 2. Route player updates through the `MainView.on*` methods

`onProperty()`, `onEvent()`, `onMessage()`, and `onError()` skip hidden players with
`shouldPropagate()`. They also feed `downloadStore`, so the saved file matches the panel.
They store a new `PlayerData` object and call `requestUpdate()`. `markPlayerForDeletion()` must
also clear the DOM node map, the download store, and the active player.

```ts
// ❌ BAD: the view does not update and the export misses it.
this.#playerData.get(playerID)?.messages.push(message);
```

```ts
// ✅ GOOD: one path for the view and for the export.
for (const message of event.data.messages) {
  this.onMessage(event.data.playerId, message);
}
```

### 3. Player data lists only grow

`PlayerDetailView` keeps counts of the events, messages, and errors it has already shown.
`PlayerListView` keeps a count of events per player. Each update only renders the items past
that count. `MainView` renders the
detail view with `repeat()` keyed by player ID, so each player gets a fresh view.

```ts
// ❌ BAD: replacing or trimming the array breaks the processed counts.
data.events = data.events.slice(-100);
```

```ts
// ✅ GOOD: append, then give the views a new outer object.
data.events.push(event);
this.#playerData.set(playerID, {...data});
this.requestUpdate();
```

### 4. Keep "Save player info" output JSON-safe

`exportPlayerData()` passes the data to `JSON.stringify`. A `Map` becomes `{}`. Convert maps
in `PlayerDataCollection.export()` and keep the `ExportedPlayerData` type in sync.

```ts
// ❌ BAD: properties is a Map, so the saved file has an empty object.
return {
  properties: this.properties,
  messages: this.messages,
  events: this.events,
  errors: this.errors,
};
```

```ts
// ✅ GOOD: plain objects only.
return {
  properties: Object.fromEntries(this.properties),
  messages: this.messages,
  events: this.events,
  errors: this.errors,
};
```

### 5. Register new player properties in `PlayerPropertiesView`

`PlayerPropertiesView.onProperty()` drops names it does not know. To show a new property, add a
`PlayerPropertyKeys` value and a matching `Property` entry in `#properties`. Then add a title in
`propertyTitle()` and a `renderProperty()` call in `DEFAULT_VIEW`. Use a `Property` subclass,
like `BitRateProperty`, when the value needs formatting.

```ts
// ❌ BAD: no key and no entry, so the value never shows.
propertyView.onProperty({name: 'kAudioEncoderName', value});
```

```ts
// ✅ GOOD: the key exists in the enum and in #properties.
[PlayerPropertyKeys.VIDEO_ENCODER_NAME]: new Property(PlayerPropertyKeys.VIDEO_ENCODER_NAME),
```

## Verification

```bash
./dt test front_end/panels/media
autoninja -C out/Default front_end/panels/media:unittests
./dt lint front_end/panels/media
./dt test test/e2e/media
```

In unit tests, pass a `PlayerDataDownloadManager` or a `createViewFunctionStub()` view to the
`MainView` constructor. Dispatch `MediaModel` events on a `createTarget()` target.
