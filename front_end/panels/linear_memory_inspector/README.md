# Memory inspector (`front_end/panels/linear_memory_inspector/`)

## Overview

This module is the Memory inspector drawer view. It shows the bytes of an
`ArrayBuffer`, a typed array, or a WebAssembly memory as a hex grid. It also
interprets the selected bytes as numbers and pointers. For C/C++ values from a
DWARF language plugin it highlights the bytes of the inspected variable.

This is a `panels` module. Dependencies go `core -> models -> ui -> panels`.
`LinearMemoryInspectorController` is the only code here that talks to the
inspected page. It reads bytes through `SDK.RemoteObject.RemoteArrayBuffer`.
Generic CDP code belongs in [core/sdk](../../core/sdk/README.md). Generic
widgets belong in [ui/legacy](../../ui/legacy/README.md).

The `components/` subdirectory holds the hex viewer, the navigator, and the
value interpreter. The Network panel reuses them to show binary responses.

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `linear_memory_inspector.ts` | Entrypoints, the Network panel, `devtools_panels_visibility` | Public barrel. |
| `:meta` | `linear_memory_inspector-meta.ts` | `"../../entrypoints/*"` | Drawer view, context menu provider, and revealer. |
| `:linear_memory_inspector` | — (implementation) | Component docs | `devtools_ui_module` with the controller, pane, and view. |
| `components:bundle` | `components/components.ts` | This module, component docs, the Network panel, `devtools_panels_visibility` | Reusable widgets with no SDK dependency. |
| `:unittests`, `components:unittests` | — | — | Unit tests. |

`linear_memory_inspector.ts` and `components/components.ts` define the public
surface. Files they do not re-export are internal. `BUILD.gn` and
`components/BUILD.gn` have the exact `visibility` lists.

Other code opens the inspector with a revealer. For example, `getMemoryIcon()`
in `ui/legacy/components/object_ui/ObjectPropertiesSection.ts` calls
`Common.Revealer.reveal(new SDK.RemoteObject.LinearMemoryInspectable(object, expression))`.
The controller then calls `showView('linear-memory-inspector')`. That ID must
match the view ID in `linear_memory_inspector-meta.ts`.

- **Key classes:**
  - `LinearMemoryInspectorController` (`LinearMemoryInspectorController.ts`):
    the singleton revealer and context menu provider. It owns remote buffers,
    highlights, and the `lmi-interpreter-settings` setting.
  - `RemoteArrayBufferWrapper` (`LinearMemoryInspectorController.ts`): the
    `LazyUint8Array` that reads byte ranges from the page.
  - `LinearMemoryInspectorPane` (`LinearMemoryInspectorPane.ts`): the drawer
    view. It keeps one `TabData` per open buffer.
  - `LinearMemoryInspectorView` (`LinearMemoryInspectorView.ts`): one tab. It
    fetches memory chunks and passes them to the component.
  - `LinearMemoryInspector` (`components/LinearMemoryInspector.ts`): the
    reusable widget with the viewer, navigator, and value interpreter.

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
