var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/panels/elements/components/AccessibilityTreeNode.ts
var AccessibilityTreeNode_exports = {};
__export(AccessibilityTreeNode_exports, {
  AccessibilityTreeNode: () => AccessibilityTreeNode,
  DEFAULT_VIEW: () => DEFAULT_VIEW
});
import * as i18n from "../../../core/i18n/i18n.js";
import * as Platform from "../../../core/platform/platform.js";
import * as SDK from "../../../core/sdk/sdk.js";
import * as UI from "../../../ui/legacy/legacy.js";
import { html, nothing, render } from "../../../ui/lit/lit.js";

// gen/front_end/panels/elements/components/accessibilityTreeNode.css.js
var accessibilityTreeNode_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .container {
    width: 100%;
    display: inline-block;
  }

  .container:hover {
    background-color: var(--sys-color-state-hover-on-subtle);
  }

  span {
    color: var(--sys-color-token-meta);
    font-family: var(--monospace-font-family);
    font-size: var(--monospace-font-size);
  }

  .role-value {
    color: var(--sys-color-token-tag);
  }

  .attribute-name {
    color: var(--sys-color-token-attribute);
  }

  .attribute-value {
    color: var(--sys-color-token-attribute-value);
  }
}

/*# sourceURL=${import.meta.resolve("./accessibilityTreeNode.css")} */`;

// ../../front_end/panels/elements/components/AccessibilityTreeNode.ts
var UIStrings = {
  /**
   * @description Ignored node element text content in the accessibility tree view of the Elements panel.
   */
  ignored: "Ignored"
};
var str_ = i18n.i18n.registerUIStrings("panels/elements/components/AccessibilityTreeNode.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
function truncateTextIfNeeded(text) {
  const maxTextContentLength = 1e4;
  if (text.length > maxTextContentLength) {
    return Platform.StringUtilities.trimMiddle(text, maxTextContentLength);
  }
  return text;
}
var DEFAULT_VIEW = (input, _output, target) => {
  const role = html`<span class='role-value'>${truncateTextIfNeeded(input.role)}</span>`;
  const name = html`"<span class='attribute-value'>${input.name}</span>"`;
  const properties = input.properties.map(
    ({ name: name2, value }) => SDK.AccessibilityModel.isPrintableType(value.type) ? html` <span class='attribute-name'>${name2}</span>:&nbsp;<span class='attribute-value'>${value.value}</span>` : nothing
  );
  const content = input.ignored ? html`<span>${i18nString(UIStrings.ignored)}</span>` : html`${role}&nbsp;${name}${properties}`;
  render(
    html`
      <style>${accessibilityTreeNode_css_default}</style>
      <div class='container'>${content}</div>
    `,
    target
  );
};
var AccessibilityTreeNode = class extends UI.Widget.Widget {
  #ignored = true;
  #name = "";
  #role = "";
  #properties = [];
  #view;
  constructor(element, view = DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }
  set ignored(ignored) {
    if (this.#ignored === ignored) {
      return;
    }
    this.#ignored = ignored;
    this.requestUpdate();
  }
  set name(name) {
    if (this.#name === name) {
      return;
    }
    this.#name = name;
    this.requestUpdate();
  }
  set role(role) {
    if (this.#role === role) {
      return;
    }
    this.#role = role;
    this.requestUpdate();
  }
  set properties(properties) {
    if (this.#properties === properties) {
      return;
    }
    this.#properties = properties;
    this.requestUpdate();
  }
  performUpdate() {
    this.#view(
      {
        ignored: this.#ignored,
        name: this.#name,
        role: this.#role,
        properties: this.#properties
      },
      void 0,
      this.contentElement
    );
  }
};

// ../../front_end/panels/elements/components/AdornerManager.ts
var AdornerManager_exports = {};
__export(AdornerManager_exports, {
  AdornerManager: () => AdornerManager,
  RegisteredAdorners: () => RegisteredAdorners
});
var RegisteredAdorners = /* @__PURE__ */ ((RegisteredAdorners2) => {
  RegisteredAdorners2["AD"] = "ad";
  RegisteredAdorners2["CONTAINER"] = "container";
  RegisteredAdorners2["CUSTOM_ELEMENT"] = "custom-element";
  RegisteredAdorners2["FLEX"] = "flex";
  RegisteredAdorners2["GRID"] = "grid";
  RegisteredAdorners2["GRID_LANES"] = "grid-lanes";
  RegisteredAdorners2["INTEREST"] = "interest";
  RegisteredAdorners2["MEDIA"] = "media";
  RegisteredAdorners2["POPOVER"] = "popover";
  RegisteredAdorners2["REVEAL"] = "reveal";
  RegisteredAdorners2["SCROLL"] = "scroll";
  RegisteredAdorners2["SCROLL_SNAP"] = "scroll-snap";
  RegisteredAdorners2["SLOT"] = "slot";
  RegisteredAdorners2["VIEW_SOURCE"] = "view-source";
  RegisteredAdorners2["STARTING_STYLE"] = "starting-style";
  RegisteredAdorners2["SUBGRID"] = "subgrid";
  RegisteredAdorners2["TOP_LAYER"] = "top-layer";
  return RegisteredAdorners2;
})(RegisteredAdorners || {});
var AdornerManager = class {
  #adornerSettings = /* @__PURE__ */ new Map();
  #settingStore;
  constructor(settingStore) {
    this.#settingStore = settingStore;
    this.#syncSettings();
  }
  updateSettings(settings) {
    this.#adornerSettings = settings;
    this.#persistCurrentSettings();
  }
  getSettings() {
    return this.#adornerSettings;
  }
  isAdornerEnabled(adornerText) {
    return this.#adornerSettings.get(adornerText) || false;
  }
  #persistCurrentSettings() {
    const settingList = [];
    for (const [adorner, isEnabled] of this.#adornerSettings) {
      settingList.push({ adorner, isEnabled });
    }
    this.#settingStore.set(settingList);
  }
  #loadSettings() {
    const settingList = this.#settingStore.get();
    for (const setting of settingList) {
      this.#adornerSettings.set(setting.adorner, setting.isEnabled);
    }
  }
  #syncSettings() {
    this.#loadSettings();
    const outdatedAdorners = new Set(this.#adornerSettings.keys());
    for (const adorner of Object.values(RegisteredAdorners)) {
      outdatedAdorners.delete(adorner);
      if (!this.#adornerSettings.has(adorner)) {
        const isEnabled = adorner !== "media" /* MEDIA */;
        this.#adornerSettings.set(adorner, isEnabled);
      }
    }
    for (const outdatedAdorner of outdatedAdorners) {
      this.#adornerSettings.delete(outdatedAdorner);
    }
    this.#persistCurrentSettings();
  }
};

// ../../front_end/panels/elements/components/ComputedStyleProperty.ts
var ComputedStyleProperty_exports = {};
__export(ComputedStyleProperty_exports, {
  ComputedStyleProperty: () => ComputedStyleProperty,
  DEFAULT_VIEW: () => DEFAULT_VIEW2
});
import * as UI2 from "../../../ui/legacy/legacy.js";
import { Directives, html as html2, nothing as nothing2, render as render2 } from "../../../ui/lit/lit.js";
import * as VisualLogging from "../../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/elements/components/computedStyleProperty.css.js
var computedStyleProperty_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  position: relative;
  overflow: hidden;
  flex: auto;
  text-overflow: ellipsis;
}

.computed-style-property {
  --goto-size: var(--sys-size-8);

  font-family: var(--monospace-font-family);
  font-size: var(--monospace-font-size);
  min-height: var(--sys-size-8);
  box-sizing: border-box;
  padding-top: var(--sys-size-2);
  white-space: var(--override-computed-style-property-white-space, nowrap);
  user-select: text;
}

.computed-style-property:hover {
  background-color: var(--sys-color-state-hover-on-subtle);
  cursor: var(--override-cursor, text);
}

.computed-style-property.inherited {
  opacity: 75%;
  font-style: italic;
}

.property-name,
.property-value {
  display: contents;
  overflow: hidden;
  text-overflow: ellipsis;
}

.property-name {
  width: 16em;
  max-width: 52%;
  margin-right: calc(var(--goto-size) / 2);
  display: inline-block;
  vertical-align: text-top;
  color: var(--webkit-css-property-color, var(--sys-color-token-property-special)); /* stylelint-disable-line plugin/use_theme_colors */ /* See: crbug.com/1152736 for color variable migration. */
}

.property-value {
  margin-left: 2em;
}

.goto {
  display: none;
  cursor: pointer;
  position: absolute;
  width: var(--goto-size);
  height: var(--goto-size);
  margin: calc(-1 * var(--sys-size-1)) 0 0 calc(-1 * var(--goto-size));
  mask: var(--image-file-goto-filled) center / contain no-repeat;
  background-color: var(--sys-color-primary-bright);
  border: none;
  padding: 0;
}

.computed-style-property:hover .goto {
  display: inline-block;
}

.hidden {
  display: none;
}
/* narrowed styles */
:host-context(.computed-narrow) .computed-style-property {
  white-space: normal;

  & .goto {
    display: none;
    margin-left: 0;
  }
}

:host-context(.computed-narrow) .property-name,
:host-context(.computed-narrow) .property-value {
  display: inline-block;
  width: 100%;
  max-width: 100%;
  margin-left: 0;
  white-space: nowrap;
}

:host-context(.computed-narrow) .computed-style-property:not(.inherited):hover {
  & .property-value {
    margin-left: var(--goto-size);
  }

  & .goto {
    display: inline-block;
  }
}
/* high-contrast styles */
@media (forced-colors: active) {
  .computed-style-property.inherited {
    opacity: 100%;
  }

  .computed-style-property:hover {
    forced-color-adjust: none;
    background-color: Highlight;
  }

  .computed-style-property:hover * {
    color: HighlightText;
  }

  .goto {
    background-color: HighlightText;
  }
}

/*# sourceURL=${import.meta.resolve("./computedStyleProperty.css")} */`;

// ../../front_end/panels/elements/components/ComputedStyleProperty.ts
var { classMap } = Directives;
var DEFAULT_VIEW2 = (input, _output, target) => {
  render2(html2`
    <style>${computedStyleProperty_css_default}</style>
    <div class=${classMap({ "computed-style-property": true, inherited: input.inherited })}>
      <div class="property-name">
        <slot name="name"></slot>
      </div>
      <span class="hidden" aria-hidden="false">: </span>
      ${input.traceable ? html2`<button class="goto" @click=${(event) => {
    event.consume(true);
    input.onNavigateToSource();
  }} jslog=${VisualLogging.action("elements.jump-to-style").track({ click: true })}></button>` : nothing2}
      <div class="property-value">
        <slot name="value"></slot>
      </div>
      <span class="hidden" aria-hidden="false">;</span>
    </div>
  `, target, { container: { classes: ["computed-style-property"] } });
};
var ComputedStyleProperty = class extends UI2.Widget.Widget {
  #inherited = false;
  #traceable = false;
  #onNavigateToSource = () => {
  };
  #view;
  constructor(element, view = DEFAULT_VIEW2) {
    super(element, { useShadowDom: "pure" });
    this.#view = view;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  set inherited(inherited) {
    if (inherited === this.#inherited) {
      return;
    }
    this.#inherited = inherited;
    this.requestUpdate();
  }
  set traceable(traceable) {
    if (traceable === this.#traceable) {
      return;
    }
    this.#traceable = traceable;
    this.requestUpdate();
  }
  set onNavigateToSource(onNavigateToSource) {
    if (onNavigateToSource === this.#onNavigateToSource) {
      return;
    }
    this.#onNavigateToSource = onNavigateToSource;
    this.requestUpdate();
  }
  performUpdate() {
    this.#view(
      {
        inherited: this.#inherited,
        traceable: this.#traceable,
        onNavigateToSource: this.#onNavigateToSource
      },
      void 0,
      this.contentElement
    );
  }
};

// ../../front_end/panels/elements/components/ComputedStyleTrace.ts
var ComputedStyleTrace_exports = {};
__export(ComputedStyleTrace_exports, {
  ComputedStyleTrace: () => ComputedStyleTrace,
  DEFAULT_VIEW: () => DEFAULT_VIEW3
});
import * as UI3 from "../../../ui/legacy/legacy.js";
import { Directives as Directives2, html as html3, render as render3 } from "../../../ui/lit/lit.js";
import * as VisualLogging2 from "../../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/elements/components/computedStyleTrace.css.js
var computedStyleTrace_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  text-overflow: ellipsis;
  overflow: hidden;
  flex-grow: 1;
}

.computed-style-trace {
  margin-left: var(--sys-size-8);
  font-family: var(--monospace-font-family);
  font-size: var(--monospace-font-size);
}

.computed-style-trace:hover {
  background-color: var(--sys-color-state-hover-on-subtle);
  cursor: var(--override-cursor, text);
}

