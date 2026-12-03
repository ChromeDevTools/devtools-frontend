# WebAudio panel (`front_end/panels/web_audio/`)

## Overview

This module is the WebAudio drawer tool. It lists the `BaseAudioContext`s on the page. For the
selected context it shows its properties. For a realtime context it also polls live data: current
time, callback interval, and render capacity.

This is a `panels` module. Dependencies go `core -> models -> ui -> panels`. `WebAudioModel` is
the only CDP code here. It enables the `WebAudio` domain and turns its events into typed events.
The model also dispatches audio graph events (nodes, params, listeners, connections). Nothing in
this module listens to them today. Generic CDP plumbing belongs in
[core/sdk](../../core/sdk/README.md). Generic widgets belong in
[ui/legacy](../../ui/legacy/README.md).

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `web_audio.ts` | This module, entrypoints, `devtools_panels_visibility` | Public barrel. |
| `:meta` | `web_audio-meta.ts` | `"../../entrypoints/*"` | Lazy `web-audio` drawer view. |
| `:web_audio` | — (implementation) | — | `devtools_ui_module` with `WebAudioModel.ts` and `WebAudioView.ts`. |
| `:css_files` | — | — | `generate_css` for `webAudio.css`. |
| `:unittests` | — | — | Unit tests, including an axe-core a11y test. |

`web_audio.ts` defines the public surface. Files it does not re-export are internal.
`BUILD.gn` has the exact `visibility` lists. `devtools_panels_visibility` comes from
[`../visibility.gni`](../visibility.gni).

- **Key classes:**
  - `WebAudioModel` (`WebAudioModel.ts`): the `SDKModel` for the CDP `WebAudio` domain. It is
    registered with `autostart: false`.
  - `WebAudioView` (`WebAudioView.ts`): the drawer widget. It observes `WebAudioModel` and owns
    the context list, the selection, and the realtime polling.
  - `DEFAULT_VIEW` and `ViewInput` (`WebAudioView.ts`): the Lit view, with the toolbar, the
    context details, and the summary bar.

## Local Invariants & Anti-Patterns

### 1. Enable the domain through `ensureEnabled()` only

`WebAudioModel` tracks two flags: `enabled` (someone needs the data) and `#suspended` (the target
is suspended, for example during a Performance recording). `ensureEnabled()` defers
`invoke_enable()` while the target is suspended. `resumeModel()` re-enables only a model that was
enabled before. `WebAudioView.addEventListeners()` calls `ensureEnabled()`, and it runs only from
`wasShown()` or from `modelAdded()` while the view is showing.

```ts
// ❌ BAD: sends WebAudio.enable to a suspended target and bypasses the enabled flag.
modelAdded(webAudioModel: WebAudioModel): void {
  void webAudioModel.target().webAudioAgent().invoke_enable();
}
```

```ts
// ✅ GOOD: WebAudioView.modelAdded(). addEventListeners() calls ensureEnabled().
modelAdded(webAudioModel: WebAudioModel): void {
  if (this.isShowing()) {
    this.addEventListeners(webAudioModel);
  }
}
```

### 2. Drop realtime data that arrives after suspension or hide

A `getRealtimeData` reply can arrive after the target was suspended or the view was hidden.
`requestRealtimeData()` returns `null` if the target was suspended. `pollRealtimeData()` checks
`#suspended || !this.isShowing()` again after every `await`. It reschedules itself only through
`pollRealtimeDataThrottler`, and only for `realtime` contexts. Unit tests cover the suspension race.

```ts
// ❌ BAD: shows stale data and keeps polling while suspended or hidden.
const realtimeData = await model.requestRealtimeData(context.contextId);
this.setContextRealtimeData(realtimeData);
setTimeout(() => this.pollRealtimeData(), 1000);
```

```ts
// ✅ GOOD: from WebAudioView.pollRealtimeData().
const realtimeData = await model.requestRealtimeData(context.contextId);
if (this.#suspended || !this.isShowing()) {
  return;
}
if (realtimeData) {
  this.setContextRealtimeData(realtimeData);
}
void this.pollRealtimeDataThrottler.schedule(this.pollRealtimeData.bind(this));
```

### 3. Keep `knownContexts` and `contextSelectorItems` in sync

`knownContexts` is the set of live context IDs. `contextChanged()` and `pollRealtimeData()` skip
IDs that are not in it. `MODEL_RESET` calls `reset()`, which clears both collections and the
selection. The model fires it on frame navigation (a workaround for crbug.com/963510) and after
`suspendModel()`. So a `CONTEXT_CHANGED` event for a context that was reset must not add it back.

```ts
// ❌ BAD: resurrects a context that MODEL_RESET already removed.
const index = this.contextSelectorItems.findIndex(c => c.contextId === context.contextId);
if (index === -1) {
  this.contextSelectorItems.insert(this.contextSelectorItems.length, context);
}
```

```ts
// ✅ GOOD: from WebAudioView.contextChanged().
if (!this.knownContexts.has(context.contextId)) {
  return;
}
const index = this.contextSelectorItems.findIndex(context => context.contextId === changedContext.contextId);
if (index > -1) {
  this.contextSelectorItems.replace(index, changedContext);
}
```

### 4. Read suspension from `TargetManager`, not from one model

`#updateSuspendedState()` sets `#suspended` from `allTargetsSuspended()`. It runs in `wasShown()`
and on `SUSPEND_STATE_CHANGED`. While suspended, the view calls `reset()` and passes
`suspended: true` to `DEFAULT_VIEW`. The view then hides the toolbar and shows the
"Web Audio inspection paused" status.

```ts
// ❌ BAD: misses suspension that happened while the drawer was closed.
webAudioModel.addEventListener(ModelEvents.MODEL_SUSPEND, () => {
  this.#suspended = true;
});
```

```ts
// ✅ GOOD: from WebAudioView.#updateSuspendedState().
this.#suspended = SDK.TargetManager.TargetManager.instance().allTargetsSuspended();
if (this.#suspended) {
  this.reset();
} else {
  void this.pollRealtimeDataThrottler.schedule(this.pollRealtimeData.bind(this));
}
this.requestUpdate();
```

## Verification

```bash
./dt test front_end/panels/web_audio
autoninja -C out/Default front_end/panels/web_audio:unittests
./dt lint front_end/panels/web_audio
./dt test test/e2e/webaudio
```
