# Animations panel (`front_end/panels/animation/`)

## Overview

This module is the Animations drawer panel for CSS animations, CSS transitions, Web Animations, and
scroll-driven animations. Users can browse captured groups in a preview strip, scrub a selected
group, change global playback speed, and drag timing handles on time-based animations. Protocol
calls, animation grouping, and page scroll bindings belong in `SDK.AnimationModel` in
[core/sdk](../../core/sdk/README.md). Shared DOM node links live in
[panels/common](../common/README.md), and bezier velocity charts live in
`ui/legacy/components/inline_editor`.

## Public Interface & Entrypoints

`animation.ts` is the public barrel, though sibling panels do not import it directly.
`animation-meta.ts` registers the drawer view under the plural ID `'animations'` and registers the
`AnimationGroup` revealer. [panels/elements](../elements/README.md) reveals a group with
`Common.Revealer.reveal()` and checks visibility using the `'animations'` view ID.

## Local Invariants & Anti-Patterns

### 1. Call `group.forget()`, not `releaseAnimations()`, when clearing previews

When a previously cleared or closed animation replays in the browser, its preview must show up
again. Closing a preview or clearing the buffer must therefore free frontend state without telling
the backend to stop tracking those animations. `releaseAnimations()` stops future backend updates,
so replaying the animation never restores its preview. Call `group.forget()` instead so
`AnimationModel` can recreate the group and emit `AnimationGroupStarted` when the animation
replays.

```ts
// ❌ BAD: backend stops sending updates, so replaying the animation stays hidden.
animationModel.releaseAnimations(group.animations().map(animation => animation.id()));
```

```ts
// ✅ GOOD: drops frontend state while letting replay updates restore the preview.
this.#previews.delete(group);
group.forget();
```

### 2. Keep scroll-driven animations off the time-based playback path

Time-based groups use milliseconds, play via `#scrubberPlayer`, seek with `group.seekTo()`, and
allow drag editing in `AnimationUI`. Scroll-driven groups use scroll pixels, disable playback
controls and drag handles, and sync with the page scroll container via `AnimationDOMNode`. Always
branch on `isScrollDriven()` (or `viewOrScrollTimeline()` in `AnimationUI`), and remove
`#scrollListenerId` in `clearTimeline()`.

```ts
// ❌ BAD: sends scroll pixels to CDP seekTo() instead of scrolling the page.
this.#selectedGroup.seekTo(seekTime);
this.togglePause(true);
this.animateTime(seekTime);
```

```ts
// ✅ GOOD: scrub scroll-driven groups through the page scroll container.
if (this.#selectedGroup.isScrollDriven()) {
  this.setTimelineScrubberPosition(seekTime);
  void this.updateScrollOffsetOnPage(seekTime);
} else {
  this.#selectedGroup.seekTo(seekTime);
  this.togglePause(true);
  this.animateTime(seekTime);
}
```

### 3. Guard async group selection and await `updateComplete` before `replay()`

`selectAnimationGroup()` resolves scroll metrics and DOM nodes asynchronously, and
`revealAnimationGroup()` can run before the first render finishes. Check
`this.#selectedGroup !== group` after each `await` so a superseded selection cannot mutate the
timeline. Await `this.updateComplete` before `this.replay()`, or `#viewOutput.animateScrubber`
stays `undefined` on first reveal.

```ts
// ❌ BAD: leaves the scrubber unanimated on first reveal and can replay a stale group.
await Promise.all(group.animations().map(anim => this.addAnimation(anim)));
this.replay();
```

```ts
// ✅ GOOD: check selection across awaits and wait for the scrubber ref to attach.
await Promise.all(group.animations().map(anim => this.addAnimation(anim)));
if (this.#selectedGroup !== group) {
  return;
}
await this.updateComplete;
if (this.#selectedGroup !== group) {
  return;
}
this.replay();
```

### 4. Keep `NodeUI`'s displayed node separate from its active node

`NodeUI` tracks two node fields. `#resolvedNode` stays set after detachment so the row keeps its
greyed-out link, and `nodeResolved(null)` must not erase a node resolved by another animation in the
same row. `#node` tracks live attachment for `hasActiveNode()`. `markNodeAsRemoved()` walks
pseudo-elements and descendants, clears `#node`, and disables the scrubber when no active nodes
remain.

```ts
// ❌ BAD: drops the row's DOM link when the animated element is removed.
nodeRemoved(): void {
  this.#removed = true;
  this.#resolvedNode = null;
  this.#node = null;
}
```

```ts
// ✅ GOOD: keeps #resolvedNode for display and clears only #node for liveness.
nodeRemoved(): void {
  this.#removed = true;
  this.#node = null;
}
```

## Verification

```bash
./dt test front_end/panels/animation
autoninja -C out/Default front_end/panels/animation:unittests
./dt lint front_end/panels/animation
./dt test test/e2e/animations
```

Unit tests stub `runtimeAgent.invoke_evaluate` for `window.devicePixelRatio`, plus
`AnimationGroup.prototype.scrollNode` and `AnimationDOMNode` methods for scroll-driven groups.
Stub and await calls to `previewsCreatedForTest` or `animationGroupSelectedForTest` (e.g. via
`expectCall(sinon.stub(view, ...))`) — and `view.updateComplete` for DOM assertions — before
asserting.