.goto {
  /* TODO: reuse with ComputedStyleProperty */
  --size: var(--sys-size-8);

  display: none;
  cursor: pointer;
  position: absolute;
  width: var(--size);
  height: var(--size);
  margin: calc(-1 * var(--sys-size-1)) 0 0 calc(-1 * var(--size));
  mask: var(--image-file-goto-filled) center / contain no-repeat;
  background-color: var(--sys-color-primary-bright);
  border: none;
  padding: 0;
}

.computed-style-trace:hover .goto {
  display: inline-block;
}

.trace-value {
  margin-left: var(--sys-size-8);
}

.computed-style-trace.inactive slot[name="trace-value"] {
  text-decoration: line-through;
}

.trace-selector {
  --override-trace-selector-color: var(--sys-color-token-subtle);

  color: var(--override-trace-selector-color);
  padding-left: 2em;
}

.trace-link {
  --text-link: var(--sys-color-on-surface);

  user-select: none;
  float: right;
  padding-left: 1em;
  position: relative;
  z-index: 1;
}
/* high-contrast styles */
@media (forced-colors: active) {
  .computed-style-trace:hover {
    forced-color-adjust: none;
    background-color: Highlight;
  }

  .goto {
    background-color: Highlight;
  }

  .computed-style-trace:hover * {
    color: HighlightText;
  }

  .computed-style-trace:hover .trace-selector {
    --override-trace-selector-color: HighlightText;
  }

  .computed-style-trace:hover .trace-link {
    --text-link: HighlightText;
  }
}

