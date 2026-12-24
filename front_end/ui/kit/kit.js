// ../../front_end/ui/kit/cards/Card.ts
import { html, nothing, render } from "../lit/lit.js";

// gen/front_end/ui/kit/cards/card.css.js
var card_css_default = `/*
 * Copyright 2024 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  display: flex;
  max-width: var(--sys-size-35);
  width: 100%;
}

:host([hidden]) {
  display: none;
}

#card {
  break-inside: avoid;
  min-width: var(--sys-size-31);
  margin: var(--sys-size-3) var(--sys-size-6) var(--sys-size-5) var(--sys-size-5);
  flex: 1;

  #heading {
    display: flex;
    white-space: nowrap;
    margin-bottom: var(--sys-size-5);

    [role="heading"] {
      color: var(--sys-color-on-surface);
      font: var(--sys-typescale-body2-medium);
    }

    [name="heading-prefix"]::slotted(*) {
      margin-right: var(--sys-size-3);
    }

    [name="heading-suffix"]::slotted(*) {
      margin-left: auto;
    }
  }

  #content {
    border-radius: var(--sys-shape-corner-small);
    box-shadow: var(--sys-elevation-level2);
    display: flex;
    flex-direction: column;
    background: var(--app-color-card-background);

    &::slotted(*) {
      padding: var(--sys-size-4) var(--sys-size-6);
    }

    &::slotted(*:not(:first-child)) {
      border-top: var(--sys-size-1) solid var(--app-color-card-divider);
    }
  }
}

/*# sourceURL=${import.meta.resolve("./cards/card.css")} */`;

// ../../front_end/ui/kit/cards/Card.ts
var Card = class extends HTMLElement {
  static observedAttributes = ["heading"];
  #shadow = this.attachShadow({ mode: "open" });
  constructor() {
    super();
    this.#render();
  }
  /**
   * Yields the value of the `"heading"` attribute of this `Card`.
   *
   * @returns the value of the `"heading"` attribute or `null` if the attribute
   *          is absent.
   */
  get heading() {
    return this.getAttribute("heading");
  }
  /**
   * Changes the value of the `"heading"` attribute of this `Card`. If you pass
   * `null`, the `"heading"` attribute will be removed from this element.
   *
   * @param heading the new heading of `null` to unset.
   */
  set heading(heading) {
    if (heading) {
      this.setAttribute("heading", heading);
    } else {
      this.removeAttribute("heading");
    }
  }
  attributeChangedCallback(_name, oldValue, newValue) {
    if (oldValue !== newValue) {
      this.#render();
    }
  }
  #render() {
    render(
      html`
        <style>${card_css_default}</style>
        <div id="card">
          <div id="heading">
            <slot name="heading-prefix"></slot>
            <div role="heading" aria-level="2">${this.heading ?? nothing}</div>
            <slot name="heading-suffix"></slot>
          </div>
          <slot id="content"></slot>
        </div>`,
      this.#shadow,
      { host: this }
    );
  }
};
customElements.define("devtools-card", Card);

// ../../front_end/ui/kit/icons/Icon.ts
import "../../Images/Images.js";

// gen/front_end/ui/kit/icons/icon.css.js
var icon_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  flex-grow: 0;
  flex-shrink: 0;
  display: inline-block;
  width: var(--sys-size-9);
  height: var(--sys-size-9);
  color: var(--icon-default);
  vertical-align: sub;
  position: relative;
}

:host(.extra-small) {
  height: var(--sys-size-6);
  width: var(--sys-size-6);
}

:host(.small) {
  height: var(--sys-size-7);
  width: var(--sys-size-7);
}

:host(.medium) {
  height: var(--sys-size-8);
  width: var(--sys-size-8);
}

:host(.large) {
  height: var(--sys-size-9);
  width: var(--sys-size-9);
}

:host(.extra-large) {
  height: var(--sys-size-9);
  width: var(--sys-size-9);
}

:host(.toggled) {
  color: var(--icon-toggled);
}

:host([hidden]) {
  display: none;
}

:host([name="warning-filled"]),
:host([name="issue-exclamation-filled"]) {
  color: var(--icon-warning);
}

:host([name="cross-circle"]),
:host([name="cross-circle-filled"]),
:host([name="issue-cross-filled"]),
:host([name="small-status-dot"]) {
  color: var(--icon-error);
}

:host([name="issue-text-filled"]) {
  color: var(--icon-info);
}

:host([name="large-arrow-right-filled"]) {
  color: var(--icon-arrow-main-thread);
}

