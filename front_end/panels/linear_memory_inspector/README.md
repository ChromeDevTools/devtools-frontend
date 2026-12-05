# Memory inspector (`front_end/panels/linear_memory_inspector/`)

## Overview

This module owns the Memory inspector drawer view, showing bytes of an
`ArrayBuffer`, a typed array, or a WebAssembly memory as a hex grid. It
interprets selected bytes as numbers and pointers, and highlights the bytes of
an inspected C/C++ variable from a DWARF language plugin. Generic CDP code
belongs in [core/sdk](../../core/sdk/README.md), and generic widgets belong in
[ui/legacy](../../ui/legacy/README.md).

## Public Interface & Entrypoints

The public barrel is `linear_memory_inspector.ts`, while
`components/components.ts` is a separate bundle of SDK-free widgets reused by
the Network panel and component docs. `linear_memory_inspector-meta.ts`
registers the `'linear-memory-inspector'` drawer view, context menu provider,
and revealer. Other code opens the inspector by passing
`SDK.RemoteObject.LinearMemoryInspectable` to `Common.Revealer.reveal()`, which
shows that registered view ID.

## Local Invariants & Anti-Patterns

### 1. Keep `components/` free of the SDK and the controller

`components/BUILD.gn` does not depend on `core/sdk` or on the parent module.
The Network panel's `BinaryResourceView` renders `LinearMemoryInspector` with a
plain `Uint8Array` and `hideValueInspector: true`. Components report changes
through callbacks such as `onSettingsChanged` and `onMemoryRequest`.
`LinearMemoryInspectorView` turns them into controller calls.

```ts
// ❌ BAD: in components/LinearMemoryInspector.ts. Couples the widget to one setting.
Common.Settings.Settings.instance()
    .createSetting('lmi-interpreter-settings', defaultSettings)
    .set(this.#createSettings());
```

```ts
// ✅ GOOD: the component calls back. LinearMemoryInspectorView saves the settings.
this.#onSettingsChanged?.(this.#createSettings());
```

### 2. One tab per backing store, owned by the controller

The tab ID is the `[[ArrayBufferData]]` ID of the buffer, so two typed arrays
on the same buffer share a tab. The controller fetches the buffer in the
`LINEAR_MEMORY_INSPECTOR_OBJECT_GROUP` object group. It releases the remote
object when the pane fires `Events.VIEW_CLOSED`. It closes tabs in
`modelRemoved()` and when the global object is cleared. Close tabs with
`close()`, so that `VIEW_CLOSED` fires.

```ts
// ❌ BAD: re-creates the open tab and resets its state instead of revealing it.
this.#paneInstance.create(id, title, new RemoteArrayBufferWrapper(buffer), memoryAddress);
```

```ts
// ✅ GOOD: from reveal(). Reuse the open tab.
if (this.#bufferIdToRemoteObject.has(id)) {
  this.#paneInstance.reveal(id, memoryAddress);
  void UI.ViewManager.ViewManager.instance().showView('linear-memory-inspector', omitFocus);
  return;
}
```

### 3. Replace `TabData`, and refresh with `refreshView()`

The pane renders tabs with `repeat()` and passes `TabData` to each view. Store a
new object and call `requestUpdate()`. To re-read memory, for example after a
debugger pause, call `refreshView()`. It bumps `refreshSequence`, and the view
re-fetches only when that value changes and the tab is showing.

```ts
// ❌ BAD: mutates the stored object and never calls requestUpdate(). The view keeps the old address.
this.#tabs.get(tabId)!.address = address;
```

```ts
// ✅ GOOD
this.#tabs.set(tabId, {...tab, address});
this.requestUpdate();
```

### 4. Read memory in chunks

A WebAssembly memory can be very large, and each read is a round trip to the
page. Read through `getMemoryForAddress()` and `getMemoryRange()`. They fetch
one chunk that covers the request, sized by `MEMORY_TRANSFER_MIN_CHUNK_SIZE`.
`LinearMemoryInspectorView` drops responses that are older than
`#currentRequestId`.

```ts
// ❌ BAD: copies the whole buffer from the page.
const memory = await memoryWrapper.getRange(0, memoryWrapper.length());
```

```ts
// ✅ GOOD: from LinearMemoryInspectorView.refreshData().
void LinearMemoryInspectorController.getMemoryForAddress(this.#memoryWrapper, this.#address)
    .then(({memory, offset}) => {
      if (requestId !== this.#currentRequestId) {
        return;
      }
      this.#memory = memory;
      this.#offset = offset;
      this.requestUpdate();
    });
```

## Verification

```bash
./dt test front_end/panels/linear_memory_inspector
autoninja -C out/Default front_end/panels/linear_memory_inspector:unittests
autoninja -C out/Default front_end/panels/linear_memory_inspector/components:unittests
./dt lint front_end/panels/linear_memory_inspector
```

Changes in `components/` can change the Network panel's binary hex view. Run
`./dt test front_end/panels/network` as well.