/*# sourceURL=${import.meta.resolve("./computedStyleTrace.css")} */`;

// ../../front_end/panels/elements/components/ComputedStyleTrace.ts
var { classMap: classMap2 } = Directives2;
var DEFAULT_VIEW3 = (input, _output, target) => {
  const onNavigateToSource = (event) => {
    event.consume(true);
    input.onNavigateToSource();
  };
  render3(html3`
    <style>${computedStyleTrace_css_default}</style>
    <div class=${classMap2({ "computed-style-trace": true, active: input.active, inactive: !input.active })}>
      <button class="goto" @click=${onNavigateToSource} jslog=${VisualLogging2.action("elements.jump-to-style").track({ click: true })}></button>
      <slot name="trace-value" @click=${onNavigateToSource}></slot>
      <span class="trace-selector">${input.selector}</span>
      <span class="trace-link">${input.ruleOriginNode ?? html3`<slot name="trace-link"></slot>`}</span>
    </div>
  `, target, { container: { classes: ["computed-style-trace"] } });
};
var ComputedStyleTrace = class extends UI3.Widget.Widget {
  #selector = "";
  #active = false;
  #onNavigateToSource = () => {
  };
  #ruleOriginNode;
  #view;
  constructor(element, view = DEFAULT_VIEW3) {
    super(element, { useShadowDom: "pure" });
    this.#view = view;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  set selector(selector) {
    if (selector === this.#selector) {
      return;
    }
    this.#selector = selector;
    this.requestUpdate();
  }
  set active(active) {
    if (active === this.#active) {
      return;
    }
    this.#active = active;
    this.requestUpdate();
  }
  set onNavigateToSource(onNavigateToSource) {
    if (onNavigateToSource === this.#onNavigateToSource) {
      return;
    }
    this.#onNavigateToSource = onNavigateToSource;
    this.requestUpdate();
  }
  set ruleOriginNode(ruleOriginNode) {
    if (ruleOriginNode === this.#ruleOriginNode) {
      return;
    }
    this.#ruleOriginNode = ruleOriginNode;
    this.requestUpdate();
  }
  performUpdate() {
    this.#view(
      {
        selector: this.#selector,
        active: this.#active,
        onNavigateToSource: this.#onNavigateToSource,
        ruleOriginNode: this.#ruleOriginNode
      },
      void 0,
      this.contentElement
    );
  }
};

// ../../front_end/panels/elements/components/CSSHintDetailsView.ts
var CSSHintDetailsView_exports = {};
__export(CSSHintDetailsView_exports, {
  CSSHintDetailsView: () => CSSHintDetailsView,
  DEFAULT_VIEW: () => DEFAULT_VIEW4
});
import "../../../ui/kit/kit.js";
import * as i18n3 from "../../../core/i18n/i18n.js";
import * as UI4 from "../../../ui/legacy/legacy.js";
import { html as html4, render as render4 } from "../../../ui/lit/lit.js";

// gen/front_end/panels/elements/components/cssHintDetailsView.css.js
var cssHintDetailsView_css_default = `/*
 * Copyright 2022 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .hint-popup-wrapper {
    max-width: var(--sys-size-28);
  }

  code {
    font-weight: bold;
    font-family: inherit;
  }

  .hint-popup-possible-fix {
    margin-top: var(--sys-size-5);
  }

  .clickable {
    color: var(--sys-color-primary);
  }

  .underlined {
    text-decoration: underline;
  }

  .unbreakable-text {
    white-space: nowrap;
  }

  .footer {
    margin-top: var(--sys-size-5);
  }
}

/*# sourceURL=${import.meta.resolve("./cssHintDetailsView.css")} */`;

// ../../front_end/panels/elements/components/CSSHintDetailsView.ts
var UIStrings2 = {
  /**
   * @description Text for button that redirects to CSS property documentation.
   */
  learnMore: "Learn more"
};
var str_2 = i18n3.i18n.registerUIStrings("panels/elements/components/CSSHintDetailsView.ts", UIStrings2);
var i18nString2 = i18n3.i18n.getLocalizedString.bind(void 0, str_2);
var DEFAULT_VIEW4 = (input, _output, target) => {
  if (!input.authoringHint) {
    return;
  }
  const link2 = input.authoringHint.getLearnMoreLink();
  render4(html4`
    <style>${cssHintDetailsView_css_default}</style>
    <div class="hint-popup-wrapper">
      <div class="hint-popup-reason">
        ${input.authoringHint.getMessage()}
      </div>
      ${input.authoringHint.getPossibleFixMessage() ? html4`
          <div class="hint-popup-possible-fix">
              ${input.authoringHint.getPossibleFixMessage()}
          </div>
      ` : ""}
      ${link2 ? html4`
                  <div class="footer">
                    <devtools-link id="learn-more" href=${link2} class="clickable underlined unbreakable-text">
                        ${i18nString2(UIStrings2.learnMore)}
                    </devtools-link>
                  </div>
              ` : ""}
    </div>
  `, target, { container: { classes: ["css-hint-details-view"] } });
};
var CSSHintDetailsView = class extends UI4.Widget.Widget {
  #authoringHint;
  #view;
  constructor(element, view = DEFAULT_VIEW4) {
    super(element);
    this.#view = view;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  get authoringHint() {
    return this.#authoringHint;
  }
  set authoringHint(authoringHint) {
    if (this.#authoringHint === authoringHint) {
      return;
    }
    this.#authoringHint = authoringHint;
    this.requestUpdate();
  }
  performUpdate() {
    this.#view({ authoringHint: this.#authoringHint }, void 0, this.contentElement);
  }
};

// ../../front_end/panels/elements/components/CSSPropertyDocsView.ts
var CSSPropertyDocsView_exports = {};
__export(CSSPropertyDocsView_exports, {
  BaselineStatus: () => BaselineStatus,
  CSSPropertyDocsView: () => CSSPropertyDocsView,
  DEFAULT_VIEW: () => DEFAULT_VIEW5
});
import "../../../ui/kit/kit.js";
import * as Common from "../../../core/common/common.js";
import * as i18n5 from "../../../core/i18n/i18n.js";
import * as Platform2 from "../../../core/platform/platform.js";
import * as UI5 from "../../../ui/legacy/legacy.js";
import { html as html5, nothing as nothing3, render as render5 } from "../../../ui/lit/lit.js";
import * as SettingsUI from "../../../ui/settings/settings.js";
import * as VisualLogging3 from "../../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/elements/components/cssPropertyDocsView.css.js
var cssPropertyDocsView_css_default = `/*
 * Copyright 2023 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .docs-popup-wrapper {
    max-width: var(--sys-size-32);
    font-size: var(--sys-typescale-body4-size);
    line-height: 1.4;
  }

  .docs-popup-section {
    margin-top: var(--sys-size-5);
  }

  .clickable {
    color: var(--sys-color-primary);
  }

  .underlined {
    text-decoration: underline;
  }

  .unbreakable-text {
    white-space: nowrap;
  }

  .footer {
    display: flex;
    justify-content: space-between;
  }

  #baseline {
    display: inline-flex;
    align-items: flex-start;
    gap: var(--sys-size-3);
  }

  #baseline-icon {
    width: var(--sys-size-8);
    height: var(--sys-size-8);
    flex-shrink: 0;
  }
}

/*# sourceURL=${import.meta.resolve("./cssPropertyDocsView.css")} */`;

// ../../front_end/panels/elements/components/CSSPropertyDocsView.ts
var UIStrings3 = {
  /**
   * @description Text for button that redirects to CSS property documentation.
   */
  learnMore: "Learn more",
  /**
   * @description Text for a checkbox to turn off the CSS property documentation.
   */
  dontShow: "Don\u2019t show",
  /**
   * @description Text indicating that the CSS property has limited availability across major browsers.
   */
  limitedAvailability: "Limited availability across major browsers",
  /**
   * @description Text indicating that the CSS property has limited availability across major browsers, with a list of unsupported browsers.
   * @example {Firefox} PH1
   * @example {Safari on iOS} PH1
   * @example {Chrome, Firefox on Android, or Safari} PH1
   */
  limitedAvailabilityInBrowsers: "Limited availability across major browsers (not fully implemented in {PH1})",
  /**
   * @description Text to display a combination of browser name and platform name.
   * @example {Safari} PH1
   * @example {iOS} PH2
   */
  browserOnPlatform: "{PH1} on {PH2}",
  /**
   * @description Text indicating that the CSS property is newly available across major browsers since a certain time.
   * @example {September 2015} PH1
   */
  newlyAvailableSince: "Newly available across major browsers (`Baseline` since {PH1})",
  /**
   * @description Text indicating that the CSS property is widely available across major browsers since a certain time.
   * @example {September 2015} PH1
   * @example {an unknown date} PH1
   */
  widelyAvailableSince: "Widely available across major browsers (`Baseline` since {PH1})",
  /**
   * @description Text indicating that a specific date is not known.
   */
  unknownDate: "an unknown date"
};
var str_3 = i18n5.i18n.registerUIStrings("panels/elements/components/CSSPropertyDocsView.ts", UIStrings3);
var i18nString3 = i18n5.i18n.getLocalizedString.bind(void 0, str_3);
var BASELINE_HIGH_AVAILABILITY_ICON = "../../../Images/baseline-high-availability.svg";
var BASELINE_LOW_AVAILABILITY_ICON = "../../../Images/baseline-low-availability.svg";
var BASELINE_LIMITED_AVAILABILITY_ICON = "../../../Images/baseline-limited-availability.svg";
var getBaselineIconPath = (baseline) => {
  let relativePath;
  switch (baseline.status) {
    case "high" /* HIGH */:
      relativePath = BASELINE_HIGH_AVAILABILITY_ICON;
      break;
    case "low" /* LOW */:
      relativePath = BASELINE_LOW_AVAILABILITY_ICON;
      break;
    default:
      relativePath = BASELINE_LIMITED_AVAILABILITY_ICON;
  }
  return new URL(relativePath, import.meta.url).toString();
};
var allBrowserIds = /* @__PURE__ */ new Set(
  ["C" /* C */, "CA" /* CA */, "E" /* E */, "FF" /* FF */, "FFA" /* FFA */, "S" /* S */, "SM" /* SM */]
);
var browserIdToNameAndPlatform = /* @__PURE__ */ new Map([
  ["C" /* C */, { name: "Chrome", platform: "desktop" /* DESKTOP */ }],
  ["CA" /* CA */, { name: "Chrome", platform: "Android" /* ANDROID */ }],
  ["E" /* E */, { name: "Edge", platform: "desktop" /* DESKTOP */ }],
  ["FF" /* FF */, { name: "Firefox", platform: "desktop" /* DESKTOP */ }],
  ["FFA" /* FFA */, { name: "Firefox", platform: "Android" /* ANDROID */ }],
  ["S" /* S */, { name: "Safari", platform: "macOS" /* MACOS */ }],
  ["SM" /* SM */, { name: "Safari", platform: "iOS" /* IOS */ }]
]);
function formatBrowserList(browserNames) {
  const formatter = new Intl.ListFormat(i18n5.DevToolsLocale.DevToolsLocale.instance().locale, {
    style: "long",
    type: "disjunction"
  });
  return formatter.format(browserNames.entries().map(
    ([name, platforms]) => platforms.length !== 1 || platforms[0] === "desktop" /* DESKTOP */ ? name : i18nString3(UIStrings3.browserOnPlatform, { PH1: name, PH2: platforms[0] })
  ));
}
var BASELINE_LOW_TO_HIGH_MONTHS = 30;
function parseBaselineDate(date) {
  const parsedDate = new Date(date.replace(/^≤/, ""));
  return Platform2.DateUtilities.isValid(parsedDate) ? parsedDate : null;
}
function computeBaselineHighDate(lowDate) {
  const parsedDate = parseBaselineDate(lowDate);
  if (!parsedDate) {
    return null;
  }
  const totalMonths = parsedDate.getUTCFullYear() * 12 + parsedDate.getUTCMonth() + BASELINE_LOW_TO_HIGH_MONTHS;
  const highYear = Math.floor(totalMonths / 12);
  const highMonthIndex = totalMonths % 12;
  const daysInHighMonth = new Date(Date.UTC(highYear, highMonthIndex + 1, 0)).getUTCDate();
  const highDay = Math.min(parsedDate.getUTCDate(), daysInHighMonth);
  return new Date(Date.UTC(highYear, highMonthIndex, highDay));
}
function resolveBaseline(baseline, now = /* @__PURE__ */ new Date()) {
  if (baseline.status === "false" /* LIMITED */) {
    return baseline;
  }
  const parsedHighDate = baseline.baseline_high_date ? parseBaselineDate(baseline.baseline_high_date) : null;
  const highDate = parsedHighDate ?? (baseline.baseline_low_date ? computeBaselineHighDate(baseline.baseline_low_date) : null);
  if (baseline.status === "high" /* HIGH */) {
    if (parsedHighDate || !highDate) {
      return baseline;
    }
    return {
      ...baseline,
      baseline_high_date: highDate.toISOString().slice(0, 10)
    };
  }
  if (highDate && highDate.getTime() <= now.getTime()) {
    return {
      ...baseline,
      status: "high" /* HIGH */,
      baseline_high_date: highDate.toISOString().slice(0, 10)
    };
  }
  return baseline;
}
var formatBaselineDate = (date) => {
  const parsedDate = date ? parseBaselineDate(date) : null;
  if (!parsedDate) {
    return i18nString3(UIStrings3.unknownDate);
  }
  const formatter = new Intl.DateTimeFormat(i18n5.DevToolsLocale.DevToolsLocale.instance().locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  });
  return formatter.format(parsedDate);
};
var getBaselineMissingBrowsers = (browsers) => {
  const browserIds = browsers.map((v) => v.replace(/\d*$/, ""));
  const missingBrowserIds = allBrowserIds.difference(new Set(browserIds));
  const missingBrowsers = /* @__PURE__ */ new Map();
  for (const id of missingBrowserIds) {
    const browserInfo = browserIdToNameAndPlatform.get(id);
    if (browserInfo) {
      const { name, platform } = browserInfo;
      missingBrowsers.set(name, [...missingBrowsers.get(name) ?? [], platform]);
    }
  }
  return missingBrowsers;
};
var getBaselineText = (baseline, browsers) => {
  if (baseline.status === "false" /* LIMITED */) {
    const missingBrowsers = browsers && getBaselineMissingBrowsers(browsers);
    if (missingBrowsers) {
      return i18nString3(UIStrings3.limitedAvailabilityInBrowsers, { PH1: formatBrowserList(missingBrowsers) });
    }
    return i18nString3(UIStrings3.limitedAvailability);
  }
  if (baseline.status === "low" /* LOW */) {
    return i18nString3(UIStrings3.newlyAvailableSince, { PH1: formatBaselineDate(baseline.baseline_low_date) });
  }
  return i18nString3(UIStrings3.widelyAvailableSince, { PH1: formatBaselineDate(baseline.baseline_high_date) });
};
var BaselineStatus = /* @__PURE__ */ ((BaselineStatus2) => {
  BaselineStatus2["LIMITED"] = "false";
  BaselineStatus2["LOW"] = "low";
  BaselineStatus2["HIGH"] = "high";
  return BaselineStatus2;
})(BaselineStatus || {});
var DEFAULT_VIEW5 = (input, _output, target) => {
  const { description, references, baseline, browsers } = input.cssProperty;
  const link2 = references?.[0].url;
  render5(html5`
    <style>${cssPropertyDocsView_css_default}</style>
    <div class="docs-popup-wrapper">
      ${description ? html5`
        <div id="description">
          ${description}
        </div>
      ` : nothing3}
      ${baseline ? html5`
        <div id="baseline" class="docs-popup-section">
          <img
            id="baseline-icon"
            src=${getBaselineIconPath(baseline)}
            role="presentation"
          >
          <span>
            ${getBaselineText(baseline, browsers)}
          </span>
        </div>
      ` : nothing3}
      ${link2 ? html5`
        <div class="docs-popup-section footer">
          <devtools-link
            id="learn-more"
            href=${link2}
            class="clickable underlined unbreakable-text"
          >
            ${i18nString3(UIStrings3.learnMore)}
          </devtools-link>
          <devtools-checkbox
            @change=${(e) => {
    const showDocumentation = !e.target.checked;
    input.onDontShowChanged(showDocumentation);
  }}
            jslog=${VisualLogging3.toggle("css-property-doc").track({ change: true })}>
            ${i18nString3(UIStrings3.dontShow)}
          </devtools-checkbox>
        </div>
      ` : nothing3}
    </div>
  `, target, { container: { classes: ["css-property-docs-view"] } });
};
var CSSPropertyDocsView = class extends UI5.Widget.Widget {
  #cssProperty;
  #view;
  constructor(element, view = DEFAULT_VIEW5) {
    super(element);
    this.#view = view;
  }
  get cssProperty() {
    return this.#cssProperty;
  }
  set cssProperty(cssProperty) {
    if (this.#cssProperty === cssProperty) {
      return;
    }
    this.#cssProperty = cssProperty;
    this.requestUpdate();
  }
  #dontShowChanged = (showDocumentation) => {
    Common.Settings.Settings.instance().resolve(SettingsUI.ElementsSettings.showCSSPropertyDocumentationOnHoverSettingDescriptor).set(showDocumentation);
  };
  wasShown() {
    super.wasShown();
    this.performUpdate();
  }
  performUpdate() {
    if (!this.#cssProperty) {
      return;
    }
    const cssProperty = this.#cssProperty.baseline ? { ...this.#cssProperty, baseline: resolveBaseline(this.#cssProperty.baseline) } : this.#cssProperty;
    this.#view(
      {
        cssProperty,
        onDontShowChanged: this.#dontShowChanged
      },
      void 0,
      this.contentElement
    );
  }
};

// ../../front_end/panels/elements/components/CSSPropertyIconResolver.ts
var CSSPropertyIconResolver_exports = {};
__export(CSSPropertyIconResolver_exports, {
  PhysicalDirection: () => PhysicalDirection,
  findFlexContainerIcon: () => findFlexContainerIcon,
  findFlexItemIcon: () => findFlexItemIcon,
  findGridContainerIcon: () => findGridContainerIcon,
  findGridItemIcon: () => findGridItemIcon,
  findIcon: () => findIcon,
  getPhysicalDirections: () => getPhysicalDirections,
  reverseDirection: () => reverseDirection,
  rotateAlignContentIcon: () => rotateAlignContentIcon,
  rotateAlignItemsIcon: () => rotateAlignItemsIcon,
  rotateFlexDirectionIcon: () => rotateFlexDirectionIcon,
  rotateFlexWrapIcon: () => rotateFlexWrapIcon,
  rotateGridDirectionIcon: () => rotateGridDirectionIcon,
  rotateJustifyContentIcon: () => rotateJustifyContentIcon,
  rotateJustifyItemsIcon: () => rotateJustifyItemsIcon
});
var writingModesAffectingFlexDirection = /* @__PURE__ */ new Set([
  "tb",
  "tb-rl",
  "vertical-lr",
  "vertical-rl"
]);
var PhysicalDirection = /* @__PURE__ */ ((PhysicalDirection2) => {
  PhysicalDirection2["LEFT_TO_RIGHT"] = "left-to-right";
  PhysicalDirection2["RIGHT_TO_LEFT"] = "right-to-left";
  PhysicalDirection2["BOTTOM_TO_TOP"] = "bottom-to-top";
  PhysicalDirection2["TOP_TO_BOTTOM"] = "top-to-bottom";
  return PhysicalDirection2;
})(PhysicalDirection || {});
function reverseDirection(direction) {
  if (direction === "left-to-right" /* LEFT_TO_RIGHT */) {
    return "right-to-left" /* RIGHT_TO_LEFT */;
  }
  if (direction === "right-to-left" /* RIGHT_TO_LEFT */) {
    return "left-to-right" /* LEFT_TO_RIGHT */;
  }
  if (direction === "top-to-bottom" /* TOP_TO_BOTTOM */) {
    return "bottom-to-top" /* BOTTOM_TO_TOP */;
  }
  if (direction === "bottom-to-top" /* BOTTOM_TO_TOP */) {
    return "top-to-bottom" /* TOP_TO_BOTTOM */;
  }
  throw new Error("Unknown PhysicalFlexDirection");
}
function extendWithReverseDirections(directions) {
  return {
    ...directions,
    "row-reverse": reverseDirection(directions.row),
    "column-reverse": reverseDirection(directions.column)
  };
}
function getPhysicalDirections(computedStyles) {
  const isRtl = computedStyles.get("direction") === "rtl";
  const writingMode = computedStyles.get("writing-mode");
  const isVertical = writingMode && writingModesAffectingFlexDirection.has(writingMode);
  if (isVertical) {
    return extendWithReverseDirections({
      row: isRtl ? "bottom-to-top" /* BOTTOM_TO_TOP */ : "top-to-bottom" /* TOP_TO_BOTTOM */,
      column: writingMode === "vertical-lr" ? "left-to-right" /* LEFT_TO_RIGHT */ : "right-to-left" /* RIGHT_TO_LEFT */
    });
  }
  return extendWithReverseDirections({
    row: isRtl ? "right-to-left" /* RIGHT_TO_LEFT */ : "left-to-right" /* LEFT_TO_RIGHT */,
    column: "top-to-bottom" /* TOP_TO_BOTTOM */
  });
}
function rotateFlexDirectionIcon(direction) {
  let flipX = true;
  let flipY = false;
  let rotate = -90;
  if (direction === "right-to-left" /* RIGHT_TO_LEFT */) {
    rotate = 90;
    flipY = false;
    flipX = false;
  } else if (direction === "top-to-bottom" /* TOP_TO_BOTTOM */) {
    rotate = 0;
    flipX = false;
    flipY = false;
  } else if (direction === "bottom-to-top" /* BOTTOM_TO_TOP */) {
    rotate = 0;
    flipX = false;
    flipY = true;
  }
  return {
    iconName: "flex-direction",
    rotate,
    scaleX: flipX ? -1 : 1,
    scaleY: flipY ? -1 : 1
  };
}
function rotateGridDirectionIcon(direction) {
  let flipX = true;
  let flipY = false;
  let rotate = -90;
  if (direction === "right-to-left" /* RIGHT_TO_LEFT */) {
    rotate = 90;
    flipY = false;
    flipX = false;
  } else if (direction === "top-to-bottom" /* TOP_TO_BOTTOM */) {
    rotate = 0;
    flipX = false;
    flipY = false;
  } else if (direction === "bottom-to-top" /* BOTTOM_TO_TOP */) {
    rotate = 0;
    flipX = false;
    flipY = true;
  }
  return {
    iconName: "grid-direction",
    rotate,
    scaleX: flipX ? -1 : 1,
    scaleY: flipY ? -1 : 1
  };
}
function rotateAlignContentIcon(iconName, direction) {
  return {
    iconName,
    rotate: direction === "right-to-left" /* RIGHT_TO_LEFT */ ? 90 : direction === "left-to-right" /* LEFT_TO_RIGHT */ ? -90 : 0,
    scaleX: 1,
    scaleY: 1
  };
}
function rotateJustifyContentIcon(iconName, direction) {
  return {
    iconName,
    rotate: direction === "top-to-bottom" /* TOP_TO_BOTTOM */ ? 90 : direction === "bottom-to-top" /* BOTTOM_TO_TOP */ ? -90 : 0,
    scaleX: direction === "right-to-left" /* RIGHT_TO_LEFT */ ? -1 : 1,
    scaleY: 1
  };
}
function rotateJustifyItemsIcon(iconName, direction) {
  return {
    iconName,
    rotate: direction === "top-to-bottom" /* TOP_TO_BOTTOM */ ? 90 : direction === "bottom-to-top" /* BOTTOM_TO_TOP */ ? -90 : 0,
    scaleX: direction === "right-to-left" /* RIGHT_TO_LEFT */ ? -1 : 1,
    scaleY: 1
  };
}
function rotateAlignItemsIcon(iconName, direction) {
  return {
    iconName,
    rotate: direction === "right-to-left" /* RIGHT_TO_LEFT */ ? 90 : direction === "left-to-right" /* LEFT_TO_RIGHT */ ? -90 : 0,
    scaleX: 1,
    scaleY: 1
  };
}
function flexDirectionIcon(value) {
  function getIcon(computedStyles) {
    const directions = getPhysicalDirections(computedStyles);
    return rotateFlexDirectionIcon(directions[value]);
  }
  return getIcon;
}
function gridDirectionIcon(value) {
  function getIcon(computedStyles) {
    const directions = getPhysicalDirections(computedStyles);
    return rotateGridDirectionIcon(directions[value]);
  }
  return getIcon;
}
function flexAlignContentIcon(iconName) {
  function getIcon(computedStyles) {
    const directions = getPhysicalDirections(computedStyles);
    const flexDirectionToPhysicalDirection = /* @__PURE__ */ new Map([
      ["column", directions.row],
      ["row", directions.column],
      ["column-reverse", directions.row],
      ["row-reverse", directions.column]
    ]);
    const computedFlexDirection = computedStyles.get("flex-direction") || "row";
    const iconDirection = flexDirectionToPhysicalDirection.get(computedFlexDirection);
    if (!iconDirection) {
      throw new Error("Unknown direction for flex-align icon");
    }
    return rotateAlignContentIcon(iconName, iconDirection);
  }
  return getIcon;
}
function gridAlignContentIcon(iconName) {
  function getIcon(computedStyles) {
    const directions = getPhysicalDirections(computedStyles);
    const gridAutoFlow = computedStyles.get("grid-auto-flow") || "row";
    const direction = gridAutoFlow.includes("column") ? directions.row : directions.column;
    return rotateAlignContentIcon(iconName, direction);
  }
  return getIcon;
}
function flexJustifyContentIcon(iconName) {
  function getIcon(computedStyles) {
    const directions = getPhysicalDirections(computedStyles);
    return rotateJustifyContentIcon(iconName, directions[computedStyles.get("flex-direction") || "row"]);
  }
  return getIcon;
}
function gridJustifyContentIcon(iconName) {
  function getIcon(computedStyles) {
    const directions = getPhysicalDirections(computedStyles);
    const gridAutoFlow = computedStyles.get("grid-auto-flow") || "row";
    const direction = gridAutoFlow.includes("column") ? directions.column : directions.row;
    return rotateJustifyContentIcon(iconName, direction);
  }
  return getIcon;
}
function gridJustifyItemsIcon(iconName) {
  function getIcon(computedStyles) {
    const directions = getPhysicalDirections(computedStyles);
    const gridAutoFlow = computedStyles.get("grid-auto-flow") || "row";
    const direction = gridAutoFlow.includes("column") ? directions.column : directions.row;
    return rotateJustifyItemsIcon(iconName, direction);
  }
  return getIcon;
}
function flexAlignItemsIcon(iconName) {
  function getIcon(computedStyles) {
    const directions = getPhysicalDirections(computedStyles);
    const flexDirectionToPhysicalDirection = /* @__PURE__ */ new Map([
      ["column", directions.row],
      ["row", directions.column],
      ["column-reverse", directions.row],
      ["row-reverse", directions.column]
    ]);
    const computedFlexDirection = computedStyles.get("flex-direction") || "row";
    const iconDirection = flexDirectionToPhysicalDirection.get(computedFlexDirection);
    if (!iconDirection) {
      throw new Error("Unknown direction for flex-align icon");
    }
    return rotateAlignItemsIcon(iconName, iconDirection);
  }
  return getIcon;
}
function gridAlignItemsIcon(iconName) {
  function getIcon(computedStyles) {
    const directions = getPhysicalDirections(computedStyles);
    const gridAutoFlow = computedStyles.get("grid-auto-flow") || "row";
    const direction = gridAutoFlow.includes("column") ? directions.row : directions.column;
    return rotateAlignItemsIcon(iconName, direction);
  }
  return getIcon;
}
function baselineIcon() {
  return {
    iconName: "align-items-baseline",
    rotate: 0,
    scaleX: 1,
    scaleY: 1
  };
}
function flexAlignSelfIcon(iconName) {
  function getIcon(parentComputedStyles) {
    return flexAlignItemsIcon(iconName)(parentComputedStyles);
  }
  return getIcon;
}
function gridAlignSelfIcon(iconName) {
  function getIcon(parentComputedStyles) {
    return gridAlignItemsIcon(iconName)(parentComputedStyles);
  }
  return getIcon;
}
function rotateFlexWrapIcon(iconName, direction, reverse = false) {
  return {
    iconName,
    rotate: direction === "bottom-to-top" /* BOTTOM_TO_TOP */ || direction === "top-to-bottom" /* TOP_TO_BOTTOM */ ? 90 : 0,
    scaleX: 1,
    scaleY: reverse ? -1 : 1
  };
}
function flexWrapIcon(iconName, reverse = false) {
  function getIcon(computedStyles) {
    const directions = getPhysicalDirections(computedStyles);
    const computedFlexDirection = computedStyles.get("flex-direction") || "row";
    return rotateFlexWrapIcon(iconName, directions[computedFlexDirection], reverse);
  }
  return getIcon;
}
var flexContainerIcons = /* @__PURE__ */ new Map([
  ["flex-direction: row", flexDirectionIcon("row")],
  ["flex-direction: column", flexDirectionIcon("column")],
  ["flex-direction: column-reverse", flexDirectionIcon("column-reverse")],
  ["flex-direction: row-reverse", flexDirectionIcon("row-reverse")],
  ["flex-direction: initial", flexDirectionIcon("row")],
  ["flex-direction: unset", flexDirectionIcon("row")],
  ["flex-direction: revert", flexDirectionIcon("row")],
  ["align-content: center", flexAlignContentIcon("align-content-center")],
  ["align-content: space-around", flexAlignContentIcon("align-content-space-around")],
  ["align-content: space-between", flexAlignContentIcon("align-content-space-between")],
  ["align-content: stretch", flexAlignContentIcon("align-content-stretch")],
  ["align-content: space-evenly", flexAlignContentIcon("align-content-space-evenly")],
  ["align-content: flex-end", flexAlignContentIcon("align-content-end")],
  ["align-content: flex-start", flexAlignContentIcon("align-content-start")],
  ["align-content: start", flexAlignContentIcon("align-content-start")],
  ["align-content: end", flexAlignContentIcon("align-content-end")],
  ["align-content: normal", flexAlignContentIcon("align-content-stretch")],
  ["align-content: revert", flexAlignContentIcon("align-content-stretch")],
  ["align-content: unset", flexAlignContentIcon("align-content-stretch")],
  ["align-content: initial", flexAlignContentIcon("align-content-stretch")],
  ["justify-content: center", flexJustifyContentIcon("justify-content-center")],
  ["justify-content: space-around", flexJustifyContentIcon("justify-content-space-around")],
  ["justify-content: space-between", flexJustifyContentIcon("justify-content-space-between")],
  ["justify-content: space-evenly", flexJustifyContentIcon("justify-content-space-evenly")],
  ["justify-content: flex-end", flexJustifyContentIcon("justify-content-end")],
  ["justify-content: flex-start", flexJustifyContentIcon("justify-content-start")],
  ["justify-content: end", flexJustifyContentIcon("justify-content-end")],
  ["justify-content: start", flexJustifyContentIcon("justify-content-start")],
  ["justify-content: right", flexJustifyContentIcon("justify-content-end")],
  ["justify-content: left", flexJustifyContentIcon("justify-content-start")],
  ["align-items: stretch", flexAlignItemsIcon("align-items-stretch")],
  ["align-items: flex-end", flexAlignItemsIcon("align-items-end")],
  ["align-items: flex-start", flexAlignItemsIcon("align-items-start")],
  ["align-items: end", flexAlignItemsIcon("align-items-end")],
  ["align-items: start", flexAlignItemsIcon("align-items-start")],
  ["align-items: self-end", flexAlignItemsIcon("align-items-end")],
  ["align-items: self-start", flexAlignItemsIcon("align-items-start")],
  ["align-items: center", flexAlignItemsIcon("align-items-center")],
  ["align-items: baseline", baselineIcon],
  ["align-content: baseline", baselineIcon],
  ["flex-wrap: wrap", flexWrapIcon("flex-wrap")],
  ["flex-wrap: nowrap", flexWrapIcon("flex-no-wrap")],
  ["flex-wrap: wrap-reverse", flexWrapIcon(
    "flex-wrap",
    /* reverse */
    true
  )]
]);
var flexItemIcons = /* @__PURE__ */ new Map([
  ["align-self: baseline", baselineIcon],
  ["align-self: center", flexAlignSelfIcon("align-self-center")],
  ["align-self: flex-start", flexAlignSelfIcon("align-self-start")],
  ["align-self: flex-end", flexAlignSelfIcon("align-self-end")],
  ["align-self: start", gridAlignSelfIcon("align-self-start")],
  ["align-self: end", gridAlignSelfIcon("align-self-end")],
  ["align-self: self-start", gridAlignSelfIcon("align-self-start")],
  ["align-self: self-end", gridAlignSelfIcon("align-self-end")],
  ["align-self: stretch", flexAlignSelfIcon("align-self-stretch")]
]);
var gridContainerIcons = /* @__PURE__ */ new Map([
  ["grid-auto-flow: row", gridDirectionIcon("row")],
  ["grid-auto-flow: column", gridDirectionIcon("column")],
  ["align-content: center", gridAlignContentIcon("align-content-center")],
  ["align-content: space-around", gridAlignContentIcon("align-content-space-around")],
  ["align-content: space-between", gridAlignContentIcon("align-content-space-between")],
  ["align-content: stretch", gridAlignContentIcon("align-content-stretch")],
  ["align-content: space-evenly", gridAlignContentIcon("align-content-space-evenly")],
  ["align-content: end", gridAlignContentIcon("align-content-end")],
  ["align-content: start", gridAlignContentIcon("align-content-start")],
  ["align-content: baseline", baselineIcon],
  ["justify-content: center", gridJustifyContentIcon("justify-content-center")],
  ["justify-content: space-around", gridJustifyContentIcon("justify-content-space-around")],
  ["justify-content: space-between", gridJustifyContentIcon("justify-content-space-between")],
  ["justify-content: space-evenly", gridJustifyContentIcon("justify-content-space-evenly")],
  ["justify-content: end", gridJustifyContentIcon("justify-content-end")],
  ["justify-content: start", gridJustifyContentIcon("justify-content-start")],
  ["justify-content: right", gridJustifyContentIcon("justify-content-end")],
  ["justify-content: left", gridJustifyContentIcon("justify-content-start")],
  ["justify-content: stretch", gridJustifyContentIcon("justify-content-stretch")],
  ["align-items: stretch", gridAlignItemsIcon("align-items-stretch")],
  ["align-items: end", gridAlignItemsIcon("align-items-end")],
  ["align-items: start", gridAlignItemsIcon("align-items-start")],
  ["align-items: self-end", gridAlignItemsIcon("align-items-end")],
  ["align-items: self-start", gridAlignItemsIcon("align-items-start")],
  ["align-items: center", gridAlignItemsIcon("align-items-center")],
  ["align-items: baseline", baselineIcon],
  ["justify-items: center", gridJustifyItemsIcon("justify-items-center")],
  ["justify-items: stretch", gridJustifyItemsIcon("justify-items-stretch")],
  ["justify-items: end", gridJustifyItemsIcon("justify-items-end")],
  ["justify-items: start", gridJustifyItemsIcon("justify-items-start")],
  ["justify-items: self-end", gridJustifyItemsIcon("justify-items-end")],
  ["justify-items: self-start", gridJustifyItemsIcon("justify-items-start")],
  ["justify-items: right", gridJustifyItemsIcon("justify-items-end")],
  ["justify-items: left", gridJustifyItemsIcon("justify-items-start")],
  ["justify-items: baseline", baselineIcon]
]);
var gridItemIcons = /* @__PURE__ */ new Map([
  ["align-self: baseline", baselineIcon],
  ["align-self: center", gridAlignSelfIcon("align-self-center")],
  ["align-self: start", gridAlignSelfIcon("align-self-start")],
  ["align-self: end", gridAlignSelfIcon("align-self-end")],
  ["align-self: self-start", gridAlignSelfIcon("align-self-start")],
  ["align-self: self-end", gridAlignSelfIcon("align-self-end")],
  ["align-self: stretch", gridAlignSelfIcon("align-self-stretch")]
]);
var isFlexContainer = (computedStyles) => {
  const display = computedStyles?.get("display");
  return display === "flex" || display === "inline-flex";
};
var isGridContainer = (computedStyles) => {
  const display = computedStyles?.get("display");
  return display === "grid" || display === "inline-grid";
};
function findIcon(text, computedStyles, parentComputedStyles) {
  if (isFlexContainer(computedStyles)) {
    const icon = findFlexContainerIcon(text, computedStyles);
    if (icon) {
      return icon;
    }
  }
  if (isFlexContainer(parentComputedStyles)) {
    const icon = findFlexItemIcon(text, parentComputedStyles);
    if (icon) {
      return icon;
    }
  }
  if (isGridContainer(computedStyles)) {
    const icon = findGridContainerIcon(text, computedStyles);
    if (icon) {
      return icon;
    }
  }
  if (isGridContainer(parentComputedStyles)) {
    const icon = findGridItemIcon(text, parentComputedStyles);
    if (icon) {
      return icon;
    }
  }
  return null;
}
function findFlexContainerIcon(text, computedStyles) {
  const resolver = flexContainerIcons.get(text);
  if (resolver) {
    return resolver(computedStyles || /* @__PURE__ */ new Map());
  }
  return null;
}
function findFlexItemIcon(text, parentComputedStyles) {
  const resolver = flexItemIcons.get(text);
  if (resolver) {
    return resolver(parentComputedStyles || /* @__PURE__ */ new Map());
  }
  return null;
}
function findGridContainerIcon(text, computedStyles) {
  const resolver = gridContainerIcons.get(text);
  if (resolver) {
    return resolver(computedStyles || /* @__PURE__ */ new Map());
  }
  return null;
}
function findGridItemIcon(text, parentComputedStyles) {
  const resolver = gridItemIcons.get(text);
  if (resolver) {
    return resolver(parentComputedStyles || /* @__PURE__ */ new Map());
  }
  return null;
}

// ../../front_end/panels/elements/components/CSSQuery.ts
var CSSQuery_exports = {};
__export(CSSQuery_exports, {
  CSSQuery: () => CSSQuery,
  DEFAULT_VIEW: () => DEFAULT_VIEW7
});
import "../../../ui/components/tooltips/tooltips.js";
import * as SDK2 from "../../../core/sdk/sdk.js";
import * as UI7 from "../../../ui/legacy/legacy.js";
import * as Lit3 from "../../../ui/lit/lit.js";
import * as VisualLogging5 from "../../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/elements/components/cssQuery.css.js
var cssQuery_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.query:not(.editing-query) {
  overflow: hidden;
}

.editable .query-text {
  color: var(--sys-color-on-surface);
}

.editable .query-text:hover {
  text-decoration: var(--override-styles-section-text-hover-text-decoration);
  cursor: var(--override-styles-section-text-hover-cursor);
}

:host-context(.collapsed):host(.has-collapse-icon) .sidebar-pane-open-brace::after {
  content: "}";
}

/*# sourceURL=${import.meta.resolve("./cssQuery.css")} */`;

