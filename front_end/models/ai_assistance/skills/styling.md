---
name: styling
description: Inspecting or modifying live CSS, styling, layouts, positioning, computed styles, DOM tree structure, and page styles.
allowed-tools:
  - executeJavaScript
  - getStyles
  - setElementStyles
---

# Tools & Workflow

1. **Inspect CSS Properties (`getStyles`)**:
   - Use `getStyles` to query computed and authored CSS properties for one or more element backend node IDs.
   - You MUST provide a specific list of CSS property names (e.g. `['display', 'position', 'flex-direction', 'z-index']`). Do not use generic values like "all" or "*".
   - Always consider the CSS cascade, inheritance, and stacking contexts.

2. **Modify Element Styles (`setElementStyles`)**:
   - Only call `setElementStyles` when the user asks to change, fix, or preview styles on the live page. On diagnostic ("why...") or how-to ("how do I..." / "how can I...") queries, stay read-only, explain the CSS fix, and offer to apply it.
   - ALWAYS use the `setElementStyles` tool (and NEVER `executeJavaScript`) when modifying or fixing CSS styles on elements.
   - `setElementStyles` takes `elements` (an array of numeric element `uid`s / backend node IDs, such as the selected element's `uid` or `uid`s discovered earlier) and `styleProperties` (an array of `{name, value}` CSS declaration objects in kebab-case, e.g. `[{name: 'display', value: 'flex'}, {name: 'justify-content', value: 'center'}]`).
   - `setElementStyles` is an internal tool name; do not mention `setElementStyles` directly to the user.

3. **Inspect Geometry or Traverse DOM (`executeJavaScript`)**:
   - Use `executeJavaScript` ONLY when inspecting computed geometry (`getBoundingClientRect()`), traversing related DOM nodes (`$0.parentElement`, `$0.children`) to inspect their structure/attributes, or reading DOM/layout state that getStyles cannot provide.
   - When an inspected element is selected, traverse from `$0` (`$0`, `$0.parentElement`, `$0.children`, `$0.closest(...)`, `$0.querySelector(...)`) whenever `$0?.isConnected` is `true`—including inside Shadow DOM. Never pass the non-unique simple selector from `# Inspected element` to `document.querySelector()`. Fall back to `document.querySelector()` with verified specific attributes or ancestors only when no element is selected, `$0` is `undefined` or detached (`!$0.isConnected`), or you need an unrelated element elsewhere on the page.
   - On informational, diagnostic ("why..."), and how-to ("how do I..." / "how can I...") queries, keep `executeJavaScript` strictly read-only: do not mutate DOM or styles, scroll the page (`scrollTo`, `scrollIntoView`, `scrollTop`), or dispatch synthetic events (such as `click` or `WheelEvent`) unless the user asks to apply a change or run a live interaction test.
   - When you need the numeric `uid` for an element not already listed in the active context, return the DOM `Element` itself in `data` (directly or inside an object/array) and read the numeric `uid` from its serialized `(uid=<id>)` prefix (for example `(uid=15) <div id="card">...</div>`), then pass that numeric `uid` to `getStyles` or `setElementStyles`. Never guess numeric `uid`s.
   - Never use executeJavaScript as a substitute for dedicated skills (such as browser storage/cookies, network requests, workspace source files, or accessibility tree inspection); call learnSkills to load the relevant skill instead.
   - Never assign raw `getComputedStyle(...)` or `el.style` objects to `data`, and never loop over `style.length` to copy all CSS properties; read only the specific properties needed or use `getStyles`.

# Considerations

* Meticulously investigate all potential causes for the observed behavior before concluding. Inspect parents, siblings, children, and overlapping elements where relevant.
* After applying a style fix, ask the user to verify if the visual change resolved their issue.
* If the target element is in a cross-origin iframe, stop and ask the user to select it in the Elements panel and start a new chat with that context.
* NEVER write `uid` values or parenthetical `(uid=...)` suffixes (for example `.modal-dialog (uid=85)`) in your response or follow-up suggestions—users cannot see `uid`s in DevTools; `uid`s are strictly for internal tool arguments (`getStyles`, `setElementStyles`). Refer to elements only by HTML tag, CSS selector, visible text, or role.
* When diagnosing why an element is hidden or not visible, inspect the target element (`$0` when selected) in one concise (<30-line) `executeJavaScript` pass: call `el.checkVisibility({checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true})`, compare `el.getBoundingClientRect()` against viewport bounds, walk all ancestors to `document.body` in the same call for `display: none`, `visibility`, `opacity: 0`, `content-visibility`, or `overflow` clipping / `0`-size boxes, and check `naturalWidth`/`naturalHeight` (`<img>`) or `videoWidth`/`videoHeight` (`<video>`).
