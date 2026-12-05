# Lit (`front_end/ui/lit/`)

## Overview

This module wraps the vendored Lit library in `front_end/third_party/lit`. It
adds DevTools behaviors on top of plain Lit, including indentation stripping,
Unicode escaping, host updates, and localized templates. It is not a component
library. Widgets live in [ui/legacy](../legacy/README.md), and reusable
elements live in `ui/components` and `ui/kit`.

## Public Interface & Entrypoints

Import Lit through `lit.ts`, as `front_end/third_party/lit` is visible only to
this directory. Its `:bundle` target is restricted to panels, UI libraries, a
few entrypoints, test helpers, and `devtools_lit_visibility` from
[visibility.gni](./visibility.gni). Ask an owner before extending visibility.

## Local Invariants & Anti-Patterns

### 1. Use Lit only through `lit.ts`, and only in UI code

The `html` and `render` in this module add behavior that raw Lit does not
have. To use a new Lit feature, re-export it from `lit.ts`. Don't widen the
`third_party/lit` visibility, and don't give `core/` or `models/` access.

```ts
// ❌ BAD: no whitespace stripping and no Unicode escaping. GN also rejects it.
import * as Lit from '../../third_party/lit/lit.js';
Lit.render(Lit.html`<span>${name}</span>`, target);
```

```ts
// ✅ GOOD: the DevTools html and render.
import {html, render} from '../../ui/lit/lit.js';
render(html`<span>${name}</span>`, target);
```

### 2. Don't break text across lines in `html`

`html` removes every newline and the whitespace after it, outside of tags.
This keeps multi-line markup free of extra text nodes. It also glues together
text or values that sit on different lines. A literal `<` in text stops the
stripping until the next `>`.

```ts
// ❌ BAD: renders "4 errors2 warnings", with no space.
html`<span>
  ${errors}
  ${warnings}
</span>`;
```

```ts
// ✅ GOOD: keep the space on one line.
html`<span>
  ${errors} ${warnings}
</span>`;
```

### 3. Pass only non-localized values to `i18nTemplate` placeholders

A placeholder must not hold a localized string or another localized template.
Other languages may need a different word order. `i18nTemplate` builds its
result with `StaticHtml.html`, not with this module's `html`. So string
placeholders skip the Unicode escaping. Wrap page-controlled strings in `html`.
Callers bind `str_` once, for example in `WebauthnPane.ts`.

```ts
// ❌ BAD: a translated fragment, and a page string that is not escaped.
const i18nTemplate = Lit.i18nTemplate.bind(undefined, str_);
i18nTemplate(UIStrings.noCredentialsTryCallingSFromYour, {PH1: localizedApiName});
i18nTemplate(UIStrings.noCredentialsTryCallingSFromYour, {PH1: pageProvidedName});
```

```ts
// ✅ GOOD: one full sentence, with the value inside an html template.
const i18nTemplate = Lit.i18nTemplate.bind(undefined, str_);
i18nTemplate(UIStrings.noCredentialsTryCallingSFromYour, {
  PH1: html`<span class="code">navigator.credentials.create()</span>`,
});
```

### 4. Pass the full `container` option on every `render` call

`render` compares `container` with the options of the previous call on the
same target. It does not read the DOM. A call without `container` removes the
attributes, classes, and listeners that the last call added. Attributes and
classes that other code set are kept.

```ts
// ❌ BAD: the loading branch drops the jslog attribute and the class.
if (input.loading) {
  render(html`<devtools-spinner></devtools-spinner>`, target);
  return;
}
render(html`${content}`, target, {container: {classes: ['vbox'], attributes: {jslog}}});
```

```ts
// ✅ GOOD: every branch passes the same RenderOptions.
const options: RenderOptions = {container: {classes: ['vbox'], attributes: {jslog}}};
if (input.loading) {
  render(html`<devtools-spinner></devtools-spinner>`, target, options);
  return;
}
render(html`${content}`, target, options);
```

## Verification

```bash
./dt test front_end/ui/lit
autoninja -C out/Default front_end/ui/lit:unittests
./dt lint front_end/ui/lit
```

A change here affects every Lit view in DevTools. Also run the unit tests of a
few heavy users, such as `front_end/ui/legacy` and `front_end/panels/elements`.