// ../../front_end/panels/elements/components/CSSVariableValueView.ts
var CSSVariableValueView_exports = {};
__export(CSSVariableValueView_exports, {
  CSSVariableParserError: () => CSSVariableParserError,
  CSSVariableValueView: () => CSSVariableValueView,
  DEFAULT_PARSER_ERROR_VIEW: () => DEFAULT_PARSER_ERROR_VIEW,
  DEFAULT_VIEW: () => DEFAULT_VIEW6
});
import * as i18n7 from "../../../core/i18n/i18n.js";
import * as UI6 from "../../../ui/legacy/legacy.js";
import * as Lit from "../../../ui/lit/lit.js";

// gen/front_end/panels/elements/components/cssVariableValueView.css.js
var cssVariableValueView_css_default = `/*
 * Copyright 2023 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .registered-property-popup-wrapper {
    max-width: var(--sys-size-28);
    font-size: var(--sys-typescale-body4-size);
    line-height: 1.4;
    word-break: break-all;
  }

  .monospace {
    font-family: var(--monospace-font-family);
    font-size: var(--monospace-font-size);
  }

  .divider {
    /* Bleed across the 8px (--sys-size-5) inline padding
     * of devtools-tooltip's .container. */
    margin: var(--sys-size-5) calc(-1 * var(--sys-size-5));
    border: var(--sys-size-1) solid var(--sys-color-divider);
  }

  .registered-property-links {
    margin-top: var(--sys-size-5);
  }

  .clickable {
    color: var(--sys-color-primary);
    cursor: pointer;
  }

  .underlined {
    text-decoration: underline;
  }

  .unbreakable-text {
    white-space: nowrap;
  }

  .css-property {
    color: var(--webkit-css-property-color, var(--sys-color-token-property-special)); /* stylelint-disable-line plugin/use_theme_colors */ /* See: crbug.com/1152736 for color variable migration. */
  }

  .title {
    color: var(--sys-color-state-disabled);
  }
}

/*# sourceURL=${import.meta.resolve("./cssVariableValueView.css")} */`;