:host([name="code-circle"]) {
  color: var(--icon-link);
}

:host([name="file-document"]) {
  color: var(--icon-file-document);
}

:host([name="file-font"]) {
  color: var(--icon-file-font);
}

:host([name="file-script"]) {
  color: var(--icon-file-script);
}

:host([name="file-stylesheet"]) {
  color: var(--icon-file-styles);
}

:host([name="file-media"]) {
  color: var(--icon-file-media);
}

:host([name="triangle-up"]),
:host([name="triangle-down"]),
:host([name="triangle-left"]),
:host([name="triangle-right"]) {
  width: var(--sys-size-7);
  height: var(--sys-size-7);
  vertical-align: baseline;
}

span {
  display: block;
  width: 100%;
  height: 100%;
  background-color: currentcolor;
  /* Default to a (scaled) 1x1 filled mask image, so that the \\'Icon\\' renders as transparent until a "name" is set */
  mask: var(--icon-url, url("data:image/svg+xml,%3Csvg width='1' height='1' fill='%23000' xmlns='http://www.w3.org/2000/svg'%3E%3C/svg%3E ")) center / contain no-repeat;
}

@media (forced-colors: active) {
  span {
    forced-color-adjust: none;
  }
}

/*# sourceURL=${import.meta.resolve("./icons/icon.css")} */`;

// ../../front_end/ui/kit/icons/Icon.ts
var Icon = class extends HTMLElement {
  static observedAttributes = ["name"];
  #shadowRoot;
  #icon;
  constructor() {
    super();
    if (!this.role) {
      this.role = "presentation";
    }
    const style = document.createElement("style");
    style.textContent = icon_css_default;
    this.#icon = document.createElement("span");
    this.#shadowRoot = this.attachShadow({ mode: "open" });
    this.#shadowRoot.append(style, this.#icon);
  }
  /**
   * @deprecated use `name` and CSS instead.
   */
  get data() {
    return {
      color: this.style.color,
      width: this.style.width,
      height: this.style.height,
      iconName: this.name ?? ""
    };
  }
  /**
   * @deprecated use `name` and CSS instead.
   */
  set data(data) {
    const { color, width, height } = data;
    if (color) {
      this.style.color = color;
    }
    if (width) {
      this.style.width = width;
    }
    if (height) {
      this.style.height = height;
    }
    if ("iconName" in data && data.iconName) {
      this.name = data.iconName;
    } else if ("iconPath" in data && data.iconPath) {
      this.name = data.iconPath;
    } else {
      throw new Error("Misconfigured `iconName` or `iconPath`.");
    }
  }
  /**
   * Yields the value of the `"name"` attribute of this `Icon` (`null` in case
   * there's no `"name"` on this element).
   */
  get name() {
    return this.getAttribute("name");
  }
  /**
   * Changes the value of the `"name"` attribute of this `Icon`. If you pass
   * `null` the `"name"` attribute will be removed from this element.
   *
   * @param name the new icon name or `null` to unset.
   */
  set name(name) {
    if (name === null) {
      this.removeAttribute("name");
    } else {
      this.setAttribute("name", name);
    }
  }
  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) {
      return;
    }
    switch (name) {
      case "name": {
        if (newValue === null) {
          this.#icon.style.removeProperty("--icon-url");
        } else {
          const url = URL.canParse(newValue) ? `url(${newValue})` : `var(--image-file-${newValue})`;
          this.#icon.style.setProperty("--icon-url", url);
        }
        break;
      }
    }
  }
};
var createIcon = (name, className) => {
  const icon = new Icon();
  icon.name = name;
  if (className !== void 0) {
    icon.className = className;
  }
  return icon;
};
customElements.define("devtools-icon", Icon);

// ../../front_end/ui/kit/expandable_section/ExpandableSection.ts
import { Directives, html as html2, render as render2 } from "../lit/lit.js";
import * as VisualLogging from "../visual_logging/visual_logging.js";

// gen/front_end/ui/kit/expandable_section/expandableSection.css.js
var expandableSection_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

* {
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
}

:host {
  display: flex;
  flex-direction: column;
  flex: none;
  position: relative;
}

#container {
  position: relative;
  flex: auto;
  contain: style;
}

.expandable-view-title {
  display: flex;
  align-items: center;
  background-color: var(--sys-color-surface2);
  height: var(--sys-size-10);
  padding: 0 var(--sys-size-3);
  white-space: nowrap;
  overflow: hidden;
  position: relative;
  border-bottom: var(--sys-size-1) solid transparent;
}

.expandable-view-title:focus {
  outline-style: none;
}

.expandable-view-title.expanded {
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
}

slot[name="actions"]::slotted(*) {
  position: absolute;
  right: 0;
  top: 0;
}

slot[name="actions"]::slotted(devtools-toolbar) {
  /* Center the 26px (--toolbar-height) toolbar in the 22px (--sys-size-10) header: (22px - 26px) / 2 = -2px. */
  margin-top: calc(-1 * var(--sys-size-2));
}

.expandable-view-title:not(.expanded) slot[name="actions"],
:host(:not([open])) #content {
  display: none;
}

.title-expand-icon {
  margin-right: var(--sys-size-2);
  margin-bottom: calc(-1 * var(--sys-size-2));
}

.expandable-view-title:focus-visible {
  background-color: var(--override-expandable-section-focus-background-color, var(--sys-color-state-focus-highlight));
}

@media (forced-colors: active) {
  .expandable-view-title:focus-visible {
    forced-color-adjust: none;
    color: HighlightText;
    background-color: Highlight;
    box-shadow: 0 0 0 var(--sys-size-2) Highlight inset;
  }

  .expandable-view-title:focus-visible .title-expand-icon {
    color: HighlightText;
  }
}

/*# sourceURL=${import.meta.resolve("./expandable_section/expandableSection.css")} */`;