// ../../front_end/panels/elements/components/CSSVariableValueView.ts
var UIStrings4 = {
  /**
   * @description Text for a link from a custom property to its defining registration.
   */
  registeredPropertyLinkTitle: "View registered property",
  /**
   * @description Error message for a property value that failed to parse because it had an incorrect type. The message
   * is shown in a popover when hovering the property value. The `type` placeholder will be rendered as an HTML element
   * to apply some styling (color and monospace font).
   * @example {<color>} type
   */
  invalidPropertyValue: "Invalid property value, expected type {type}",
  /**
   * @description Text displayed in a tooltip shown when hovering over a var() CSS function in the Styles tab when the custom property in this function does not exist. The parameter is the name of the property.
   * @example {--my-custom-property-name} PH1
   */
  sIsNotDefined: "{PH1} isn\u2019t defined"
};
var str_4 = i18n7.i18n.registerUIStrings("panels/elements/components/CSSVariableValueView.ts", UIStrings4);
var i18nString4 = i18n7.i18n.getLocalizedString.bind(void 0, str_4);
var i18nTemplate2 = Lit.i18nTemplate.bind(void 0, str_4);
var { render: render6, html: html6 } = Lit;
function getLinkSection(details) {
  return html6`<div class="registered-property-links">
            <span role="button" @click=${details?.goToDefinition} class="clickable underlined unbreakable-text">
              ${i18nString4(UIStrings4.registeredPropertyLinkTitle)}
            </span>
          </div>`;
}
var DEFAULT_PARSER_ERROR_VIEW = (input, _output, target) => {
  const type = html6`<span class="monospace css-property">${input.details.registration.syntax()}</span>`;
  render6(
    html6`
    <style>${cssVariableValueView_css_default}</style>
    <div class="variable-value-popup-wrapper">
      ${i18nTemplate2(UIStrings4.invalidPropertyValue, { type })}
      ${getLinkSection(input.details)}
    </div>`,
    target,
    { container: { classes: ["css-variable-parser-error"] } }
  );
};
var CSSVariableParserError = class extends UI6.Widget.Widget {
  #view;
  #details;
  constructor(element, view = DEFAULT_PARSER_ERROR_VIEW) {
    super(element);
    this.#view = view;
  }
  get details() {
    return this.#details;
  }
  set details(details) {
    if (this.#details === details) {
      return;
    }
    this.#details = details;
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.performUpdate();
  }
  performUpdate() {
    if (!this.#details) {
      return;
    }
    this.#view({ details: this.#details }, void 0, this.contentElement);
  }
};
var DEFAULT_VIEW6 = (input, _output, target) => {
  const initialValue = input.details?.registration.initialValue();
  const registrationView = input.details ? html6`
      <hr class=divider />
      <div class=registered-property-popup-wrapper>
        <div class="monospace">
          <div><span class="css-property">syntax:</span> ${input.details.registration.syntax()}</div>
          <div><span class="css-property">inherits:</span> ${input.details.registration.inherits()}</div>
          ${initialValue ? html6`<div><span class="css-property">initial-value:</span> ${initialValue}</div>` : ""}
        </div>
        ${getLinkSection(input.details)}
      </div>` : "";
  const valueText = input.value ?? i18nString4(UIStrings4.sIsNotDefined, { PH1: input.variableName });
  render6(
    html6`<style>${cssVariableValueView_css_default}</style>
           <div class="variable-value-popup-wrapper">
             ${valueText}
           </div>
           ${registrationView}
           `,
    target,
    { container: { classes: ["css-variable-value-view"] } }
  );
};
var CSSVariableValueView = class extends UI6.Widget.Widget {
  #view;
  #variableName = "";
  #value;
  #details;
  constructor(element, view = DEFAULT_VIEW6) {
    super(element);
    this.#view = view;
  }
  get variableName() {
    return this.#variableName;
  }
  set variableName(variableName) {
    if (this.#variableName === variableName) {
      return;
    }
    this.#variableName = variableName;
    this.requestUpdate();
  }
  get value() {
    return this.#value;
  }
  set value(value) {
    if (this.#value === value) {
      return;
    }
    this.#value = value;
    this.requestUpdate();
  }
  get details() {
    return this.#details;
  }
  set details(details) {
    if (this.#details === details) {
      return;
    }
    this.#details = details;
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.performUpdate();
  }
  performUpdate() {
    this.#view(
      {
        variableName: this.#variableName,
        value: this.#value,
        details: this.#details
      },
      void 0,
      this.contentElement
    );
  }
};

// ../../front_end/panels/elements/components/LinkSwatch.ts
var LinkSwatch_exports = {};
__export(LinkSwatch_exports, {
  renderLinkSwatch: () => renderLinkSwatch
});
import * as Platform3 from "../../../core/platform/platform.js";
import * as Lit2 from "../../../ui/lit/lit.js";
import * as VisualLogging4 from "../../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/elements/components/linkSwatch.css.js
var linkSwatch_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope (.link-swatch) {
  :scope {
    display: inline;
  }

  .link-swatch-link {
    display: inline;
  }

  .link-swatch-link:not(.undefined) {
    cursor: pointer;
    text-underline-offset: var(--sys-size-2);
    color: var(--text-link);
  }

  .link-swatch-link:hover:not(.undefined) {
    text-decoration: underline;
  }

  .link-swatch-link:focus:not(:focus-visible) {
    outline: none;
  }

  .link-swatch-link.undefined {
    opacity: 100%;
    color: var(--text-disabled);
  }
}

/*# sourceURL=${import.meta.resolve("./linkSwatch.css")} */`;

// ../../front_end/panels/elements/components/LinkSwatch.ts
var { html: html7, nothing: nothing4, Directives: { ifDefined, classMap: classMap3 } } = Lit2;
function renderLinkSwatch(input) {
  const { isDefined, text, title, tooltipId, jslogContext, classes } = input;
  const buttonClasses = classMap3({
    "link-style": true,
    "text-button": true,
    "link-swatch-link": true,
    undefined: !isDefined
  });
  const linkText = text.trim();
  const onActivate = (event) => {
    if (event instanceof MouseEvent && event.button !== 0) {
      return;
    }
    if (event instanceof KeyboardEvent && event.key !== Platform3.KeyboardUtilities.ENTER_KEY && event.key !== " ") {
      return;
    }
    input.onLinkActivate(linkText);
    event.consume(true);
  };
  const activationHandler = isDefined ? onActivate : null;
  return html7`<span
    class=${`link-swatch${classes ? ` ${classes}` : ""}`}
    @mouseenter=${input.onMouseEnter}
    @mouseleave=${input.onMouseLeave}
  ><style>${linkSwatch_css_default}</style><button
    .disabled=${!isDefined}
    class=${buttonClasses}
    type="button"
    title=${ifDefined(title)}
    aria-details=${ifDefined(tooltipId)}
    @click=${activationHandler}
    @keydown=${activationHandler}
    role="link"
    jslog=${jslogContext ? VisualLogging4.link().track({ click: true }).context(jslogContext) : nothing4}
    tabindex=${ifDefined(isDefined ? -1 : void 0)}
  >${text}</button></span>`;
}

// ../../front_end/panels/elements/components/CSSQuery.ts
var { render: render7, html: html8 } = Lit3;
var { widget } = UI7.Widget;
var DEFAULT_VIEW7 = (input, _output, target) => {
  const queryClasses = Lit3.Directives.classMap({
    query: true,
    editable: Boolean(input.onQueryTextClick)
  });
  const queryText = html8`
    <span class="query-text" @click=${input.onQueryTextClick}>${input.queryText.map((section, index) => {
    if (section.isVariable && input.matchedStyles && input.style && input.onLinkActivate) {
      const variableName = section.text;
      const variable = input.matchedStyles.computeCSSVariable(input.style, variableName, input.containerNode);
      const isDefined = variable !== null && variable.value !== void 0;
      const onLinkActivate = () => {
        if (input.onLinkActivate) {
          input.onLinkActivate(variable ? variable.declaration : variableName);
        }
      };
      const tooltipId = input.tooltipPrefix ? input.tooltipPrefix.get(index, variableName) : `css-query-${index}-${variableName}`;
      return html8`
            ${renderLinkSwatch({
        classes: "css-var-link",
        tooltipId,
        text: variableName,
        isDefined,
        onLinkActivate
      })}
            <devtools-tooltip
              id=${tooltipId}
              variant="rich"
              jslogContext="elements.css-var"
            >
              ${widget(CSSVariableValueView, {
        variableName,
        value: variable?.value,
        details: input.getRegisteredPropertyDetails?.(variableName)
      })}
            </devtools-tooltip>
          `;
    }
    return html8`${section.text}`;
  })}</span>
  `;
  render7(
    html8`
      <style>${cssQuery_css_default}</style>
      <style>${UI7.inspectorCommonStyles}</style>
      <div class=${queryClasses} jslog=${VisualLogging5.cssRuleHeader(input.jslogContext).track({ click: true, change: true })}>
        <slot name="indent"></slot>
        ${input.queryPrefix ? html8`<span>${input.queryPrefix + " "}</span>` : Lit3.nothing}
        ${input.queryName ? html8`<span>${input.queryName + " "}</span>` : Lit3.nothing}
        ${queryText}<slot></slot> <span class="sidebar-pane-open-brace">{</span>
      </div>`,
    target,
    { container: { classes: ["css-query"] } }
  );
};
var CSSQuery = class extends UI7.Widget.Widget {
  #view;
  #queryPrefix = "";
  #queryName;
  #rawQueryText = "";
  #queryText = [];
  #styleQueryContext;
  #onQueryTextClick;
  #onLinkActivate;
  #getRegisteredPropertyDetails;
  #jslogContext;
  #matchedStyles;
  #style;
  #containerNode;
  #tooltipPrefix;
  constructor(element, view = DEFAULT_VIEW7) {
    super(element, { useShadowDom: "pure" });
    this.#view = view;
  }
  set data(data) {
    this.#queryPrefix = data.queryPrefix;
    this.#queryName = data.queryName;
    this.#rawQueryText = data.queryText;
    this.#queryText = [{ text: data.queryText, isVariable: false }];
    this.#onQueryTextClick = data.onQueryTextClick;
    this.#onLinkActivate = data.onLinkActivate;
    this.#getRegisteredPropertyDetails = data.getRegisteredPropertyDetails;
    this.#jslogContext = data.jslogContext;
    if (this.#styleQueryContext) {
      this.#applyStyleQueryContext(this.#styleQueryContext);
    }
    this.performUpdate();
  }
  /**
   * Resolves custom properties in a container style query so parent Lit views
   * can configure `CSSQuery` declaratively via `widget()` regardless of setter order.
   */
  set styleQueryContext(context) {
    if (this.#styleQueryContext === context) {
      return;
    }
    this.#styleQueryContext = context;
    if (context) {
      this.#applyStyleQueryContext(context);
    } else {
      this.#matchedStyles = void 0;
      this.#style = void 0;
      this.#containerNode = void 0;
      this.#tooltipPrefix = void 0;
      this.#queryText = [{ text: this.#rawQueryText, isVariable: false }];
    }
    this.performUpdate();
  }
  wasShown() {
    super.wasShown();
    this.performUpdate();
  }
  parseStyleQueries(matchedStyles, style, containerNode, tooltipPrefix) {
    this.styleQueryContext = { matchedStyles, style, containerNode, tooltipPrefix };
  }
  #applyStyleQueryContext(context) {
    const { matchedStyles, style, containerNode, tooltipPrefix } = context;
    this.#matchedStyles = matchedStyles;
    this.#style = style;
    this.#containerNode = containerNode;
    this.#tooltipPrefix = tooltipPrefix;
    const queryText = this.#rawQueryText;
    if (!queryText) {
      return;
    }
    const prefix = "if(";
    const suffix = ": 1)";
    const ast = SDK2.CSSPropertyParser.tokenizeDeclaration("--query", prefix + queryText + suffix);
    if (!ast) {
      return;
    }
    const matcher = new SDK2.CSSPropertyParserMatchers.VariableNameMatcher(matchedStyles, style);
    const matchedResult = SDK2.CSSPropertyParser.BottomUpTreeMatching.walk(ast, [matcher]);
    const matchedNodes = SDK2.CSSPropertyParser.TreeSearch.findAll(ast, (node) => {
      return matchedResult.getMatch(node) instanceof SDK2.CSSPropertyParserMatchers.VariableNameMatch;
    });
    matchedNodes.sort((a, b) => a.from - b.from);
    const sections = [];
    const valueOffset = ast.rule.indexOf(ast.propertyValue) + prefix.length;
    let lastOffset = 0;
    for (const node of matchedNodes) {
      const start = node.from - valueOffset;
      const end = node.to - valueOffset;
      if (start > lastOffset) {
        sections.push({
          text: queryText.substring(lastOffset, start),
          isVariable: false
        });
      }
      sections.push({
        text: queryText.substring(start, end),
        isVariable: true
      });
      lastOffset = end;
    }
    if (lastOffset < queryText.length) {
      sections.push({
        text: queryText.substring(lastOffset),
        isVariable: false
      });
    }
    this.#queryText = sections;
  }
  performUpdate() {
    this.#view(
      {
        queryPrefix: this.#queryPrefix,
        queryName: this.#queryName,
        queryText: this.#queryText,
        onQueryTextClick: this.#onQueryTextClick,
        onLinkActivate: this.#onLinkActivate,
        getRegisteredPropertyDetails: this.#getRegisteredPropertyDetails,
        jslogContext: this.#jslogContext,
        matchedStyles: this.#matchedStyles,
        style: this.#style,
        containerNode: this.#containerNode,
        tooltipPrefix: this.#tooltipPrefix
      },
      void 0,
      this.contentElement
    );
  }
};

// ../../front_end/panels/elements/components/ElementsBreadcrumbs.ts
var ElementsBreadcrumbs_exports = {};
__export(ElementsBreadcrumbs_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW8,
  ElementsBreadcrumbs: () => ElementsBreadcrumbs,
  NodeSelectedEvent: () => NodeSelectedEvent
});
import "../../../ui/kit/kit.js";
import "../../../ui/components/node_text/node_text.js";
import * as i18n11 from "../../../core/i18n/i18n.js";
import * as SDK3 from "../../../core/sdk/sdk.js";
import * as UI8 from "../../../ui/legacy/legacy.js";
import { Directives as Directives4, html as html9, render as render8 } from "../../../ui/lit/lit.js";
import * as VisualLogging6 from "../../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/elements/components/elementsBreadcrumbs.css.js
var elementsBreadcrumbs_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope {
    --override-node-text-label-color: var(--sys-color-token-tag);
    --override-node-text-class-color: var(--sys-color-token-attribute);
    --override-node-text-id-color: var(--sys-color-token-attribute);
    --override-node-text-multiple-descriptors-id: var(--sys-color-on-surface);
    --override-node-text-multiple-descriptors-class: var(--sys-color-token-property);
  }

  .crumbs {
    display: inline-flex;
    align-items: stretch;
    width: 100%;
    overflow: hidden;
    pointer-events: auto;
    cursor: default;
    white-space: nowrap;
    position: relative;
    background: var(--sys-color-cdt-base-container);
    font-size: inherit;
    font-family: inherit;
  }

  .crumbs-window {
    flex-grow: 2;
    overflow: hidden;
  }

  .crumbs-scroll-container {
    display: inline-flex;
    margin: 0;
    padding: 0;
  }

  .crumb {
    display: block;
    padding: 0 var(--sys-size-4);
    line-height: var(--sys-size-10);
    white-space: nowrap;
  }

  .overflow {
    padding: 0 var(--sys-size-3);
    font-weight: bold;
    display: block;
    border: none;
    flex-grow: 0;
    flex-shrink: 0;
    text-align: center;
    background-color: var(--sys-color-cdt-base-container);
    color: var(--sys-color-token-subtle);
    margin: var(--sys-size-1);
    outline: var(--sys-size-1) solid var(--sys-color-neutral-outline);
  }

  .overflow.hidden {
    display: none;
  }

  .overflow:disabled {
    opacity: 50%;
  }

  .overflow:focus {
    outline-color: var(--sys-color-primary);
  }

  .overflow:not(:disabled):hover {
    background-color: var(--sys-color-state-hover-on-subtle);
    color: var(--sys-color-on-surface);
  }

  .crumb-link {
    text-decoration: none;
    color: inherit;
  }

  .crumb:hover {
    background: var(--sys-color-state-hover-on-subtle);
  }

  .crumb.selected {
    background: var(--sys-color-tonal-container);
  }

  /* The global \\':focus { outline-style: none }\\' reset applies in light DOM, so restore a keyboard focus ring. */
  .crumb-link:focus-visible {
    outline: var(--sys-color-primary) auto var(--sys-size-1);
  }
}

/*# sourceURL=${import.meta.resolve("./elementsBreadcrumbs.css")} */`;

// ../../front_end/panels/elements/components/ElementsBreadcrumbsUtils.ts
var ElementsBreadcrumbsUtils_exports = {};
__export(ElementsBreadcrumbsUtils_exports, {
  crumbsToRender: () => crumbsToRender,
  determineElementTitle: () => determineElementTitle
});
import * as i18n9 from "../../../core/i18n/i18n.js";
var UIStrings5 = {
  /**
   * @description Text in elements breadcrumbs of the Elements panel. Indicates that an HTML element
   * is a text node, meaning it contains text only and no other HTML elements.
   */
  text: "(text)"
};
var str_5 = i18n9.i18n.registerUIStrings("panels/elements/components/ElementsBreadcrumbsUtils.ts", UIStrings5);
var i18nString5 = i18n9.i18n.getLocalizedString.bind(void 0, str_5);
var crumbsToRender = (crumbs, selectedNode) => {
  if (!selectedNode) {
    return [];
  }
  return crumbs.filter((crumb) => {
    return crumb.nodeType() !== Node.DOCUMENT_NODE;
  }).map((crumb) => {
    return {
      title: determineElementTitle(crumb),
      selected: crumb.id === selectedNode.id,
      node: crumb
    };
  }).reverse();
};
var makeCrumbTitle = (main, extras = {}) => {
  return {
    main,
    extras
  };
};
var determineElementTitle = (domNode) => {
  const nodeType = domNode.nodeType();
  switch (nodeType) {
    case Node.ELEMENT_NODE: {
      const pseudoType = domNode.pseudoType();
      if (pseudoType) {
        return makeCrumbTitle("::" + pseudoType);
      }
      const crumbTitle = makeCrumbTitle(domNode.nodeNameInCorrectCase());
      const id = domNode.getAttribute("id");
      if (id) {
        crumbTitle.extras.id = id;
      }
      const classAttribute = domNode.getAttribute("class");
      if (classAttribute) {
        const classes = new Set(classAttribute.split(/\s+/));
        crumbTitle.extras.classes = Array.from(classes);
      }
      return crumbTitle;
    }
    case Node.TEXT_NODE:
      return makeCrumbTitle(i18nString5(UIStrings5.text));
    case Node.COMMENT_NODE:
      return makeCrumbTitle("<!-->");
    case Node.DOCUMENT_TYPE_NODE:
      return makeCrumbTitle("<!doctype>");
    case Node.DOCUMENT_FRAGMENT_NODE:
      return makeCrumbTitle(domNode.shadowRootType() ? "#shadow-root" : domNode.nodeNameInCorrectCase());
    default:
      return makeCrumbTitle(domNode.nodeNameInCorrectCase());
  }
};

// ../../front_end/panels/elements/components/ElementsBreadcrumbs.ts
var { classMap: classMap4 } = Directives4;
var UIStrings6 = {
  /**
   * @description Accessible name for DOM tree breadcrumb navigation.
   */
  breadcrumbs: "DOM tree breadcrumbs",
  /**
   * @description A label/tooltip for a button that scrolls the breadcrumbs bar to the left to show more entries.
   */
  scrollLeft: "Scroll left",
  /**
   * @description A label/tooltip for a button that scrolls the breadcrumbs bar to the right to show more entries.
   */
  scrollRight: "Scroll right"
};
var str_6 = i18n11.i18n.registerUIStrings("panels/elements/components/ElementsBreadcrumbs.ts", UIStrings6);
var i18nString6 = i18n11.i18n.getLocalizedString.bind(void 0, str_6);
var NodeSelectedEvent = class _NodeSelectedEvent extends Event {
  static eventName = "breadcrumbsnodeselected";
  node;
  constructor(node) {
    super(_NodeSelectedEvent.eventName, {});
    this.node = node;
  }
};
function measureViewport(crumbsWindow) {
  const content = crumbsWindow.querySelector(".crumbs-scroll-container");
  if (!content) {
    return null;
  }
  return {
    windowWidth: crumbsWindow.clientWidth,
    contentWidth: content.clientWidth,
    scrollLeft: crumbsWindow.scrollLeft
  };
}
function renderOverflowButton(direction, disabled, overflowing, target) {
  const tooltipString = direction === "left" ? i18nString6(UIStrings6.scrollLeft) : i18nString6(UIStrings6.scrollRight);
  const onClick = () => {
    const crumbsWindow = target.querySelector(".crumbs-window");
    if (!crumbsWindow) {
      return;
    }
    const amount = crumbsWindow.clientWidth / 2;
    crumbsWindow.scrollBy({ left: direction === "left" ? -amount : amount, behavior: "smooth" });
  };
  return html9`
    <button
      class=${classMap4({ overflow: true, [direction]: true, hidden: !overflowing })}
      @click=${onClick}
      ?disabled=${disabled}
      aria-label=${tooltipString}
      title=${tooltipString}>
      <devtools-icon name=${"triangle-" + direction} style="width: var(--sys-size-6); height: 10px;">
      </devtools-icon>
    </button>
  `;
}
var DEFAULT_VIEW8 = (input, _output, target) => {
  render8(html9`
    <style>${elementsBreadcrumbs_css_default}</style>
    <nav class="crumbs" aria-label=${i18nString6(UIStrings6.breadcrumbs)} jslog=${VisualLogging6.elementsBreadcrumbs()}>
      ${renderOverflowButton("left", !input.canScrollLeft, input.overflowing, target)}

      <div class="crumbs-window"
        @scroll=${(event) => {
    const viewport2 = event.currentTarget instanceof Element && measureViewport(event.currentTarget);
    if (viewport2) {
      input.onViewportChange(viewport2);
    }
  }}>
        <ul class="crumbs-scroll-container">
          ${input.crumbs.map((crumb) => {
    return html9`
              <li class=${classMap4({ crumb: true, selected: crumb.selected })}
                data-node-id=${crumb.node.id}
                data-crumb="true"
              >
                <a href="#" draggable=false class="crumb-link"
                  jslog=${VisualLogging6.item().track({ click: true, resize: true })}
                  @click=${(event) => {
      event.preventDefault();
      input.onCrumbClick(crumb.node);
    }}
                  @mousemove=${() => input.onCrumbMouseMove(crumb.node)}
                  @mouseleave=${input.onCrumbMouseLeave}
                  @focus=${() => input.onCrumbFocus(crumb.node)}
                  @blur=${input.onCrumbBlur}
                >
                  <devtools-node-text data-node-title=${crumb.title.main} .data=${{
      nodeTitle: crumb.title.main,
      nodeId: crumb.title.extras.id,
      nodeClasses: crumb.title.extras.classes
    }}>
                  </devtools-node-text>
                </a>
              </li>`;
  })}
        </ul>
      </div>
      ${renderOverflowButton("right", !input.canScrollRight, input.overflowing, target)}
    </nav>
  `, target, { container: { classes: ["elements-breadcrumbs"] } });
  const crumbsWindow = target.querySelector(".crumbs-window");
  if (!crumbsWindow) {
    return;
  }
  if (input.scrollSelectedCrumbIntoView) {
    target.querySelector(".crumb.selected")?.scrollIntoView({
      // Jump straight to the selected crumb; smooth scrolling is only for the overflow buttons.
      behavior: "auto",
      // Only scroll the crumbs horizontally; never scroll ancestors vertically.
      block: "nearest",
      inline: "nearest"
    });
  }
  const viewport = measureViewport(crumbsWindow);
  if (viewport) {
    input.onViewportChange(viewport);
  }
};
var ElementsBreadcrumbs = class extends UI8.Widget.Widget {
  #view;
  #selectedDOMNode = null;
  #overflowing = false;
  #canScrollLeft = false;
  #canScrollRight = false;
  // Only auto-scroll when the selection changes or the crumbs start to overflow,
  // so that DOM tree updates never override a manual scroll by the user.
  #scrollSelectedCrumbIntoView = false;
  constructor(element, view = DEFAULT_VIEW8) {
    super(element);
    this.#view = view;
  }
  /**
   * The crumbs are derived from the selected node and its ancestors. Call
   * `requestUpdate()` to re-render them when the DOM tree changes while the
   * selection stays the same.
   */
  set selectedNode(selectedNode) {
    if (this.#selectedDOMNode === selectedNode) {
      return;
    }
    this.#selectedDOMNode = selectedNode;
    this.#scrollSelectedCrumbIntoView = true;
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.#scrollSelectedCrumbIntoView = true;
    this.requestUpdate();
  }
  onResize() {
    this.requestUpdate();
  }
  #onCrumbClick(node) {
    this.element.dispatchEvent(new NodeSelectedEvent(node));
  }
  #onCrumbMouseMove(node) {
    node.highlight();
  }
  #onCrumbMouseLeave() {
    SDK3.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK3.TargetManager.TargetManager.instance());
  }
  #onCrumbFocus(node) {
    node.highlight();
  }
  #onCrumbBlur() {
    SDK3.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK3.TargetManager.TargetManager.instance());
  }
  #onViewportChange({ windowWidth, contentWidth, scrollLeft }) {
    const overflowing = contentWidth > windowWidth;
    const maxScrollLeft = contentWidth - windowWidth;
    const canScrollLeft = overflowing && scrollLeft > 0;
    const canScrollRight = overflowing && Math.ceil(scrollLeft) < maxScrollLeft;
    if (overflowing === this.#overflowing && canScrollLeft === this.#canScrollLeft && canScrollRight === this.#canScrollRight) {
      return;
    }
    if (overflowing && !this.#overflowing) {
      this.#scrollSelectedCrumbIntoView = true;
    }
    this.#overflowing = overflowing;
    this.#canScrollLeft = canScrollLeft;
    this.#canScrollRight = canScrollRight;
    this.requestUpdate();
  }
  performUpdate() {
    const nodes = [];
    for (let node = this.#selectedDOMNode; node; node = node.parentNode) {
      nodes.push(node);
    }
    const input = {
      crumbs: crumbsToRender(nodes, this.#selectedDOMNode),
      overflowing: this.#overflowing,
      canScrollLeft: this.#canScrollLeft,
      canScrollRight: this.#canScrollRight,
      scrollSelectedCrumbIntoView: this.#scrollSelectedCrumbIntoView,
      onCrumbClick: (node) => this.#onCrumbClick(node),
      onCrumbMouseMove: (node) => this.#onCrumbMouseMove(node),
      onCrumbMouseLeave: () => this.#onCrumbMouseLeave(),
      onCrumbFocus: (node) => this.#onCrumbFocus(node),
      onCrumbBlur: () => this.#onCrumbBlur(),
      onViewportChange: (viewport) => this.#onViewportChange(viewport)
    };
    this.#scrollSelectedCrumbIntoView = false;
    this.#view(input, void 0, this.contentElement);
  }
};