// ../../front_end/ui/kit/expandable_section/ExpandableSection.ts
var { classMap } = Directives;
var ExpandableSection = class extends HTMLElement {
  static observedAttributes = ["heading", "open", "jslogcontext"];
  #shadow = this.attachShadow({ mode: "open" });
  connectedCallback() {
    this.#render();
  }
  get heading() {
    return this.getAttribute("heading");
  }
  set heading(heading) {
    if (heading) {
      this.setAttribute("heading", heading);
    } else {
      this.removeAttribute("heading");
    }
  }
  get open() {
    return this.hasAttribute("open");
  }
  set open(open) {
    this.toggleAttribute("open", open);
  }
  get jslogContext() {
    return this.getAttribute("jslogcontext");
  }
  set jslogContext(jslogContext) {
    if (jslogContext) {
      this.setAttribute("jslogcontext", jslogContext);
    } else {
      this.removeAttribute("jslogcontext");
    }
  }
  attributeChangedCallback(_name, oldValue, newValue) {
    if (oldValue !== newValue) {
      this.#render();
    }
  }
  #setOpenByUser(open) {
    if (this.open === open) {
      return;
    }
    this.open = open;
    this.dispatchEvent(new Event("toggle"));
  }
  #onClick(event) {
    const isFromActions = event.composedPath().some((target) => target instanceof HTMLSlotElement && target.name === "actions");
    if (!isFromActions) {
      this.#setOpenByUser(!this.open);
    }
  }
  #onKeyDown(event) {
    if (event.target !== event.currentTarget || event.isComposing) {
      return;
    }
    switch (event.key) {
      case "Enter":
      case " ":
        this.#setOpenByUser(!this.open);
        break;
      case "ArrowLeft":
        this.#setOpenByUser(false);
        break;
      case "ArrowRight":
        if (this.open) {
          this.dispatchEvent(new Event("focuscontent"));
        } else {
          this.#setOpenByUser(true);
        }
        break;
      default:
        return;
    }
    event.preventDefault();
  }
  #render() {
    const open = this.open;
    const heading = this.heading ?? "";
    const jslog = VisualLogging.sectionHeader().context(this.jslogContext ?? void 0).track({
      click: true,
      keydown: "Enter|Space|ArrowLeft|ArrowRight"
    });
    render2(
      html2`
      <style>${expandableSection_css_default}</style>
      <div id="container">
        <div
            class=${classMap({ "expandable-view-title": true, expanded: open })}
            role="treeitem"
            tabindex="0"
            aria-label=${heading}
            aria-expanded=${open ? "true" : "false"}
            aria-controls="content"
            jslog=${jslog}
            @click=${this.#onClick}
            @keydown=${this.#onKeyDown}>
          <devtools-icon
              class="title-expand-icon"
              name=${open ? "triangle-down" : "triangle-right"}>
          </devtools-icon>
          ${heading}
          <slot name="actions"></slot>
        </div>
        <slot id="content"></slot>
      </div>`,
      this.#shadow,
      { host: this }
    );
  }
};
customElements.define("devtools-expandable-section", ExpandableSection);