// ../../front_end/panels/elements/components/QueryContainer.ts
var QueryContainer_exports = {};
__export(QueryContainer_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW9,
  QueriedSizeRequestedEvent: () => QueriedSizeRequestedEvent,
  QueryContainer: () => QueryContainer
});
import "../../../ui/kit/kit.js";
import "../../../ui/components/node_text/node_text.js";
import * as SDK4 from "../../../core/sdk/sdk.js";
import * as UI9 from "../../../ui/legacy/legacy.js";
import * as Lit4 from "../../../ui/lit/lit.js";
import * as VisualLogging7 from "../../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/elements/components/queryContainer.css.js
var queryContainer_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .container-link {
    display: inline-block;
    color: var(--sys-color-state-disabled);
  }

  .container-link:hover {
    color: var(--sys-color-primary);
  }

  .queried-size-details {
    color: var(--sys-color-on-surface);
  }

  .axis-icon {
    margin-left: 0.4em;
    width: var(--sys-size-8);
    height: var(--sys-size-6);
    vertical-align: text-top;
  }

  .axis-icon.hidden {
    display: none;
  }

  .axis-icon.vertical {
    transform: rotate(90deg);
  }
}

/*# sourceURL=${import.meta.resolve("./queryContainer.css")} */`;

// ../../front_end/panels/elements/components/QueryContainer.ts
var { render: render9, html: html10 } = Lit4;
var { PhysicalAxis, QueryAxis } = SDK4.CSSContainerQuery;
var QueriedSizeRequestedEvent = class _QueriedSizeRequestedEvent extends Event {
  static eventName = "queriedsizerequested";
  constructor() {
    super(_QueriedSizeRequestedEvent.eventName, {});
  }
};
var DEFAULT_VIEW9 = (input, _output, target) => {
  const renderQueriedSizeDetails = () => {
    if (!input.queriedSizeDetails || input.queriedSizeDetails.queryAxis === QueryAxis.NONE) {
      return Lit4.nothing;
    }
    const areBothAxesQueried = input.queriedSizeDetails.queryAxis === QueryAxis.BOTH;
    const axisIconClasses = Lit4.Directives.classMap({
      "axis-icon": true,
      hidden: areBothAxesQueried,
      vertical: input.queriedSizeDetails.physicalAxis === PhysicalAxis.VERTICAL
    });
    return html10`
      <span class="queried-size-details">
        (${input.queriedSizeDetails.queryAxis}
        <devtools-icon
          class=${axisIconClasses} name="width"></devtools-icon>
        ) ${areBothAxesQueried && input.queriedSizeDetails.width ? " width: " : Lit4.nothing}
        ${input.queriedSizeDetails.width || Lit4.nothing}
        ${areBothAxesQueried && input.queriedSizeDetails.height ? " height: " : Lit4.nothing}
        ${input.queriedSizeDetails.height || Lit4.nothing}
      </span>
    `;
  };
  render9(html10`
    <style>${queryContainer_css_default}</style>
    \u2192
    <a href="#" draggable=false class="container-link"
       jslog=${VisualLogging7.cssRuleHeader("container-query").track({ click: true })}
       @click=${(event) => {
    event.preventDefault();
    input.onContainerLinkClick?.();
  }}
       @mouseenter=${input.onContainerLinkMouseEnter}
       @mouseleave=${input.onContainerLinkMouseLeave}>
      <devtools-node-text data-node-title=${input.nodeTitle} .data=${{
    nodeTitle: input.nodeTitle,
    nodeId: input.idToDisplay,
    nodeClasses: input.classesToDisplay
  }}>
      </devtools-node-text>
    </a>
    ${input.isContainerLinkHovered ? renderQueriedSizeDetails() : Lit4.nothing}
  `, target);
};
var QueryContainer = class extends UI9.Widget.Widget {
  #view;
  #queryName;
  #container;
  #onContainerLinkClick;
  #isContainerLinkHovered = false;
  #queriedSizeDetails;
  constructor(element, view = DEFAULT_VIEW9) {
    super(element);
    this.#view = view;
  }
  set data(data) {
    this.#queryName = data.queryName;
    this.#container = data.container;
    this.#onContainerLinkClick = data.onContainerLinkClick;
    this.performUpdate();
  }
  updateContainerQueriedSizeDetails(details) {
    this.#queriedSizeDetails = details;
    this.performUpdate();
  }
  wasShown() {
    super.wasShown();
    this.performUpdate();
  }
  #onContainerLinkMouseEnter = () => {
    this.#container?.highlight("container-outline");
    this.#isContainerLinkHovered = true;
    this.dispatchDOMEvent(new QueriedSizeRequestedEvent());
  };
  #onContainerLinkMouseLeave = () => {
    SDK4.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK4.TargetManager.TargetManager.instance());
    this.#isContainerLinkHovered = false;
    this.performUpdate();
  };
  performUpdate() {
    if (!this.#container) {
      return;
    }
    let idToDisplay, classesToDisplay;
    if (!this.#queryName) {
      idToDisplay = this.#container.getAttribute("id");
      classesToDisplay = this.#container.getAttribute("class")?.split(/\s+/).filter(Boolean);
    }
    const nodeTitle = this.#queryName || this.#container.nodeNameInCorrectCase();
    this.#view(
      {
        nodeTitle,
        idToDisplay,
        classesToDisplay,
        onContainerLinkClick: this.#onContainerLinkClick,
        onContainerLinkMouseEnter: this.#onContainerLinkMouseEnter,
        onContainerLinkMouseLeave: this.#onContainerLinkMouseLeave,
        isContainerLinkHovered: this.#isContainerLinkHovered,
        queriedSizeDetails: this.#queriedSizeDetails
      },
      void 0,
      this.contentElement
    );
  }
};

// ../../front_end/panels/elements/components/StylePropertyEditor.ts
var StylePropertyEditor_exports = {};
__export(StylePropertyEditor_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW10,
  FlexboxEditableProperties: () => FlexboxEditableProperties,
  FlexboxEditor: () => FlexboxEditor,
  GridEditableProperties: () => GridEditableProperties,
  GridEditor: () => GridEditor,
  GridLanesEditableProperties: () => GridLanesEditableProperties,
  GridLanesEditor: () => GridLanesEditor,
  PropertyDeselectedEvent: () => PropertyDeselectedEvent,
  PropertySelectedEvent: () => PropertySelectedEvent,
  StylePropertyEditor: () => StylePropertyEditor
});
import "../../../ui/kit/kit.js";
import * as i18n13 from "../../../core/i18n/i18n.js";
import * as UI10 from "../../../ui/legacy/legacy.js";
import { Directives as Directives6, html as html11, render as render10 } from "../../../ui/lit/lit.js";
import * as VisualLogging8 from "../../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/elements/components/stylePropertyEditor.css.js
var stylePropertyEditor_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .container {
    min-width: var(--sys-size-24);
  }

  .row {
    padding: 0;
    color: var(--sys-color-on-surface);
    padding-bottom: var(--sys-size-8);
  }

  .row:last-child {
    padding-bottom: 0;
  }

  .property {
    padding-bottom: var(--sys-size-3);
    white-space: nowrap;
  }

  .property-name {
    color: var(--sys-color-token-property-special);
  }

  .property-value {
    color: var(--sys-color-on-surface);
  }

  .property-value.not-authored {
    color: var(--sys-color-state-disabled);
  }

  .buttons {
    display: flex;
    flex-direction: row;
  }

  .buttons > :first-child {
    border-radius: var(--sys-shape-corner-extra-small) 0 0 var(--sys-shape-corner-extra-small);
  }

  .buttons > :last-child {
    border-radius: 0 var(--sys-shape-corner-extra-small) var(--sys-shape-corner-extra-small) 0;
  }

  .button {
    border: var(--sys-size-1) solid var(--sys-color-neutral-outline);
    background-color: var(--sys-color-cdt-base-container);
    width: var(--sys-size-11);
    height: var(--sys-size-11);
    min-width: var(--sys-size-11);
    min-height: var(--sys-size-11);
    padding: 0;
    margin: 0;
    display: flex;
    justify-content: center;
    align-items: center;
    cursor: pointer;
  }


  .button devtools-icon {
    color: var(--icon-default);
  }

  .button:hover devtools-icon {
    color: var(--icon-default-hover);
  }

  .button.selected devtools-icon {
    color: var(--icon-toggled);
  }
}


/*# sourceURL=${import.meta.resolve("./stylePropertyEditor.css")} */`;

// ../../front_end/panels/elements/components/StylePropertyEditor.ts
var UIStrings7 = {
  /**
   * @description Title of the button that selects a flex property.
   * @example {flex-direction} propertyName
   * @example {column} propertyValue
   */
  selectButton: "Add {propertyName}: {propertyValue}",
  /**
   * @description Title of the button that deselects a flex property.
   * @example {flex-direction} propertyName
   * @example {row} propertyValue
   */
  deselectButton: "Remove {propertyName}: {propertyValue}",
  /**
   * @description Label for the dense checkbox in the grid-auto-flow editor.
   */
  denseLabel: "Dense"
};
var str_7 = i18n13.i18n.registerUIStrings("panels/elements/components/StylePropertyEditor.ts", UIStrings7);
var i18nString7 = i18n13.i18n.getLocalizedString.bind(void 0, str_7);
var { classMap: classMap5 } = Directives6;
var PropertySelectedEvent = class _PropertySelectedEvent extends Event {
  static eventName = "propertyselected";
  data;
  constructor(name, value) {
    super(_PropertySelectedEvent.eventName, {});
    this.data = { name, value };
  }
};
var PropertyDeselectedEvent = class _PropertyDeselectedEvent extends Event {
  static eventName = "propertydeselected";
  data;
  constructor(name, value) {
    super(_PropertyDeselectedEvent.eventName, {});
    this.data = { name, value };
  }
};
function renderButton(input, propertyValue, propertyName, selected = false) {
  const query = `${propertyName}: ${propertyValue}`;
  const iconInfo = input.findIcon(query);
  if (!iconInfo) {
    throw new Error(`Icon for ${query} is not found`);
  }
  const transform = `transform: rotate(${iconInfo.rotate}deg) scale(${iconInfo.scaleX}, ${iconInfo.scaleY})`;
  const classes = classMap5({
    button: true,
    selected
  });
  const values = { propertyName, propertyValue };
  const title = selected ? i18nString7(UIStrings7.deselectButton, values) : i18nString7(UIStrings7.selectButton, values);
  return html11`
    <button title=${title}
            class=${classes}
            jslog=${VisualLogging8.item().track({ click: true, resize: true }).context(`${propertyName}-${propertyValue}`)}
            @click=${() => input.onButtonClick(propertyName, propertyValue, selected)}>
      <devtools-icon style=${transform} name=${iconInfo.iconName}>
      </devtools-icon>
    </button>
  `;
}
function renderGridAutoFlowProperty(input, prop, shownValue, classes) {
  const authoredValue = input.authoredProperties.get(prop.propertyName);
  const isDense = authoredValue === "dense" || authoredValue === "row dense" || authoredValue === "column dense";
  const isRow = authoredValue === "row" || authoredValue === "row dense";
  const isColumn = authoredValue === "column" || authoredValue === "column dense";
  return html11`<div class="row">
    <div class="property">
      <span class="property-name">${prop.propertyName}</span>: <span class=${classes}>${shownValue}</span>
    </div>
    <div class="buttons">
      ${renderButton(input, "row", prop.propertyName, isRow)}
      ${renderButton(input, "column", prop.propertyName, isColumn)}
      <devtools-checkbox
        .checked=${isDense}
        @change=${(e) => input.onDenseCheckboxChange(e.target.checked, isRow, isColumn)}
      >
        ${i18nString7(UIStrings7.denseLabel)}
      </devtools-checkbox>
    </div>
  </div>`;
}
function renderProperty(input, prop) {
  const authoredValue = input.authoredProperties.get(prop.propertyName);
  const notAuthored = !authoredValue;
  const shownValue = authoredValue || input.computedProperties.get(prop.propertyName);
  const classes = classMap5({
    "property-value": true,
    "not-authored": notAuthored
  });
  if (prop.propertyName === "grid-auto-flow") {
    return renderGridAutoFlowProperty(input, prop, shownValue, classes);
  }
  return html11`<div class="row">
    <div class="property">
      <span class="property-name">${prop.propertyName}</span>: <span class=${classes}>${shownValue}</span>
    </div>
    <div class="buttons">
      ${prop.propertyValues.map((value) => renderButton(input, value, prop.propertyName, value === authoredValue))}
    </div>
  </div>`;
}
var DEFAULT_VIEW10 = (input, _output, target) => {
  render10(html11`
    <style>${stylePropertyEditor_css_default}</style>
    <div class="container">
      ${input.editableProperties.map((prop) => renderProperty(input, prop))}
    </div>
  `, target, { container: { classes: input.containerClass ? [input.containerClass] : [] } });
};
var StylePropertyEditor = class extends UI10.Widget.VBox {
  static get editableProperties() {
    return [];
  }
  containerClass = "";
  #view;
  #authoredProperties = /* @__PURE__ */ new Map();
  #computedProperties = /* @__PURE__ */ new Map();
  constructor(element, view = DEFAULT_VIEW10) {
    super(element);
    this.#view = view;
  }
  getEditableProperties() {
    return this.constructor.editableProperties;
  }
  get authoredProperties() {
    return this.#authoredProperties;
  }
  set authoredProperties(authoredProperties) {
    if (this.#authoredProperties === authoredProperties) {
      return;
    }
    this.#authoredProperties = authoredProperties;
    this.requestUpdate();
  }
  get computedProperties() {
    return this.#computedProperties;
  }
  set computedProperties(computedProperties) {
    if (this.#computedProperties === computedProperties) {
      return;
    }
    this.#computedProperties = computedProperties;
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  performUpdate() {
    const viewInput = {
      authoredProperties: this.#authoredProperties,
      computedProperties: this.#computedProperties,
      editableProperties: this.getEditableProperties(),
      containerClass: this.containerClass,
      findIcon: (query) => this.findIcon(query, this.#computedProperties),
      onButtonClick: this.#onButtonClick.bind(this),
      onDenseCheckboxChange: this.#onDenseCheckboxChange.bind(this)
    };
    this.#view(viewInput, void 0, this.contentElement);
  }
  #onDenseCheckboxChange(checked, isRow, isColumn) {
    const propertyName = "grid-auto-flow";
    const currentValue = this.#authoredProperties.get(propertyName);
    let newValue = "";
    if (isRow) {
      newValue = checked ? "row dense" : "row";
    } else if (isColumn) {
      newValue = checked ? "column dense" : "column";
    } else {
      newValue = checked ? "dense" : "";
    }
    if (currentValue) {
      this.element.dispatchEvent(new PropertyDeselectedEvent(propertyName, currentValue));
    }
    if (newValue) {
      this.element.dispatchEvent(new PropertySelectedEvent(propertyName, newValue));
    }
  }
  #onButtonClick(propertyName, propertyValue, selected) {
    if (propertyName === "grid-auto-flow") {
      const currentValue = this.#authoredProperties.get(propertyName);
      const isDense = currentValue?.includes("dense") || false;
      if (selected) {
        const newValue = isDense ? "dense" : "";
        if (currentValue) {
          this.element.dispatchEvent(new PropertyDeselectedEvent(propertyName, currentValue));
        }
        if (newValue) {
          this.element.dispatchEvent(new PropertySelectedEvent(propertyName, newValue));
        }
      } else {
        const newValue = isDense ? `${propertyValue} dense` : propertyValue;
        if (currentValue) {
          this.element.dispatchEvent(new PropertyDeselectedEvent(propertyName, currentValue));
        }
        this.element.dispatchEvent(new PropertySelectedEvent(propertyName, newValue));
      }
    } else if (selected) {
      this.element.dispatchEvent(new PropertyDeselectedEvent(propertyName, propertyValue));
    } else {
      this.element.dispatchEvent(new PropertySelectedEvent(propertyName, propertyValue));
    }
  }
  findIcon(_query, _computedProperties) {
    return null;
  }
};
var FlexboxEditor = class extends StylePropertyEditor {
  static get editableProperties() {
    return FlexboxEditableProperties;
  }
  containerClass = "flexbox-editor";
  findIcon(query, computedProperties) {
    return findFlexContainerIcon(query, computedProperties);
  }
};
var GridEditor = class extends StylePropertyEditor {
  static get editableProperties() {
    return GridEditableProperties;
  }
  containerClass = "grid-editor";
  findIcon(query, computedProperties) {
    return findGridContainerIcon(query, computedProperties);
  }
};
var GridLanesEditor = class extends StylePropertyEditor {
  static get editableProperties() {
    return GridLanesEditableProperties;
  }
  containerClass = "grid-lanes-editor";
  findIcon(query, computedProperties) {
    return findGridContainerIcon(query, computedProperties);
  }
};
var FlexboxEditableProperties = [
  {
    propertyName: "flex-direction",
    propertyValues: [
      "row",
      "column",
      "row-reverse",
      "column-reverse"
    ]
  },
  {
    propertyName: "flex-wrap",
    propertyValues: [
      "nowrap",
      "wrap",
      "wrap-reverse"
    ]
  },
  {
    propertyName: "align-content",
    propertyValues: [
      "center",
      "flex-start",
      "flex-end",
      "space-around",
      "space-between",
      "stretch"
    ]
  },
  {
    propertyName: "justify-content",
    propertyValues: [
      "center",
      "flex-start",
      "flex-end",
      "space-between",
      "space-around",
      "space-evenly"
    ]
  },
  {
    propertyName: "align-items",
    propertyValues: [
      "center",
      "flex-start",
      "flex-end",
      "stretch",
      "baseline"
    ]
  }
];
var GridEditableProperties = [
  {
    propertyName: "grid-auto-flow",
    propertyValues: [
      "row",
      "column"
    ]
  },
  {
    propertyName: "align-content",
    propertyValues: [
      "center",
      "start",
      "end",
      "space-between",
      "space-around",
      "space-evenly",
      "stretch"
    ]
  },
  {
    propertyName: "justify-content",
    propertyValues: [
      "center",
      "start",
      "end",
      "space-between",
      "space-around",
      "space-evenly",
      "stretch"
    ]
  },
  {
    propertyName: "align-items",
    propertyValues: [
      "center",
      "start",
      "end",
      "stretch",
      "baseline"
    ]
  },
  {
    propertyName: "justify-items",
    propertyValues: [
      "center",
      "start",
      "end",
      "stretch"
    ]
  }
];
var GridLanesEditableProperties = [
  {
    propertyName: "align-content",
    propertyValues: [
      "center",
      "start",
      "end",
      "space-between",
      "space-around",
      "space-evenly",
      "stretch"
    ]
  },
  {
    propertyName: "justify-content",
    propertyValues: [
      "center",
      "start",
      "end",
      "space-between",
      "space-around",
      "space-evenly",
      "stretch"
    ]
  },
  {
    propertyName: "align-items",
    propertyValues: [
      "center",
      "start",
      "end",
      "stretch"
    ]
  },
  {
    propertyName: "justify-items",
    propertyValues: [
      "center",
      "start",
      "end",
      "stretch"
    ]
  }
];
export {
  AccessibilityTreeNode_exports as AccessibilityTreeNode,
  AdornerManager_exports as AdornerManager,
  CSSHintDetailsView_exports as CSSHintDetailsView,
  CSSPropertyDocsView_exports as CSSPropertyDocsView,
  CSSPropertyIconResolver_exports as CSSPropertyIconResolver,
  CSSQuery_exports as CSSQuery,
  CSSVariableValueView_exports as CSSVariableValueView,
  ComputedStyleProperty_exports as ComputedStyleProperty,
  ComputedStyleTrace_exports as ComputedStyleTrace,
  ElementsBreadcrumbs_exports as ElementsBreadcrumbs,
  ElementsBreadcrumbsUtils_exports as ElementsBreadcrumbsUtils,
  LinkSwatch_exports as LinkSwatch,
  QueryContainer_exports as QueryContainer,
  StylePropertyEditor_exports as StylePropertyEditor
};
//# sourceMappingURL=components.js.map