// ../../front_end/ui/kit/link/Link.ts
import * as Platform from "../../core/platform/platform.js";
import * as UIHelpers from "../helpers/helpers.js";
import { html as html3, render as render3 } from "../lit/lit.js";
import * as VisualLogging2 from "../visual_logging/visual_logging.js";

// gen/front_end/ui/kit/link/link.css.js
var link_css_default = `/*
 * Copyright 2025 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  display: inline;
  cursor: pointer;
  text-decoration: underline;
  color: var(--text-link);
}

@media (forced-colors: active) {
  :host {
    forced-color-adjust: none;
    color: linktext;
  }
}

:host(:focus-visible) {
  outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
  outline-offset: var(--sys-size-2);
  /* stylelint-disable-next-line declaration-no-important */
  outline-style: solid !important;
  border-radius: var(--sys-shape-corner-extra-small);
}

/*# sourceURL=${import.meta.resolve("./link/link.css")} */`;

// ../../front_end/ui/kit/link/Link.ts
var Link = class _Link extends HTMLElement {
  #shadow = this.attachShadow({ mode: "open" });
  static observedAttributes = ["href", "jslogcontext"];
  connectedCallback() {
    if (!this.hasAttribute("tabindex")) {
      this.setAttribute("tabindex", "0");
    }
    this.#setDefaultTitle();
    this.#onJslogContextChange();
    this.setAttribute("role", "link");
    this.setAttribute("target", "_blank");
    this.addEventListener("click", this.#onClick);
    this.addEventListener("keydown", this.#onKeyDown);
    this.#render();
  }
  disconnectedCallback() {
    this.removeEventListener("click", this.#onClick);
    this.removeEventListener("keydown", this.#onKeyDown);
  }
  #handleOpeningLink(event) {
    const href = this.href;
    if (!href) {
      return;
    }
    UIHelpers.openInNewTab(href, this.allowPrivileged);
    event.consume();
  }
  get href() {
    return this.getAttribute("href");
  }
  set href(href) {
    this.setAttribute("href", href);
  }
  get allowPrivileged() {
    return this.hasAttribute("allow-privileged");
  }
  set allowPrivileged(allowPrivileged) {
    if (allowPrivileged) {
      this.setAttribute("allow-privileged", "");
    } else {
      this.removeAttribute("allow-privileged");
    }
  }
  get jslogContext() {
    return this.getAttribute("jslogcontext");
  }
  set jslogContext(jslogContext) {
    this.setAttribute("jslogcontext", jslogContext);
  }
  #onJslogContextChange() {
    const jslogContext = this.jslogContext ?? void 0;
    const jslog = VisualLogging2.link().track({ click: true, keydown: "Enter|Space" }).context(jslogContext);
    this.setAttribute("jslog", jslog.toString());
  }
  #setDefaultTitle() {
    if (!this.hasAttribute("title") && this.href) {
      this.setAttribute("title", this.href);
    }
  }
  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) {
      return;
    }
    if (name === "jslogcontext") {
      return this.#onJslogContextChange();
    }
    if (name === "href") {
      this.#setDefaultTitle();
    }
    this.#render();
  }
  #onClick = (event) => {
    this.#handleOpeningLink(event);
  };
  #onKeyDown = (event) => {
    if (!Platform.KeyboardUtilities.isEnterOrSpaceKey(event)) {
      return;
    }
    if (this.href) {
      this.#handleOpeningLink(event);
      return;
    }
    event.consume(true);
    this.click();
  };
  #render() {
    render3(
      html3`<style>
          ${link_css_default}
        </style><slot></slot>`,
      this.#shadow,
      { host: this }
    );
  }
  /**
   * Should be used only by old code relying on imperative API,
   * which we are activly migrating away from.
   * @deprecated
   */
  static create(url, linkText, className, jsLogContext, tabindex = 0, allowPrivileged = false) {
    const link2 = new _Link();
    link2.href = url;
    link2.allowPrivileged = allowPrivileged;
    linkText = linkText ?? url;
    link2.textContent = Platform.StringUtilities.trimMiddle(linkText, 150);
    const classes = className ? `${className} devtools-link` : "devtools-link";
    link2.setAttribute("class", classes);
    if (jsLogContext) {
      link2.setAttribute("jslogcontext", jsLogContext);
    }
    if (tabindex !== 0) {
      link2.setAttribute("tabindex", String(tabindex));
    }
    return link2;
  }
};
customElements.define("devtools-link", Link);
export {
  Card,
  ExpandableSection,
  Icon,
  Link,
  createIcon
};
//# sourceMappingURL=kit.js.map
