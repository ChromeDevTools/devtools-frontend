var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/panels/network/BinaryResourceView.ts
var BinaryResourceView_exports = {};
__export(BinaryResourceView_exports, {
  BinaryResourceView: () => BinaryResourceView,
  BinaryViewObject: () => BinaryViewObject,
  DEFAULT_VIEW: () => DEFAULT_VIEW
});
import "../../ui/legacy/legacy.js";
import * as Common from "../../core/common/common.js";
import * as Host from "../../core/host/host.js";
import * as i18n from "../../core/i18n/i18n.js";
import * as TextUtils from "../../core/text_utils/text_utils.js";
import * as Buttons from "../../ui/components/buttons/buttons.js";
import * as SourceFrame from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI from "../../ui/legacy/legacy.js";
import { Directives, html, nothing, render } from "../../ui/lit/lit.js";
import * as VisualLogging from "../../ui/visual_logging/visual_logging.js";
import * as LinearMemoryInspectorComponents from "../linear_memory_inspector/components/components.js";

// gen/front_end/panels/network/binaryResourceView.css.js
var binaryResourceView_css_default = `/*
 * Copyright 2019 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .binary-view-copied-text {
    opacity: 100%;
  }

  .binary-view-copied-text.fadeout {
    opacity: 0%;
    transition: opacity 1s;
  }
}

/*# sourceURL=${import.meta.resolve("./binaryResourceView.css")} */`;

// ../../front_end/panels/network/BinaryResourceView.ts
var { widget } = UI.Widget;
var { classMap } = Directives;
var UIStrings = {
  /**
   * @description Text in binary resource view of the Network panel. Shown to the user as a status
   * message after the current text has been copied to the clipboard. Base64 is a format for encoding
   * data.
   */
  copiedAsBase: "Copied as `Base64`",
  /**
   * @description Option label in binary resource view of the Network panel to view data in hexadecimal (Hex) format.
   */
  hexViewer: "`Hex` viewer",
  /**
   * @description Status message in binary resource view of the Network panel after copying text in hexadecimal (Hex) format. Hex is short for hexadecimal.
   */
  copiedAsHex: "Copied as `Hex`",
  /**
   * @description Text in binary resource view of the Network panel. Shown to the user as a status
   * message after the current text has been copied to the clipboard. UTF-8 is a format for encoding data.
   */
  copiedAsUtf: "Copied as `UTF-8`",
  /**
   * @description Screen reader label for a select box that chooses how to display binary data in the Network panel.
   */
  binaryViewType: "Binary view type",
  /**
   * @description Tooltip text that appears when hovering over the largeicon copy button in the binary resource view of the Network panel.
   */
  copyToClipboard: "Copy to clipboard",
  /**
   * @description A context menu command in the binary resource view of the Network panel, for
   * copying to the clipboard. Base64 is a format for encoding data.
   */
  copyAsBase: "Copy as `Base64`",
  /**
   * @description A context menu command in the binary resource view of the Network panel, for copying
   * to the clipboard in hexadecimal (Hex) format. Hex is short for hexadecimal.
   */
  copyAsHex: "Copy as `Hex`",
  /**
   * @description A context menu command in the binary resource view of the Network panel, for copying
   * to the clipboard. UTF-8 is a format for encoding data.
   */
  copyAsUtf: "Copy as `UTF-8`"
};
var str_ = i18n.i18n.registerUIStrings("panels/network/BinaryResourceView.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
var DEFAULT_VIEW = (input, output, target) => {
  render(html`
    <style>${binaryResourceView_css_default}</style>
    <div class="vbox flex-auto">
      ${input.binaryViewObjects.map(
    (obj) => obj.type !== input.binaryViewType ? nothing : obj.type === "hex" ? html`
          ${widget(LinearMemoryInspectorComponents.LinearMemoryInspector.LinearMemoryInspector, {
      memory: input.memory.length > 0 ? input.memory : new Uint8Array([0]),
      address: input.address,
      memoryOffset: 0,
      outerMemoryLength: input.memory.length > 0 ? input.memory.length : 1,
      hideValueInspector: true,
      onAddressChanged: input.onAddressChanged
    })}
        ` : html`
          <devtools-widget
            class="widget vbox flex-auto"
            ${widget((e) => {
      const factory = new SourceFrame.BinaryResourceViewFactory.BinaryResourceViewFactory(
        input.content,
        input.contentUrl,
        input.resourceType
      );
      let view;
      switch (obj.type) {
        case "base64":
          view = factory.createBase64View(e);
          break;
        case "utf8":
          view = factory.createUtf8View(e);
          break;
        default:
          throw new Error("Unsupported view type");
      }
      view.setPositionPercentage(input.activePositionPercentage);
      output.activeView = view;
      return view;
    })}>
          </devtools-widget>
        `
  )}
      <devtools-toolbar class="binary-view-toolbar">
          <select class="toolbar-item" title=${i18nString(UIStrings.binaryViewType)}
              aria-label=${i18nString(UIStrings.binaryViewType)}
              @change=${input.binaryViewTypeChanged}>
            ${input.binaryViewObjects.map((viewObject) => html`
              <option value=${viewObject.type}
                  .selected=${viewObject.type === input.binaryViewType}
                  jslog=${VisualLogging.item(viewObject.type).track({ click: true })}>${viewObject.label}</option>
            `)}
          </select>
        <devtools-button class="toolbar-button toolbar-item" title=${i18nString(UIStrings.copyToClipboard)}
            @click=${input.copySelectedViewToClipboard}
            .data=${{
    variant: Buttons.Button.Variant.ICON,
    iconName: "copy",
    jslogContext: "copy"
  }}></devtools-button>
        <div class=${classMap({
    "toolbar-text": true,
    "binary-view-copied-text": true,
    fadeout: input.copiedTextFadeout
  })}>${input.copiedText}</div>
      </devtools-toolbar>
    </div>
  `, target);
};
var BinaryResourceView = class extends UI.Widget.VBox {
  #activePositionPercentage = 0;
  #binaryResourceViewFactory;
  #streamingContent;
  #contentUrl;
  #resourceType;
  #binaryViewObjects;
  #binaryViewTypeSetting;
  #memory = new Uint8Array();
  #address = 0;
  #copiedText = "";
  #copiedTextFadeout = false;
  #fadeoutTimeoutId = null;
  #view;
  #viewOutput = {};
  constructor(content, contentUrl, resourceType, element, view = DEFAULT_VIEW) {
    super(element);
    this.#view = view;
    this.#streamingContent = content;
    this.#contentUrl = contentUrl;
    this.#resourceType = resourceType;
    this.#binaryResourceViewFactory = new SourceFrame.BinaryResourceViewFactory.BinaryResourceViewFactory(content, contentUrl, resourceType);
    this.#binaryViewObjects = [
      new BinaryViewObject(
        "base64",
        i18n.i18n.lockedString("Base64"),
        i18nString(UIStrings.copiedAsBase),
        this.#binaryResourceViewFactory.base64.bind(this.#binaryResourceViewFactory)
      ),
      new BinaryViewObject(
        "hex",
        i18nString(UIStrings.hexViewer),
        i18nString(UIStrings.copiedAsHex),
        this.#binaryResourceViewFactory.hex.bind(this.#binaryResourceViewFactory)
      ),
      new BinaryViewObject(
        "utf8",
        i18n.i18n.lockedString("UTF-8"),
        i18nString(UIStrings.copiedAsUtf),
        this.#binaryResourceViewFactory.utf8.bind(this.#binaryResourceViewFactory)
      )
    ];
    this.#binaryViewTypeSetting = Common.Settings.Settings.instance().createSetting("binary-view-type", "hex");
  }
  wasShown() {
    super.wasShown();
    this.#updateMemoryFromContentData();
    this.#streamingContent.addEventListener(
      TextUtils.StreamingContentData.Events.CHUNK_ADDED,
      this.#updateMemoryFromContentData,
      this
    );
  }
  willHide() {
    super.willHide();
    this.#streamingContent.removeEventListener(
      TextUtils.StreamingContentData.Events.CHUNK_ADDED,
      this.#updateMemoryFromContentData,
      this
    );
  }
  #updateMemoryFromContentData() {
    this.#memory = Common.Base64.decode(this.#streamingContent.content().base64);
    this.#address = Math.min(this.#address, Math.max(0, this.#memory.length - 1));
    this.requestUpdate();
  }
  #onAddressChanged(address) {
    if (this.#address === address) {
      return;
    }
    this.#address = address;
    this.#activePositionPercentage = this.#memory.length === 0 ? 0 : this.#address / this.#memory.length;
    this.requestUpdate();
  }
  #getCurrentViewObject() {
    const filter = (obj) => obj.type === this.#binaryViewTypeSetting.get();
    const binaryViewObject = this.#binaryViewObjects.find(filter);
    console.assert(
      Boolean(binaryViewObject),
      `No binary view found for binary view type found in setting 'binary-view-type': ${this.#binaryViewTypeSetting.get()}`
    );
    return binaryViewObject || null;
  }
  copySelectedViewToClipboard() {
    const viewObject = this.#getCurrentViewObject();
    if (!viewObject) {
      return;
    }
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(viewObject.content());
    this.#copiedText = viewObject.copiedMessage;
    this.#copiedTextFadeout = false;
    if (this.#fadeoutTimeoutId) {
      clearTimeout(this.#fadeoutTimeoutId);
    }
    this.#fadeoutTimeoutId = window.setTimeout(() => {
      this.#fadeoutTimeoutId = null;
      this.#copiedTextFadeout = true;
      this.requestUpdate();
    }, 2e3);
    this.requestUpdate();
  }
  performUpdate() {
    if (this.#binaryViewTypeSetting.get() === "hex") {
      this.#viewOutput.activeView = void 0;
    }
    const viewInput = {
      activePositionPercentage: this.#activePositionPercentage,
      content: this.#streamingContent,
      contentUrl: this.#contentUrl,
      resourceType: this.#resourceType,
      memory: this.#memory,
      address: this.#address,
      binaryViewObjects: this.#binaryViewObjects,
      binaryViewType: this.#binaryViewTypeSetting.get(),
      copiedText: this.#copiedText,
      copiedTextFadeout: this.#copiedTextFadeout,
      onAddressChanged: this.#onAddressChanged.bind(this),
      binaryViewTypeChanged: this.binaryViewTypeChanged.bind(this),
      copySelectedViewToClipboard: this.copySelectedViewToClipboard.bind(this)
    };
    this.#view(viewInput, this.#viewOutput, this.contentElement);
  }
  binaryViewTypeChanged(event) {
    const newViewType = event.target.value;
    if (this.#binaryViewTypeSetting.get() === newViewType) {
      return;
    }
    if (this.#binaryViewTypeSetting.get() === "hex") {
      this.#activePositionPercentage = this.#memory.length === 0 ? 0 : this.#address / this.#memory.length;
    } else if (this.#viewOutput.activeView) {
      this.#activePositionPercentage = this.#viewOutput.activeView.getPositionPercentage();
    }
    if (newViewType === "hex") {
      this.#address = Math.min(
        Math.floor(this.#memory.length * this.#activePositionPercentage),
        Math.max(0, this.#memory.length - 1)
      );
    }
    this.#binaryViewTypeSetting.set(newViewType);
    this.requestUpdate();
  }
  addCopyToContextMenu(contextMenu, submenuItemText) {
    const copyMenu = contextMenu.clipboardSection().appendSubMenuItem(submenuItemText, false, "copy");
    const footerSection = copyMenu.footerSection();
    footerSection.appendItem(i18nString(UIStrings.copyAsBase), async () => {
      const content = this.#binaryResourceViewFactory.base64();
      Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(content);
    }, { jslogContext: "copy-as-base" });
    footerSection.appendItem(i18nString(UIStrings.copyAsHex), async () => {
      const content = await this.#binaryResourceViewFactory.hex();
      Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(content);
    }, { jslogContext: "copy-as-hex" });
    footerSection.appendItem(i18nString(UIStrings.copyAsUtf), async () => {
      const content = await this.#binaryResourceViewFactory.utf8();
      Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(content);
    }, { jslogContext: "copy-as-utf" });
  }
};
var BinaryViewObject = class {
  type;
  label;
  copiedMessage;
  content;
  constructor(type, label, copiedMessage, content) {
    this.type = type;
    this.label = label;
    this.copiedMessage = copiedMessage;
    this.content = content;
  }
};

// ../../front_end/panels/network/RequestConditionsDrawer.ts
var RequestConditionsDrawer_exports = {};
__export(RequestConditionsDrawer_exports, {
  AFFECTED_COUNT_DEFAULT_VIEW: () => AFFECTED_COUNT_DEFAULT_VIEW,
  ActionDelegate: () => ActionDelegate,
  AffectedCountWidget: () => AffectedCountWidget,
  AppliedConditionsRevealer: () => AppliedConditionsRevealer,
  DEFAULT_VIEW: () => DEFAULT_VIEW2,
  RequestConditionsDrawer: () => RequestConditionsDrawer
});
import "../../ui/components/lists/lists.js";
import "../../ui/components/tooltips/tooltips.js";
import "../../ui/legacy/legacy.js";
import * as Common2 from "../../core/common/common.js";
import * as i18n3 from "../../core/i18n/i18n.js";
import * as Platform from "../../core/platform/platform.js";
import * as SDK from "../../core/sdk/sdk.js";
import * as Logs from "../../models/logs/logs.js";
import * as Buttons2 from "../../ui/components/buttons/buttons.js";
import * as uiI18n from "../../ui/i18n/i18n.js";
import * as UI2 from "../../ui/legacy/legacy.js";
import { Directives as Directives2, html as html2, nothing as nothing2, render as render2 } from "../../ui/lit/lit.js";
import * as VisualLogging2 from "../../ui/visual_logging/visual_logging.js";
import * as MobileThrottling from "../mobile_throttling/mobile_throttling.js";
import * as PanelUtils from "../utils/utils.js";

// gen/front_end/panels/network/requestConditionsDrawer.css.js
var requestConditionsDrawer_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.list {
  border: none !important; /* stylelint-disable-line declaration-no-important */
  border-top: var(--sys-size-1) solid var(--sys-color-divider) !important; /* stylelint-disable-line declaration-no-important */
  display: flex;
  height: 100%;
}

.blocking-disabled {
  opacity: 80%;
}

.editor-container {
  padding: 0 var(--sys-size-3);
}

.blocked-urls {
  overflow: hidden auto;
}

.blocked-url {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex: auto;

  devtools-button {
    flex: none;
  }
}

.blocked-url-count {
  flex: none;
  padding-right: var(--sys-size-5);
}

.blocked-url-checkbox {
  margin-left: var(--sys-size-2);
  flex: none;
}

.blocked-url-label {
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
  flex: auto;
  padding: 0 var(--sys-size-3);
  cursor: text;

  --devtools-text-prompt-min-width: 6em;
}

.conditions-selector {
  width: max-content;
  flex: none;
  margin: var(--sys-size-3);
}

[disabled] {
  opacity: 50%;
}

/*# sourceURL=${import.meta.resolve("./requestConditionsDrawer.css")} */`;

// ../../front_end/panels/network/RequestConditionsDrawer.ts
var { ref, live, ifDefined } = Directives2;
var { widget: widget2 } = UI2.Widget;
var UIStrings2 = {
  /**
   * @description Text to enable blocking and throttling of network requests
   */
  enableBlockingAndThrottling: "Enable blocking and throttling",
  /**
   * @description Tooltip text for add button in request conditions tool of the Network panel.
   */
  addRule: "Add rule",
  /**
   * @description Accessible label for the button to add request blocking patterns in the request conditions tool.
   */
  addPatternLabel: "Add network request throttling or blocking pattern",
  /**
   * @description Text that shows in the request conditions panel if no pattern has yet been added.
   */
  noPattern: "Nothing throttled or blocked",
  /**
   * @description Text that shows in the request conditions panel if no pattern has yet been added.
   * @example {Learn more} PH1
   */
  noThrottlingOrBlockingPattern: `To throttle or block a network request, add a rule here manually or via the Network panel\u2019s context menu. {PH1}`,
  /**
   * @description Text in request conditions tool of the Network panel.
   * @example {4} PH1
   */
  dAffected: "{PH1} affected",
  /**
   * @description Tooltip text for pattern input in request conditions tool of the Network panel.
   */
  textEditPattern: "Text pattern to block or throttle matching requests; use URL Pattern syntax",
  /**
   * @description Error text for empty list widget input in Request Conditions tool
   */
  patternInputCannotBeEmpty: "Pattern input can\u2019t be empty",
  /**
   * @description Error text for duplicate list widget input in Request Conditions tool
   */
  patternAlreadyExists: "Pattern already exists",
  /**
   * @description Tooltip message when a pattern failed to parse as a URLPattern
   */
  patternFailedToParse: "This pattern failed to parse as a URLPattern",
  /**
   * @description Tooltip message when a pattern failed to parse as a URLPattern because it contains RegExp groups
   */
  patternFailedWithRegExpGroups: "RegExp groups aren\u2019t allowed",
  /**
   * @description Tooltip message when a pattern was converted to a URLPattern
   * @example {example.com} PH1
   */
  patternWasUpgraded: 'This pattern was upgraded from "{PH1}"',
  /**
   * @description Message to be announced for a when list item is removed from list widget
   */
  itemDeleted: "Item successfully deleted",
  /**
   * @description Message to be announced for a when list item is removed from list widget
   */
  learnMore: "Learn more",
  /**
   * @description Tooltip on a button moving an entry up
   * @example {*://example.com} PH1
   */
  increasePriority: "Move up {PH1}",
  /**
   * @description Tooltip on a button moving an entry down
   * @example {*://example.com} PH1
   */
  decreasePriority: "Move down {PH1}",
  /**
   * @description Tooltip on a checkbox togging the effects for a pattern
   * @example {*://example.com} PH1
   */
  enableThrottlingToggleLabel: "Throttle or block {PH1}",
  /**
   * @description Tooltip on a combobox selecting the request conditions
   */
  requestConditionsLabel: "Request conditions",
  /**
   * @description Aria announcement when a pattern was moved up
   */
  patternMovedUp: "URL pattern was moved up",
  /**
   * @description Aria announcemenet when a pattern was moved down
   */
  patternMovedDown: "URL pattern was moved down"
};
var str_2 = i18n3.i18n.registerUIStrings("panels/network/RequestConditionsDrawer.ts", UIStrings2);
var i18nString2 = i18n3.i18n.getLocalizedString.bind(void 0, str_2);
var REQUEST_CONDITIONS_EXPLANATION_URL = "https://developer.chrome.com/docs/devtools/request-conditions";
var { bindToAction } = UI2.UIUtils;
var DEFAULT_VIEW2 = (input, output, target) => {
  render2(
    // clang-format off
    html2`
    <style>${requestConditionsDrawer_css_default}</style>
    <devtools-toolbar jslog=${VisualLogging2.toolbar()}>
      <devtools-checkbox
        .checked=${input.enabled}
        @click=${input.toggleEnabled}
        .jslogContext=${"network.enable-request-blocking"}>
        ${i18nString2(UIStrings2.enableBlockingAndThrottling)}
      </devtools-checkbox>
      <div class="toolbar-divider"></div>
      <devtools-button ${bindToAction("network.add-network-request-blocking-pattern")}></devtools-button>
      <devtools-button ${bindToAction("network.remove-all-network-request-blocking-patterns")}></devtools-button>
    </devtools-toolbar>
    ${input.conditions.length === 0 ? html2`
    <div class="list">
      <div class=empty-state>
      <span class=empty-state-header>${i18nString2(UIStrings2.noPattern)}</span>
      <div class=empty-state-description>
        ${uiI18n.getFormatLocalizedStringTemplate(str_2, UIStrings2.noThrottlingOrBlockingPattern, { PH1: learnMore() })}
      </div>
      <devtools-button
        @click=${input.addPattern}
        class=add-button
        .jslogContext=${"network.add-network-request-blocking-pattern"}
        title=${i18nString2(UIStrings2.addPatternLabel)}
        .variant=${Buttons2.Button.Variant.TONAL}>
          ${i18nString2(UIStrings2.addRule)}
      </devtools-button>
    </div>
    </div>
    ` : html2`
    <devtools-list
        class="blocked-urls list square-corners"
        ?deletable=${input.enabled}
        @edit=${(e) => input.onBeginEdit(input.conditions[e.detail.index])}
        @delete=${(e) => input.onRemove(input.conditions[e.detail.index])}>
      ${input.conditions.map((condition, index) => html2`
        <div class="blocked-url" ${ref((e) => {
      output.itemRefs.set(condition, e);
    })}>
          ${renderItem({
      condition,
      editing: input.editingCondition === condition,
      editable: input.enabled,
      index,
      onToggle: input.onToggle,
      onConditionsChanged: input.onConditionsChanged,
      onIncreasePriority: input.onIncreasePriority,
      onDecreasePriority: input.onDecreasePriority,
      onCommit: input.onCommit,
      onCancel: input.onCancel,
      onBeginEdit: input.onBeginEdit,
      validator: (val) => input.validator(condition, val),
      lookUpRequestCount: input.lookUpRequestCount
    })}
        </div>
      `)}
    </devtools-list>
    `}
    `,
    // clang-format on
    target,
    {
      container: {
        classes: !input.enabled && input.conditions.length > 0 ? ["blocking-disabled"] : [],
        attributes: { jslog: `${VisualLogging2.panel("network.blocked-urls").track({ resize: true })}` }
      }
    }
  );
};
function renderItem({
  condition,
  editing,
  editable,
  index,
  onToggle,
  onConditionsChanged,
  onIncreasePriority,
  onDecreasePriority,
  onCommit,
  onCancel,
  onBeginEdit,
  validator,
  lookUpRequestCount
}) {
  const { enabled, originalOrUpgradedURLPattern, constructorStringOrWildcardURL, wildcardURL } = condition;
  const toggle5 = (e) => {
    e.consume(true);
    onToggle(condition);
  };
  const moveUp = (e) => {
    e.consume(true);
    onIncreasePriority(condition);
  };
  const moveDown = (e) => {
    e.consume(true);
    onDecreasePriority(condition);
  };
  const onPromptActivate = (e) => {
    if (!editable || editing) {
      return;
    }
    onBeginEdit(condition);
    e.consume(true);
  };
  const promptKeyDown = (e) => {
    if (!editable || editing) {
      return;
    }
    const keyboardEvent = e;
    if (keyboardEvent.key === "Enter") {
      onBeginEdit(condition);
      e.consume(true);
    }
  };
  return html2`
    <devtools-checkbox class=blocked-url-checkbox
      @change=${toggle5}
      title=${i18nString2(UIStrings2.enableThrottlingToggleLabel, { PH1: constructorStringOrWildcardURL })}
      .checked=${live(enabled)}
      ?disabled=${!editable || !originalOrUpgradedURLPattern}
      jslog=${VisualLogging2.toggle().track({ change: true })}></devtools-checkbox>
    <devtools-button
      .iconName=${"arrow-up"}
      .variant=${Buttons2.Button.Variant.ICON}
      .title=${i18nString2(UIStrings2.increasePriority, { PH1: constructorStringOrWildcardURL })}
      .jslogContext=${"decrease-priority"}
      ?disabled=${!editable || !originalOrUpgradedURLPattern}
      @click=${moveUp}>
    </devtools-button>
    <devtools-button
      .iconName=${"arrow-down"}
      .variant=${Buttons2.Button.Variant.ICON}
      .title=${i18nString2(UIStrings2.decreasePriority, { PH1: constructorStringOrWildcardURL })}
      .jslogContext=${"increase-priority"}
      ?disabled=${!editable || !originalOrUpgradedURLPattern}
      @click=${moveDown}></devtools-button>
    ${!editing && originalOrUpgradedURLPattern ? html2`
      <devtools-tooltip variant=rich jslogcontext=url-pattern id=url-pattern-${index}>
        <div>hash: ${originalOrUpgradedURLPattern.hash}</div>
        <div>hostname: ${originalOrUpgradedURLPattern.hostname}</div>
        <div>password: ${originalOrUpgradedURLPattern.password}</div>
        <div>pathname: ${originalOrUpgradedURLPattern.pathname}</div>
        <div>port: ${originalOrUpgradedURLPattern.port}</div>
        <div>protocol: ${originalOrUpgradedURLPattern.protocol}</div>
        <div>search: ${originalOrUpgradedURLPattern.search}</div>
        <div>username: ${originalOrUpgradedURLPattern.username}</div>
        <hr />
        ${learnMore()}
      </devtools-tooltip>` : nothing2}
    ${!editing && wildcardURL ? html2`
      <devtools-icon name=warning-filled class="small warning" aria-details=url-pattern-warning-${index}>
      </devtools-icon>
      <devtools-tooltip variant=rich jslogcontext=url-pattern-warning id=url-pattern-warning-${index}>
        ${i18nString2(UIStrings2.patternWasUpgraded, { PH1: wildcardURL })}
      </devtools-tooltip>
      ` : nothing2}
    ${!editing && !originalOrUpgradedURLPattern ? html2`
      <devtools-icon name=cross-circle-filled class=small aria-details=url-pattern-error-${index}>
      </devtools-icon>
      <devtools-tooltip variant=rich jslogcontext=url-pattern-warning id=url-pattern-error-${index}>
        ${SDK.NetworkManager.RequestURLPattern.isValidPattern(constructorStringOrWildcardURL) === SDK.NetworkManager.RequestURLPatternValidity.HAS_REGEXP_GROUPS ? i18nString2(UIStrings2.patternFailedWithRegExpGroups) : i18nString2(UIStrings2.patternFailedToParse)}
        ${learnMore()}
      </devtools-tooltip>` : nothing2}
    <devtools-prompt
      @click=${onPromptActivate}
      @keydown=${promptKeyDown}
      @focus=${onPromptActivate}
      tabindex=${ifDefined(editing ? void 0 : 0)}
      @commit=${(e) => onCommit(condition, e.detail)}
      @cancel=${() => onCancel(condition)}
      ?disabled=${!editable}
      placeholder=${i18nString2(UIStrings2.textEditPattern)}
      value=${constructorStringOrWildcardURL}
      ?editing=${editable && editing}
      .validator=${validator}
      class=blocked-url-label
      aria-details=url-pattern-${index}>
        ${constructorStringOrWildcardURL}
    </devtools-prompt>
    <select
       class=conditions-selector
       title=${i18nString2(UIStrings2.requestConditionsLabel)}
       @ConditionsChanged=${(e) => {
    onConditionsChanged(condition, e.detail);
  }}
       ${widget2(
    MobileThrottling.NetworkThrottlingSelector.NetworkThrottlingSelect,
    {
      variant: MobileThrottling.NetworkThrottlingSelector.NetworkThrottlingSelect.Variant.INDIVIDUAL_REQUEST_CONDITIONS,
      jslogContext: "request-conditions",
      disabled: !editable,
      currentConditions: condition.conditions
    }
  )}></select>
    <devtools-widget
      ?disabled=${!editable || !originalOrUpgradedURLPattern}
      ${widget2(AffectedCountWidget, { condition, lookUpRequestCount })}></devtools-widget>`;
}
var AFFECTED_COUNT_DEFAULT_VIEW = (input, output, target) => {
  render2(
    html2`${i18nString2(UIStrings2.dAffected, { PH1: input.count })}`,
    target,
    { container: { classes: ["blocked-url-count"] } }
  );
};
function matchesUrl(conditions, url) {
  return Boolean(conditions.originalOrUpgradedURLPattern?.test(url));
}
var AffectedCountWidget = class extends UI2.Widget.Widget {
  #view;
  #condition;
  #lookUpRequestCount;
  constructor(target, view = AFFECTED_COUNT_DEFAULT_VIEW) {
    super(target);
    this.#view = view;
  }
  get lookUpRequestCount() {
    return this.#lookUpRequestCount;
  }
  set lookUpRequestCount(val) {
    this.#lookUpRequestCount = val;
  }
  get condition() {
    return this.#condition;
  }
  set condition(conditions) {
    this.#condition = conditions;
    this.requestUpdate();
  }
  performUpdate() {
    if (!this.#condition || !this.#lookUpRequestCount) {
      return;
    }
    this.#view({ count: this.#lookUpRequestCount(this.#condition) }, void 0, this.element);
  }
  wasShown() {
    SDK.TargetManager.TargetManager.instance().addModelListener(
      SDK.NetworkManager.NetworkManager,
      SDK.NetworkManager.Events.RequestFinished,
      this.#onRequestFinished,
      this,
      { scoped: true }
    );
    Logs.NetworkLog.NetworkLog.instance().addEventListener(Logs.NetworkLog.Events.Reset, this.requestUpdate, this);
    super.wasShown();
  }
  willHide() {
    super.willHide();
    SDK.TargetManager.TargetManager.instance().removeModelListener(
      SDK.NetworkManager.NetworkManager,
      SDK.NetworkManager.Events.RequestFinished,
      this.#onRequestFinished,
      this
    );
    Logs.NetworkLog.NetworkLog.instance().removeEventListener(Logs.NetworkLog.Events.Reset, this.requestUpdate, this);
  }
  #onRequestFinished(event) {
    if (!this.#condition) {
      return;
    }
    const request = event.data;
    if (request.appliedNetworkConditionsId && this.#condition.ruleIds.has(request.appliedNetworkConditionsId) || request.wasBlocked() && matchesUrl(this.#condition, request.url())) {
      this.requestUpdate();
    }
  }
};
function learnMore() {
  return html2`<devtools-link
        href=${REQUEST_CONDITIONS_EXPLANATION_URL}
        tabindex=0
        class=devtools-link
        .jslogContext=${"learn-more"}>
          ${i18nString2(UIStrings2.learnMore)}
      </devtools-link>`;
}
var RequestConditionsDrawer = class _RequestConditionsDrawer extends UI2.Widget.VBox {
  #manager;
  #blockedCountForUrl;
  #throttledCount = /* @__PURE__ */ new Map();
  #view;
  #viewOutput = { itemRefs: /* @__PURE__ */ new Map() };
  #editingCondition;
  constructor(target, view = DEFAULT_VIEW2) {
    super(target, {
      useShadowDom: true
    });
    this.#view = view;
    this.#manager = SDK.NetworkManager.MultitargetNetworkManager.instance();
    this.#manager.addEventListener(
      SDK.NetworkManager.MultitargetNetworkManager.Events.BLOCKED_PATTERNS_CHANGED,
      this.requestUpdate,
      this
    );
    this.#blockedCountForUrl = /* @__PURE__ */ new Map();
    SDK.TargetManager.TargetManager.instance().addModelListener(
      SDK.NetworkManager.NetworkManager,
      SDK.NetworkManager.Events.RequestFinished,
      this.#onRequestFinished,
      this,
      { scoped: true }
    );
    this.requestUpdate();
    Logs.NetworkLog.NetworkLog.instance().addEventListener(Logs.NetworkLog.Events.Reset, this.#onNetworkLogReset, this);
  }
  performUpdate() {
    this.#viewOutput.itemRefs.clear();
    const enabled = this.#manager.requestConditions.conditionsEnabled;
    const conditions = Array.from(this.#manager.requestConditions.conditions);
    if (this.#editingCondition && !conditions.includes(this.#editingCondition)) {
      conditions.unshift(this.#editingCondition);
    }
    const input = {
      addPattern: this.addPattern.bind(this),
      toggleEnabled: this.#toggleEnabled.bind(this),
      enabled,
      conditions,
      editingCondition: this.#editingCondition,
      onToggle: (condition) => {
        if (enabled) {
          condition.enabled = !condition.enabled;
        }
      },
      onConditionsChanged: (condition, conditions2) => {
        if (enabled) {
          condition.conditions = conditions2;
        }
      },
      onIncreasePriority: (condition) => {
        if (enabled) {
          UI2.ARIAUtils.LiveAnnouncer.status(i18nString2(UIStrings2.patternMovedUp));
          this.#manager.requestConditions.increasePriority(condition);
        }
      },
      onDecreasePriority: (condition) => {
        if (enabled) {
          UI2.ARIAUtils.LiveAnnouncer.status(i18nString2(UIStrings2.patternMovedDown));
          this.#manager.requestConditions.decreasePriority(condition);
        }
      },
      onBeginEdit: (condition) => {
        if (this.#editingCondition) {
          this.#cancelEdit(this.#editingCondition);
        }
        this.#editingCondition = condition;
        this.requestUpdate();
      },
      onRemove: (condition) => {
        this.#manager.requestConditions.delete(condition);
        UI2.ARIAUtils.LiveAnnouncer.alert(UIStrings2.itemDeleted);
      },
      onCommit: this.#commitEdit.bind(this),
      onCancel: this.#cancelEdit.bind(this),
      validator: this.#validator.bind(this),
      lookUpRequestCount: this.#getRequestCount.bind(this)
    };
    this.#view(input, this.#viewOutput, this.contentElement);
  }
  addPattern() {
    this.#manager.requestConditions.conditionsEnabled = true;
    if (this.#editingCondition) {
      this.#cancelEdit(this.#editingCondition);
    }
    const condition = SDK.NetworkManager.RequestCondition.createFromSetting(
      { url: Platform.DevToolsPath.EmptyUrlString, enabled: true },
      Common2.Settings.Settings.instance()
    );
    this.#editingCondition = condition;
    this.requestUpdate();
  }
  removeAllPatterns() {
    this.#manager.requestConditions.clear();
  }
  #validator(condition, value) {
    if (!value) {
      return i18nString2(UIStrings2.patternInputCannotBeEmpty);
    }
    const parsedPattern = SDK.NetworkManager.RequestURLPattern.create(value);
    const stringToCheck = parsedPattern ? parsedPattern.constructorString : value;
    const existingCondition = this.#manager.requestConditions.findCondition(stringToCheck);
    if (existingCondition && existingCondition !== condition) {
      return i18nString2(UIStrings2.patternAlreadyExists);
    }
    const isValid = SDK.NetworkManager.RequestURLPattern.isValidPattern(value);
    switch (isValid) {
      case SDK.NetworkManager.RequestURLPatternValidity.FAILED_TO_PARSE:
        return i18nString2(UIStrings2.patternFailedToParse);
      case SDK.NetworkManager.RequestURLPatternValidity.HAS_REGEXP_GROUPS:
        return i18nString2(UIStrings2.patternFailedWithRegExpGroups);
    }
    return null;
  }
  #toggleEnabled() {
    this.#manager.requestConditions.conditionsEnabled = !this.#manager.requestConditions.conditionsEnabled;
    this.requestUpdate();
  }
  #commitEdit(condition, value) {
    if (this.#editingCondition !== condition) {
      return;
    }
    if (condition.constructorStringOrWildcardURL === value && Array.from(this.#manager.requestConditions.conditions).includes(condition)) {
      this.#editingCondition = void 0;
      this.requestUpdate();
      return;
    }
    const constructorString = value;
    const pattern = SDK.NetworkManager.RequestURLPattern.create(constructorString);
    if (!pattern) {
      return;
    }
    condition.pattern = pattern;
    if (!Array.from(this.#manager.requestConditions.conditions).includes(condition)) {
      this.#manager.requestConditions.add(condition);
    }
    this.#editingCondition = void 0;
    this.requestUpdate();
  }
  #cancelEdit(condition) {
    if (this.#editingCondition === condition) {
      this.#editingCondition = void 0;
      this.requestUpdate();
    }
  }
  #getRequestCount(condition) {
    if (condition.isBlocking) {
      let result2 = 0;
      for (const blockedUrl of this.#blockedCountForUrl.keys()) {
        if (matchesUrl(condition, blockedUrl)) {
          result2 += this.#blockedCountForUrl.get(blockedUrl);
        }
      }
      return result2;
    }
    let result = 0;
    for (const ruleId of condition.ruleIds) {
      result += this.#throttledCount.get(ruleId) ?? 0;
    }
    return result;
  }
  #onNetworkLogReset(_event) {
    this.#blockedCountForUrl.clear();
    this.#throttledCount.clear();
  }
  #onRequestFinished(event) {
    const request = event.data;
    if (request.appliedNetworkConditionsId) {
      const count = this.#throttledCount.get(request.appliedNetworkConditionsId) ?? 0;
      this.#throttledCount.set(request.appliedNetworkConditionsId, count + 1);
    }
    if (request.wasBlocked()) {
      const count = this.#blockedCountForUrl.get(request.url()) || 0;
      this.#blockedCountForUrl.set(request.url(), count + 1);
    }
  }
  wasShown() {
    UI2.Context.Context.instance().setFlavor(_RequestConditionsDrawer, this);
    super.wasShown();
  }
  willHide() {
    super.willHide();
    UI2.Context.Context.instance().setFlavor(_RequestConditionsDrawer, null);
  }
  static async reveal(appliedConditions) {
    await UI2.ViewManager.ViewManager.instance().showView("network.blocked-urls");
    const drawer = UI2.Context.Context.instance().flavor(_RequestConditionsDrawer);
    if (!drawer) {
      console.assert(!!drawer, "Drawer not initialized");
      return;
    }
    const condition = drawer.#manager.requestConditions.conditions.find(
      (condition2) => condition2.ruleIds.has(appliedConditions.appliedNetworkConditionsId) && condition2.constructorString && condition2.constructorString === appliedConditions.urlPattern
    );
    if (condition) {
      const element = drawer.#viewOutput.itemRefs.get(condition);
      if (element) {
        PanelUtils.PanelUtils.highlightElement(element);
      }
    }
  }
};
var ActionDelegate = class {
  handleAction(context, actionId) {
    const drawer = context.flavor(RequestConditionsDrawer);
    if (drawer === null) {
      return false;
    }
    switch (actionId) {
      case "network.add-network-request-blocking-pattern": {
        drawer.addPattern();
        return true;
      }
      case "network.remove-all-network-request-blocking-patterns": {
        drawer.removeAllPatterns();
        return true;
      }
    }
    return false;
  }
};
var AppliedConditionsRevealer = class {
  async reveal(request) {
    if (request.urlPattern) {
      await RequestConditionsDrawer.reveal(request);
    }
  }
};

// ../../front_end/panels/network/RequestDeviceBoundSessionsView.ts
var RequestDeviceBoundSessionsView_exports = {};
__export(RequestDeviceBoundSessionsView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW3,
  RequestDeviceBoundSessionsView: () => RequestDeviceBoundSessionsView
});
import "../../ui/legacy/components/data_grid/data_grid.js";
import * as i18n5 from "../../core/i18n/i18n.js";
import * as SDK2 from "../../core/sdk/sdk.js";

// gen/front_end/generated/protocol.ts
var Accessibility;
((Accessibility2) => {
  let AXValueType;
  ((AXValueType2) => {
    AXValueType2["Boolean"] = "boolean";
    AXValueType2["Tristate"] = "tristate";
    AXValueType2["BooleanOrUndefined"] = "booleanOrUndefined";
    AXValueType2["Idref"] = "idref";
    AXValueType2["IdrefList"] = "idrefList";
    AXValueType2["Integer"] = "integer";
    AXValueType2["Node"] = "node";
    AXValueType2["NodeList"] = "nodeList";
    AXValueType2["Number"] = "number";
    AXValueType2["String"] = "string";
    AXValueType2["ComputedString"] = "computedString";
    AXValueType2["Token"] = "token";
    AXValueType2["TokenList"] = "tokenList";
    AXValueType2["DomRelation"] = "domRelation";
    AXValueType2["Role"] = "role";
    AXValueType2["InternalRole"] = "internalRole";
    AXValueType2["ValueUndefined"] = "valueUndefined";
  })(AXValueType = Accessibility2.AXValueType || (Accessibility2.AXValueType = {}));
  let AXValueSourceType;
  ((AXValueSourceType2) => {
    AXValueSourceType2["Attribute"] = "attribute";
    AXValueSourceType2["Implicit"] = "implicit";
    AXValueSourceType2["Style"] = "style";
    AXValueSourceType2["Contents"] = "contents";
    AXValueSourceType2["Placeholder"] = "placeholder";
    AXValueSourceType2["RelatedElement"] = "relatedElement";
  })(AXValueSourceType = Accessibility2.AXValueSourceType || (Accessibility2.AXValueSourceType = {}));
  let AXValueNativeSourceType;
  ((AXValueNativeSourceType2) => {
    AXValueNativeSourceType2["Description"] = "description";
    AXValueNativeSourceType2["Figcaption"] = "figcaption";
    AXValueNativeSourceType2["Label"] = "label";
    AXValueNativeSourceType2["Labelfor"] = "labelfor";
    AXValueNativeSourceType2["Labelwrapped"] = "labelwrapped";
    AXValueNativeSourceType2["Legend"] = "legend";
    AXValueNativeSourceType2["Rubyannotation"] = "rubyannotation";
    AXValueNativeSourceType2["Tablecaption"] = "tablecaption";
    AXValueNativeSourceType2["Title"] = "title";
    AXValueNativeSourceType2["Other"] = "other";
  })(AXValueNativeSourceType = Accessibility2.AXValueNativeSourceType || (Accessibility2.AXValueNativeSourceType = {}));
  let AXPropertyName;
  ((AXPropertyName2) => {
    AXPropertyName2["Actions"] = "actions";
    AXPropertyName2["Busy"] = "busy";
    AXPropertyName2["Disabled"] = "disabled";
    AXPropertyName2["Editable"] = "editable";
    AXPropertyName2["Focusable"] = "focusable";
    AXPropertyName2["Focused"] = "focused";
    AXPropertyName2["Hidden"] = "hidden";
    AXPropertyName2["HiddenRoot"] = "hiddenRoot";
    AXPropertyName2["Invalid"] = "invalid";
    AXPropertyName2["Keyshortcuts"] = "keyshortcuts";
    AXPropertyName2["Settable"] = "settable";
    AXPropertyName2["Roledescription"] = "roledescription";
    AXPropertyName2["Live"] = "live";
    AXPropertyName2["Atomic"] = "atomic";
    AXPropertyName2["Relevant"] = "relevant";
    AXPropertyName2["Root"] = "root";
    AXPropertyName2["Autocomplete"] = "autocomplete";
    AXPropertyName2["HasPopup"] = "hasPopup";
    AXPropertyName2["Level"] = "level";
    AXPropertyName2["Multiselectable"] = "multiselectable";
    AXPropertyName2["Orientation"] = "orientation";
    AXPropertyName2["Multiline"] = "multiline";
    AXPropertyName2["Readonly"] = "readonly";
    AXPropertyName2["Required"] = "required";
    AXPropertyName2["Valuemin"] = "valuemin";
    AXPropertyName2["Valuemax"] = "valuemax";
    AXPropertyName2["Valuetext"] = "valuetext";
    AXPropertyName2["Checked"] = "checked";
    AXPropertyName2["Expanded"] = "expanded";
    AXPropertyName2["Modal"] = "modal";
    AXPropertyName2["Pressed"] = "pressed";
    AXPropertyName2["Selected"] = "selected";
    AXPropertyName2["Activedescendant"] = "activedescendant";
    AXPropertyName2["Controls"] = "controls";
    AXPropertyName2["Describedby"] = "describedby";
    AXPropertyName2["Details"] = "details";
    AXPropertyName2["Errormessage"] = "errormessage";
    AXPropertyName2["Flowto"] = "flowto";
    AXPropertyName2["Labelledby"] = "labelledby";
    AXPropertyName2["Owns"] = "owns";
    AXPropertyName2["Url"] = "url";
    AXPropertyName2["ActiveFullscreenElement"] = "activeFullscreenElement";
    AXPropertyName2["ActiveModalDialog"] = "activeModalDialog";
    AXPropertyName2["ActiveAriaModalDialog"] = "activeAriaModalDialog";
    AXPropertyName2["AriaHiddenElement"] = "ariaHiddenElement";
    AXPropertyName2["AriaHiddenSubtree"] = "ariaHiddenSubtree";
    AXPropertyName2["EmptyAlt"] = "emptyAlt";
    AXPropertyName2["EmptyText"] = "emptyText";
    AXPropertyName2["InertElement"] = "inertElement";
    AXPropertyName2["InertSubtree"] = "inertSubtree";
    AXPropertyName2["LabelContainer"] = "labelContainer";
    AXPropertyName2["LabelFor"] = "labelFor";
    AXPropertyName2["NotRendered"] = "notRendered";
    AXPropertyName2["NotVisible"] = "notVisible";
    AXPropertyName2["PresentationalRole"] = "presentationalRole";
    AXPropertyName2["ProbablyPresentational"] = "probablyPresentational";
    AXPropertyName2["InactiveCarouselTabContent"] = "inactiveCarouselTabContent";
    AXPropertyName2["Uninteresting"] = "uninteresting";
  })(AXPropertyName = Accessibility2.AXPropertyName || (Accessibility2.AXPropertyName = {}));
})(Accessibility || (Accessibility = {}));
var Animation;
((Animation2) => {
  let AnimationType;
  ((AnimationType2) => {
    AnimationType2["CSSTransition"] = "CSSTransition";
    AnimationType2["CSSAnimation"] = "CSSAnimation";
    AnimationType2["WebAnimation"] = "WebAnimation";
  })(AnimationType = Animation2.AnimationType || (Animation2.AnimationType = {}));
})(Animation || (Animation = {}));
var Audits;
((Audits2) => {
  let CookieExclusionReason;
  ((CookieExclusionReason2) => {
    CookieExclusionReason2["ExcludeSameSiteUnspecifiedTreatedAsLax"] = "ExcludeSameSiteUnspecifiedTreatedAsLax";
    CookieExclusionReason2["ExcludeSameSiteNoneInsecure"] = "ExcludeSameSiteNoneInsecure";
    CookieExclusionReason2["ExcludeSameSiteLax"] = "ExcludeSameSiteLax";
    CookieExclusionReason2["ExcludeSameSiteStrict"] = "ExcludeSameSiteStrict";
    CookieExclusionReason2["ExcludeDomainNonASCII"] = "ExcludeDomainNonASCII";
    CookieExclusionReason2["ExcludeThirdPartyPhaseout"] = "ExcludeThirdPartyPhaseout";
    CookieExclusionReason2["ExcludePortMismatch"] = "ExcludePortMismatch";
    CookieExclusionReason2["ExcludeSchemeMismatch"] = "ExcludeSchemeMismatch";
  })(CookieExclusionReason = Audits2.CookieExclusionReason || (Audits2.CookieExclusionReason = {}));
  let CookieWarningReason;
  ((CookieWarningReason2) => {
    CookieWarningReason2["WarnSameSiteUnspecifiedCrossSiteContext"] = "WarnSameSiteUnspecifiedCrossSiteContext";
    CookieWarningReason2["WarnSameSiteNoneInsecure"] = "WarnSameSiteNoneInsecure";
    CookieWarningReason2["WarnSameSiteUnspecifiedLaxAllowUnsafe"] = "WarnSameSiteUnspecifiedLaxAllowUnsafe";
    CookieWarningReason2["WarnSameSiteStrictLaxDowngradeStrict"] = "WarnSameSiteStrictLaxDowngradeStrict";
    CookieWarningReason2["WarnSameSiteStrictCrossDowngradeStrict"] = "WarnSameSiteStrictCrossDowngradeStrict";
    CookieWarningReason2["WarnSameSiteStrictCrossDowngradeLax"] = "WarnSameSiteStrictCrossDowngradeLax";
    CookieWarningReason2["WarnSameSiteLaxCrossDowngradeStrict"] = "WarnSameSiteLaxCrossDowngradeStrict";
    CookieWarningReason2["WarnSameSiteLaxCrossDowngradeLax"] = "WarnSameSiteLaxCrossDowngradeLax";
    CookieWarningReason2["WarnAttributeValueExceedsMaxSize"] = "WarnAttributeValueExceedsMaxSize";
    CookieWarningReason2["WarnDomainNonASCII"] = "WarnDomainNonASCII";
    CookieWarningReason2["WarnThirdPartyPhaseout"] = "WarnThirdPartyPhaseout";
    CookieWarningReason2["WarnCrossSiteRedirectDowngradeChangesInclusion"] = "WarnCrossSiteRedirectDowngradeChangesInclusion";
    CookieWarningReason2["WarnDeprecationTrialMetadata"] = "WarnDeprecationTrialMetadata";
    CookieWarningReason2["WarnThirdPartyCookieHeuristic"] = "WarnThirdPartyCookieHeuristic";
  })(CookieWarningReason = Audits2.CookieWarningReason || (Audits2.CookieWarningReason = {}));
  let CookieOperation;
  ((CookieOperation2) => {
    CookieOperation2["SetCookie"] = "SetCookie";
    CookieOperation2["ReadCookie"] = "ReadCookie";
  })(CookieOperation = Audits2.CookieOperation || (Audits2.CookieOperation = {}));
  let InsightType;
  ((InsightType2) => {
    InsightType2["GitHubResource"] = "GitHubResource";
    InsightType2["GracePeriod"] = "GracePeriod";
    InsightType2["Heuristics"] = "Heuristics";
  })(InsightType = Audits2.InsightType || (Audits2.InsightType = {}));
  let PerformanceIssueType;
  ((PerformanceIssueType2) => {
    PerformanceIssueType2["DocumentCookie"] = "DocumentCookie";
  })(PerformanceIssueType = Audits2.PerformanceIssueType || (Audits2.PerformanceIssueType = {}));
  let MixedContentResolutionStatus;
  ((MixedContentResolutionStatus2) => {
    MixedContentResolutionStatus2["MixedContentBlocked"] = "MixedContentBlocked";
    MixedContentResolutionStatus2["MixedContentAutomaticallyUpgraded"] = "MixedContentAutomaticallyUpgraded";
    MixedContentResolutionStatus2["MixedContentWarning"] = "MixedContentWarning";
  })(MixedContentResolutionStatus = Audits2.MixedContentResolutionStatus || (Audits2.MixedContentResolutionStatus = {}));
  let MixedContentResourceType;
  ((MixedContentResourceType2) => {
    MixedContentResourceType2["Audio"] = "Audio";
    MixedContentResourceType2["Beacon"] = "Beacon";
    MixedContentResourceType2["CSPReport"] = "CSPReport";
    MixedContentResourceType2["Download"] = "Download";
    MixedContentResourceType2["EventSource"] = "EventSource";
    MixedContentResourceType2["Favicon"] = "Favicon";
    MixedContentResourceType2["Font"] = "Font";
    MixedContentResourceType2["Form"] = "Form";
    MixedContentResourceType2["Frame"] = "Frame";
    MixedContentResourceType2["Image"] = "Image";
    MixedContentResourceType2["Import"] = "Import";
    MixedContentResourceType2["JSON"] = "JSON";
    MixedContentResourceType2["Manifest"] = "Manifest";
    MixedContentResourceType2["Ping"] = "Ping";
    MixedContentResourceType2["PluginData"] = "PluginData";
    MixedContentResourceType2["PluginResource"] = "PluginResource";
    MixedContentResourceType2["Prefetch"] = "Prefetch";
    MixedContentResourceType2["Resource"] = "Resource";
    MixedContentResourceType2["Script"] = "Script";
    MixedContentResourceType2["ServiceWorker"] = "ServiceWorker";
    MixedContentResourceType2["SharedWorker"] = "SharedWorker";
    MixedContentResourceType2["SpeculationRules"] = "SpeculationRules";
    MixedContentResourceType2["Stylesheet"] = "Stylesheet";
    MixedContentResourceType2["Track"] = "Track";
    MixedContentResourceType2["Video"] = "Video";
    MixedContentResourceType2["Worker"] = "Worker";
    MixedContentResourceType2["XMLHttpRequest"] = "XMLHttpRequest";
    MixedContentResourceType2["XSLT"] = "XSLT";
  })(MixedContentResourceType = Audits2.MixedContentResourceType || (Audits2.MixedContentResourceType = {}));
  let BlockedByResponseReason;
  ((BlockedByResponseReason2) => {
    BlockedByResponseReason2["CoepFrameResourceNeedsCoepHeader"] = "CoepFrameResourceNeedsCoepHeader";
    BlockedByResponseReason2["CoopSandboxedIFrameCannotNavigateToCoopPage"] = "CoopSandboxedIFrameCannotNavigateToCoopPage";
    BlockedByResponseReason2["CorpNotSameOrigin"] = "CorpNotSameOrigin";
    BlockedByResponseReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoep"] = "CorpNotSameOriginAfterDefaultedToSameOriginByCoep";
    BlockedByResponseReason2["CorpNotSameOriginAfterDefaultedToSameOriginByDip"] = "CorpNotSameOriginAfterDefaultedToSameOriginByDip";
    BlockedByResponseReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoepAndDip"] = "CorpNotSameOriginAfterDefaultedToSameOriginByCoepAndDip";
    BlockedByResponseReason2["CorpNotSameSite"] = "CorpNotSameSite";
    BlockedByResponseReason2["SRIMessageSignatureMismatch"] = "SRIMessageSignatureMismatch";
  })(BlockedByResponseReason = Audits2.BlockedByResponseReason || (Audits2.BlockedByResponseReason = {}));
  let HeavyAdResolutionStatus;
  ((HeavyAdResolutionStatus2) => {
    HeavyAdResolutionStatus2["HeavyAdBlocked"] = "HeavyAdBlocked";
    HeavyAdResolutionStatus2["HeavyAdWarning"] = "HeavyAdWarning";
  })(HeavyAdResolutionStatus = Audits2.HeavyAdResolutionStatus || (Audits2.HeavyAdResolutionStatus = {}));
  let HeavyAdReason;
  ((HeavyAdReason2) => {
    HeavyAdReason2["NetworkTotalLimit"] = "NetworkTotalLimit";
    HeavyAdReason2["CpuTotalLimit"] = "CpuTotalLimit";
    HeavyAdReason2["CpuPeakLimit"] = "CpuPeakLimit";
  })(HeavyAdReason = Audits2.HeavyAdReason || (Audits2.HeavyAdReason = {}));
  let ContentSecurityPolicyViolationType;
  ((ContentSecurityPolicyViolationType2) => {
    ContentSecurityPolicyViolationType2["KInlineViolation"] = "kInlineViolation";
    ContentSecurityPolicyViolationType2["KEvalViolation"] = "kEvalViolation";
    ContentSecurityPolicyViolationType2["KURLViolation"] = "kURLViolation";
    ContentSecurityPolicyViolationType2["KSRIViolation"] = "kSRIViolation";
    ContentSecurityPolicyViolationType2["KTrustedTypesSinkViolation"] = "kTrustedTypesSinkViolation";
    ContentSecurityPolicyViolationType2["KTrustedTypesPolicyViolation"] = "kTrustedTypesPolicyViolation";
    ContentSecurityPolicyViolationType2["KWasmEvalViolation"] = "kWasmEvalViolation";
  })(ContentSecurityPolicyViolationType = Audits2.ContentSecurityPolicyViolationType || (Audits2.ContentSecurityPolicyViolationType = {}));
  let SharedArrayBufferIssueType;
  ((SharedArrayBufferIssueType2) => {
    SharedArrayBufferIssueType2["TransferIssue"] = "TransferIssue";
    SharedArrayBufferIssueType2["CreationIssue"] = "CreationIssue";
  })(SharedArrayBufferIssueType = Audits2.SharedArrayBufferIssueType || (Audits2.SharedArrayBufferIssueType = {}));
  let SharedDictionaryError;
  ((SharedDictionaryError2) => {
    SharedDictionaryError2["UseErrorCrossOriginNoCorsRequest"] = "UseErrorCrossOriginNoCorsRequest";
    SharedDictionaryError2["UseErrorDictionaryLoadFailure"] = "UseErrorDictionaryLoadFailure";
    SharedDictionaryError2["UseErrorMatchingDictionaryNotUsed"] = "UseErrorMatchingDictionaryNotUsed";
    SharedDictionaryError2["UseErrorUnexpectedContentDictionaryHeader"] = "UseErrorUnexpectedContentDictionaryHeader";
    SharedDictionaryError2["WriteErrorCossOriginNoCorsRequest"] = "WriteErrorCossOriginNoCorsRequest";
    SharedDictionaryError2["WriteErrorDisallowedBySettings"] = "WriteErrorDisallowedBySettings";
    SharedDictionaryError2["WriteErrorExpiredResponse"] = "WriteErrorExpiredResponse";
    SharedDictionaryError2["WriteErrorFeatureDisabled"] = "WriteErrorFeatureDisabled";
    SharedDictionaryError2["WriteErrorInsufficientResources"] = "WriteErrorInsufficientResources";
    SharedDictionaryError2["WriteErrorInvalidMatchField"] = "WriteErrorInvalidMatchField";
    SharedDictionaryError2["WriteErrorInvalidStructuredHeader"] = "WriteErrorInvalidStructuredHeader";
    SharedDictionaryError2["WriteErrorInvalidTTLField"] = "WriteErrorInvalidTTLField";
    SharedDictionaryError2["WriteErrorNavigationRequest"] = "WriteErrorNavigationRequest";
    SharedDictionaryError2["WriteErrorNoMatchField"] = "WriteErrorNoMatchField";
    SharedDictionaryError2["WriteErrorNonIntegerTTLField"] = "WriteErrorNonIntegerTTLField";
    SharedDictionaryError2["WriteErrorNonListMatchDestField"] = "WriteErrorNonListMatchDestField";
    SharedDictionaryError2["WriteErrorNonSecureContext"] = "WriteErrorNonSecureContext";
    SharedDictionaryError2["WriteErrorNonStringIdField"] = "WriteErrorNonStringIdField";
    SharedDictionaryError2["WriteErrorNonStringInMatchDestList"] = "WriteErrorNonStringInMatchDestList";
    SharedDictionaryError2["WriteErrorInvalidMatchDestList"] = "WriteErrorInvalidMatchDestList";
    SharedDictionaryError2["WriteErrorNonStringMatchField"] = "WriteErrorNonStringMatchField";
    SharedDictionaryError2["WriteErrorNonTokenTypeField"] = "WriteErrorNonTokenTypeField";
    SharedDictionaryError2["WriteErrorRequestAborted"] = "WriteErrorRequestAborted";
    SharedDictionaryError2["WriteErrorShuttingDown"] = "WriteErrorShuttingDown";
    SharedDictionaryError2["WriteErrorTooLongIdField"] = "WriteErrorTooLongIdField";
    SharedDictionaryError2["WriteErrorUnsupportedType"] = "WriteErrorUnsupportedType";
  })(SharedDictionaryError = Audits2.SharedDictionaryError || (Audits2.SharedDictionaryError = {}));
  let SRIMessageSignatureError;
  ((SRIMessageSignatureError2) => {
    SRIMessageSignatureError2["MissingSignatureHeader"] = "MissingSignatureHeader";
    SRIMessageSignatureError2["MissingSignatureInputHeader"] = "MissingSignatureInputHeader";
    SRIMessageSignatureError2["InvalidSignatureHeader"] = "InvalidSignatureHeader";
    SRIMessageSignatureError2["InvalidSignatureInputHeader"] = "InvalidSignatureInputHeader";
    SRIMessageSignatureError2["SignatureHeaderValueIsNotByteSequence"] = "SignatureHeaderValueIsNotByteSequence";
    SRIMessageSignatureError2["SignatureHeaderValueIsParameterized"] = "SignatureHeaderValueIsParameterized";
    SRIMessageSignatureError2["SignatureHeaderValueIsIncorrectLength"] = "SignatureHeaderValueIsIncorrectLength";
    SRIMessageSignatureError2["SignatureInputHeaderMissingLabel"] = "SignatureInputHeaderMissingLabel";
    SRIMessageSignatureError2["SignatureInputHeaderValueNotInnerList"] = "SignatureInputHeaderValueNotInnerList";
    SRIMessageSignatureError2["SignatureInputHeaderValueMissingComponents"] = "SignatureInputHeaderValueMissingComponents";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidComponentType"] = "SignatureInputHeaderInvalidComponentType";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidComponentName"] = "SignatureInputHeaderInvalidComponentName";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidHeaderComponentParameter"] = "SignatureInputHeaderInvalidHeaderComponentParameter";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidDerivedComponentParameter"] = "SignatureInputHeaderInvalidDerivedComponentParameter";
    SRIMessageSignatureError2["SignatureInputHeaderKeyIdLength"] = "SignatureInputHeaderKeyIdLength";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidParameter"] = "SignatureInputHeaderInvalidParameter";
    SRIMessageSignatureError2["SignatureInputHeaderMissingRequiredParameters"] = "SignatureInputHeaderMissingRequiredParameters";
    SRIMessageSignatureError2["ValidationFailedSignatureExpired"] = "ValidationFailedSignatureExpired";
    SRIMessageSignatureError2["ValidationFailedInvalidLength"] = "ValidationFailedInvalidLength";
    SRIMessageSignatureError2["ValidationFailedSignatureMismatch"] = "ValidationFailedSignatureMismatch";
    SRIMessageSignatureError2["ValidationFailedIntegrityMismatch"] = "ValidationFailedIntegrityMismatch";
    SRIMessageSignatureError2["SignatureBaseUnknownDerivedComponent"] = "SignatureBaseUnknownDerivedComponent";
    SRIMessageSignatureError2["SignatureBaseMissingHeader"] = "SignatureBaseMissingHeader";
    SRIMessageSignatureError2["SignatureBaseInvalidUnencodedDigest"] = "SignatureBaseInvalidUnencodedDigest";
    SRIMessageSignatureError2["SignatureBaseUnsupportedComponent"] = "SignatureBaseUnsupportedComponent";
  })(SRIMessageSignatureError = Audits2.SRIMessageSignatureError || (Audits2.SRIMessageSignatureError = {}));
  let UnencodedDigestError;
  ((UnencodedDigestError2) => {
    UnencodedDigestError2["MalformedDictionary"] = "MalformedDictionary";
    UnencodedDigestError2["UnknownAlgorithm"] = "UnknownAlgorithm";
    UnencodedDigestError2["IncorrectDigestType"] = "IncorrectDigestType";
    UnencodedDigestError2["IncorrectDigestLength"] = "IncorrectDigestLength";
  })(UnencodedDigestError = Audits2.UnencodedDigestError || (Audits2.UnencodedDigestError = {}));
  let ConnectionAllowlistError;
  ((ConnectionAllowlistError2) => {
    ConnectionAllowlistError2["InvalidHeader"] = "InvalidHeader";
    ConnectionAllowlistError2["MoreThanOneList"] = "MoreThanOneList";
    ConnectionAllowlistError2["ItemNotInnerList"] = "ItemNotInnerList";
    ConnectionAllowlistError2["InvalidAllowlistItemType"] = "InvalidAllowlistItemType";
    ConnectionAllowlistError2["ReportingEndpointNotToken"] = "ReportingEndpointNotToken";
    ConnectionAllowlistError2["InvalidUrlPattern"] = "InvalidUrlPattern";
    ConnectionAllowlistError2["IFrameAttributeLoosensEmbeddingRequirement"] = "IFrameAttributeLoosensEmbeddingRequirement";
    ConnectionAllowlistError2["InvalidAllowConnectionAllowlistFrom"] = "InvalidAllowConnectionAllowlistFrom";
    ConnectionAllowlistError2["EmbeddingRequirementNotSatisfied"] = "EmbeddingRequirementNotSatisfied";
  })(ConnectionAllowlistError = Audits2.ConnectionAllowlistError || (Audits2.ConnectionAllowlistError = {}));
  let GenericIssueErrorType;
  ((GenericIssueErrorType2) => {
    GenericIssueErrorType2["FormLabelForNameError"] = "FormLabelForNameError";
    GenericIssueErrorType2["FormDuplicateIdForInputError"] = "FormDuplicateIdForInputError";
    GenericIssueErrorType2["FormInputWithNoLabelError"] = "FormInputWithNoLabelError";
    GenericIssueErrorType2["FormAutocompleteAttributeEmptyError"] = "FormAutocompleteAttributeEmptyError";
    GenericIssueErrorType2["FormEmptyIdAndNameAttributesForInputError"] = "FormEmptyIdAndNameAttributesForInputError";
    GenericIssueErrorType2["FormAriaLabelledByToNonExistingIdError"] = "FormAriaLabelledByToNonExistingIdError";
    GenericIssueErrorType2["FormInputAssignedAutocompleteValueToIdOrNameAttributeError"] = "FormInputAssignedAutocompleteValueToIdOrNameAttributeError";
    GenericIssueErrorType2["FormLabelHasNeitherForNorNestedInputError"] = "FormLabelHasNeitherForNorNestedInputError";
    GenericIssueErrorType2["FormLabelForMatchesNonExistingIdError"] = "FormLabelForMatchesNonExistingIdError";
    GenericIssueErrorType2["FormInputHasWrongButWellIntendedAutocompleteValueError"] = "FormInputHasWrongButWellIntendedAutocompleteValueError";
    GenericIssueErrorType2["ResponseWasBlockedByORB"] = "ResponseWasBlockedByORB";
    GenericIssueErrorType2["NavigationEntryMarkedSkippable"] = "NavigationEntryMarkedSkippable";
    GenericIssueErrorType2["BackUINavigationWouldSkipAd"] = "BackUINavigationWouldSkipAd";
    GenericIssueErrorType2["AdScriptMainFrameNavigationWithoutUserGesture"] = "AdScriptMainFrameNavigationWithoutUserGesture";
    GenericIssueErrorType2["AutofillAndManualTextPolicyControlledFeaturesInfo"] = "AutofillAndManualTextPolicyControlledFeaturesInfo";
    GenericIssueErrorType2["AutofillPolicyControlledFeatureInfo"] = "AutofillPolicyControlledFeatureInfo";
    GenericIssueErrorType2["ManualTextPolicyControlledFeatureInfo"] = "ManualTextPolicyControlledFeatureInfo";
    GenericIssueErrorType2["FormModelContextParameterMissingTitleAndDescription"] = "FormModelContextParameterMissingTitleAndDescription";
    GenericIssueErrorType2["FormModelContextMissingToolName"] = "FormModelContextMissingToolName";
    GenericIssueErrorType2["FormModelContextMissingToolDescription"] = "FormModelContextMissingToolDescription";
    GenericIssueErrorType2["FormModelContextRequiredParameterMissingName"] = "FormModelContextRequiredParameterMissingName";
    GenericIssueErrorType2["FormModelContextParameterMissingName"] = "FormModelContextParameterMissingName";
    GenericIssueErrorType2["GeolocationPromptWithoutUserGesture"] = "GeolocationPromptWithoutUserGesture";
    GenericIssueErrorType2["InterestForOnPopoverInvoker"] = "InterestForOnPopoverInvoker";
  })(GenericIssueErrorType = Audits2.GenericIssueErrorType || (Audits2.GenericIssueErrorType = {}));
  let ClientHintIssueReason;
  ((ClientHintIssueReason2) => {
    ClientHintIssueReason2["MetaTagAllowListInvalidOrigin"] = "MetaTagAllowListInvalidOrigin";
    ClientHintIssueReason2["MetaTagModifiedHTML"] = "MetaTagModifiedHTML";
  })(ClientHintIssueReason = Audits2.ClientHintIssueReason || (Audits2.ClientHintIssueReason = {}));
  let FederatedAuthRequestIssueReason;
  ((FederatedAuthRequestIssueReason2) => {
    FederatedAuthRequestIssueReason2["ShouldEmbargo"] = "ShouldEmbargo";
    FederatedAuthRequestIssueReason2["TooManyRequests"] = "TooManyRequests";
    FederatedAuthRequestIssueReason2["WellKnownHttpNotFound"] = "WellKnownHttpNotFound";
    FederatedAuthRequestIssueReason2["WellKnownNoResponse"] = "WellKnownNoResponse";
    FederatedAuthRequestIssueReason2["WellKnownBlockedByConnectionAllowlist"] = "WellKnownBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["WellKnownInvalidResponse"] = "WellKnownInvalidResponse";
    FederatedAuthRequestIssueReason2["WellKnownListEmpty"] = "WellKnownListEmpty";
    FederatedAuthRequestIssueReason2["WellKnownInvalidContentType"] = "WellKnownInvalidContentType";
    FederatedAuthRequestIssueReason2["ConfigNotInWellKnown"] = "ConfigNotInWellKnown";
    FederatedAuthRequestIssueReason2["WellKnownTooBig"] = "WellKnownTooBig";
    FederatedAuthRequestIssueReason2["ConfigHttpNotFound"] = "ConfigHttpNotFound";
    FederatedAuthRequestIssueReason2["ConfigNoResponse"] = "ConfigNoResponse";
    FederatedAuthRequestIssueReason2["ConfigBlockedByConnectionAllowlist"] = "ConfigBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["ConfigInvalidResponse"] = "ConfigInvalidResponse";
    FederatedAuthRequestIssueReason2["ConfigInvalidContentType"] = "ConfigInvalidContentType";
    FederatedAuthRequestIssueReason2["IdpNotPotentiallyTrustworthy"] = "IdpNotPotentiallyTrustworthy";
    FederatedAuthRequestIssueReason2["DisabledInSettings"] = "DisabledInSettings";
    FederatedAuthRequestIssueReason2["DisabledInFlags"] = "DisabledInFlags";
    FederatedAuthRequestIssueReason2["ErrorFetchingSignin"] = "ErrorFetchingSignin";
    FederatedAuthRequestIssueReason2["InvalidSigninResponse"] = "InvalidSigninResponse";
    FederatedAuthRequestIssueReason2["AccountsHttpNotFound"] = "AccountsHttpNotFound";
    FederatedAuthRequestIssueReason2["AccountsNoResponse"] = "AccountsNoResponse";
    FederatedAuthRequestIssueReason2["AccountsBlockedByConnectionAllowlist"] = "AccountsBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["AccountsInvalidResponse"] = "AccountsInvalidResponse";
    FederatedAuthRequestIssueReason2["AccountsListEmpty"] = "AccountsListEmpty";
    FederatedAuthRequestIssueReason2["AccountsInvalidContentType"] = "AccountsInvalidContentType";
    FederatedAuthRequestIssueReason2["IdTokenHttpNotFound"] = "IdTokenHttpNotFound";
    FederatedAuthRequestIssueReason2["IdTokenNoResponse"] = "IdTokenNoResponse";
    FederatedAuthRequestIssueReason2["IdTokenBlockedByConnectionAllowlist"] = "IdTokenBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["IdTokenInvalidResponse"] = "IdTokenInvalidResponse";
    FederatedAuthRequestIssueReason2["IdTokenIdpErrorResponse"] = "IdTokenIdpErrorResponse";
    FederatedAuthRequestIssueReason2["IdTokenCrossSiteIdpErrorResponse"] = "IdTokenCrossSiteIdpErrorResponse";
    FederatedAuthRequestIssueReason2["IdTokenInvalidRequest"] = "IdTokenInvalidRequest";
    FederatedAuthRequestIssueReason2["IdTokenInvalidContentType"] = "IdTokenInvalidContentType";
    FederatedAuthRequestIssueReason2["ErrorIdToken"] = "ErrorIdToken";
    FederatedAuthRequestIssueReason2["Canceled"] = "Canceled";
    FederatedAuthRequestIssueReason2["RpPageNotVisible"] = "RpPageNotVisible";
    FederatedAuthRequestIssueReason2["SilentMediationFailure"] = "SilentMediationFailure";
    FederatedAuthRequestIssueReason2["NotSignedInWithIdp"] = "NotSignedInWithIdp";
    FederatedAuthRequestIssueReason2["MissingTransientUserActivation"] = "MissingTransientUserActivation";
    FederatedAuthRequestIssueReason2["ReplacedByActiveMode"] = "ReplacedByActiveMode";
    FederatedAuthRequestIssueReason2["RelyingPartyOriginIsOpaque"] = "RelyingPartyOriginIsOpaque";
    FederatedAuthRequestIssueReason2["TypeNotMatching"] = "TypeNotMatching";
    FederatedAuthRequestIssueReason2["UiDismissedNoEmbargo"] = "UiDismissedNoEmbargo";
    FederatedAuthRequestIssueReason2["CorsError"] = "CorsError";
    FederatedAuthRequestIssueReason2["SuppressedBySegmentationPlatform"] = "SuppressedBySegmentationPlatform";
    FederatedAuthRequestIssueReason2["PopupBlockedByConnectionAllowlist"] = "PopupBlockedByConnectionAllowlist";
  })(FederatedAuthRequestIssueReason = Audits2.FederatedAuthRequestIssueReason || (Audits2.FederatedAuthRequestIssueReason = {}));
  let FederatedAuthUserInfoRequestIssueReason;
  ((FederatedAuthUserInfoRequestIssueReason2) => {
    FederatedAuthUserInfoRequestIssueReason2["NotSameOrigin"] = "NotSameOrigin";
    FederatedAuthUserInfoRequestIssueReason2["NotIframe"] = "NotIframe";
    FederatedAuthUserInfoRequestIssueReason2["NotPotentiallyTrustworthy"] = "NotPotentiallyTrustworthy";
    FederatedAuthUserInfoRequestIssueReason2["NoAPIPermission"] = "NoApiPermission";
    FederatedAuthUserInfoRequestIssueReason2["NotSignedInWithIdp"] = "NotSignedInWithIdp";
    FederatedAuthUserInfoRequestIssueReason2["NoAccountSharingPermission"] = "NoAccountSharingPermission";
    FederatedAuthUserInfoRequestIssueReason2["InvalidConfigOrWellKnown"] = "InvalidConfigOrWellKnown";
    FederatedAuthUserInfoRequestIssueReason2["InvalidAccountsResponse"] = "InvalidAccountsResponse";
    FederatedAuthUserInfoRequestIssueReason2["NoReturningUserFromFetchedAccounts"] = "NoReturningUserFromFetchedAccounts";
  })(FederatedAuthUserInfoRequestIssueReason = Audits2.FederatedAuthUserInfoRequestIssueReason || (Audits2.FederatedAuthUserInfoRequestIssueReason = {}));
  let EmailVerificationRequestIssueReason;
  ((EmailVerificationRequestIssueReason2) => {
    EmailVerificationRequestIssueReason2["InvalidEmail"] = "InvalidEmail";
    EmailVerificationRequestIssueReason2["DnsFetchFailed"] = "DnsFetchFailed";
    EmailVerificationRequestIssueReason2["DnsInvalidRecord"] = "DnsInvalidRecord";
    EmailVerificationRequestIssueReason2["WellKnownHttpNotFound"] = "WellKnownHttpNotFound";
    EmailVerificationRequestIssueReason2["WellKnownNoResponse"] = "WellKnownNoResponse";
    EmailVerificationRequestIssueReason2["WellKnownInvalidResponse"] = "WellKnownInvalidResponse";
    EmailVerificationRequestIssueReason2["WellKnownListEmpty"] = "WellKnownListEmpty";
    EmailVerificationRequestIssueReason2["WellKnownInvalidContentType"] = "WellKnownInvalidContentType";
    EmailVerificationRequestIssueReason2["WellKnownMissingIssuanceEndpoint"] = "WellKnownMissingIssuanceEndpoint";
    EmailVerificationRequestIssueReason2["WellKnownIssuanceEndpointCrossOrigin"] = "WellKnownIssuanceEndpointCrossOrigin";
    EmailVerificationRequestIssueReason2["WellKnownUnsupportedSigningAlgorithm"] = "WellKnownUnsupportedSigningAlgorithm";
    EmailVerificationRequestIssueReason2["TokenHttpNotFound"] = "TokenHttpNotFound";
    EmailVerificationRequestIssueReason2["TokenNoResponse"] = "TokenNoResponse";
    EmailVerificationRequestIssueReason2["TokenInvalidResponse"] = "TokenInvalidResponse";
    EmailVerificationRequestIssueReason2["TokenInvalidContentType"] = "TokenInvalidContentType";
    EmailVerificationRequestIssueReason2["TokenMalformedSdJwt"] = "TokenMalformedSdJwt";
    EmailVerificationRequestIssueReason2["TokenInvalidSdJwt"] = "TokenInvalidSdJwt";
    EmailVerificationRequestIssueReason2["KeyBindingSigningFailed"] = "KeyBindingSigningFailed";
    EmailVerificationRequestIssueReason2["RpOriginIsOpaque"] = "RpOriginIsOpaque";
    EmailVerificationRequestIssueReason2["WellKnownMissingAccountsEndpoint"] = "WellKnownMissingAccountsEndpoint";
    EmailVerificationRequestIssueReason2["UserLoggedOut"] = "UserLoggedOut";
    EmailVerificationRequestIssueReason2["WellKnownAccountsEndpointCrossOrigin"] = "WellKnownAccountsEndpointCrossOrigin";
    EmailVerificationRequestIssueReason2["AccountsHttpNotFound"] = "AccountsHttpNotFound";
    EmailVerificationRequestIssueReason2["AccountsNoResponse"] = "AccountsNoResponse";
    EmailVerificationRequestIssueReason2["AccountsInvalidResponse"] = "AccountsInvalidResponse";
    EmailVerificationRequestIssueReason2["AccountsInvalidContentType"] = "AccountsInvalidContentType";
    EmailVerificationRequestIssueReason2["AccountsEmptyList"] = "AccountsEmptyList";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownHttpNotFound"] = "EmailVerificationWellKnownHttpNotFound";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownNoResponse"] = "EmailVerificationWellKnownNoResponse";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownInvalidResponse"] = "EmailVerificationWellKnownInvalidResponse";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownInvalidContentType"] = "EmailVerificationWellKnownInvalidContentType";
    EmailVerificationRequestIssueReason2["JwksHttpNotFound"] = "JwksHttpNotFound";
    EmailVerificationRequestIssueReason2["JwksInvalidResponse"] = "JwksInvalidResponse";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtUnsupportedHeaderAlg"] = "TokenVerificationSdJwtUnsupportedHeaderAlg";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidTyp"] = "TokenVerificationSdJwtInvalidTyp";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingIss"] = "TokenVerificationSdJwtMissingIss";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingIat"] = "TokenVerificationSdJwtMissingIat";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingCnf"] = "TokenVerificationSdJwtMissingCnf";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingEmail"] = "TokenVerificationSdJwtMissingEmail";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidIssuedAt"] = "TokenVerificationSdJwtInvalidIssuedAt";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidIssuer"] = "TokenVerificationSdJwtInvalidIssuer";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtJwksMissingKeys"] = "TokenVerificationSdJwtJwksMissingKeys";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtSignatureFailed"] = "TokenVerificationSdJwtSignatureFailed";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidEmailVerified"] = "TokenVerificationSdJwtInvalidEmailVerified";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidEmail"] = "TokenVerificationSdJwtInvalidEmail";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidHolderKey"] = "TokenVerificationSdJwtInvalidHolderKey";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidTyp"] = "TokenVerificationKbInvalidTyp";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingAud"] = "TokenVerificationKbMissingAud";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingNonce"] = "TokenVerificationKbMissingNonce";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingIat"] = "TokenVerificationKbMissingIat";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingSdHash"] = "TokenVerificationKbMissingSdHash";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidIssuedAt"] = "TokenVerificationKbInvalidIssuedAt";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidAudience"] = "TokenVerificationKbInvalidAudience";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidNonce"] = "TokenVerificationKbInvalidNonce";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidSdHash"] = "TokenVerificationKbInvalidSdHash";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingCnf"] = "TokenVerificationKbMissingCnf";
    EmailVerificationRequestIssueReason2["TokenVerificationKbSignatureFailed"] = "TokenVerificationKbSignatureFailed";
    EmailVerificationRequestIssueReason2["CrossOriginIframeNotSupported"] = "CrossOriginIframeNotSupported";
  })(EmailVerificationRequestIssueReason = Audits2.EmailVerificationRequestIssueReason || (Audits2.EmailVerificationRequestIssueReason = {}));
  let PartitioningBlobURLInfo;
  ((PartitioningBlobURLInfo2) => {
    PartitioningBlobURLInfo2["BlockedCrossPartitionFetching"] = "BlockedCrossPartitionFetching";
    PartitioningBlobURLInfo2["EnforceNoopenerForNavigation"] = "EnforceNoopenerForNavigation";
  })(PartitioningBlobURLInfo = Audits2.PartitioningBlobURLInfo || (Audits2.PartitioningBlobURLInfo = {}));
  let ElementAccessibilityIssueReason;
  ((ElementAccessibilityIssueReason2) => {
    ElementAccessibilityIssueReason2["DisallowedSelectChild"] = "DisallowedSelectChild";
    ElementAccessibilityIssueReason2["DisallowedOptGroupChild"] = "DisallowedOptGroupChild";
    ElementAccessibilityIssueReason2["NonPhrasingContentOptionChild"] = "NonPhrasingContentOptionChild";
    ElementAccessibilityIssueReason2["InteractiveContentOptionChild"] = "InteractiveContentOptionChild";
    ElementAccessibilityIssueReason2["InteractiveContentLegendChild"] = "InteractiveContentLegendChild";
    ElementAccessibilityIssueReason2["InteractiveContentSummaryDescendant"] = "InteractiveContentSummaryDescendant";
    ElementAccessibilityIssueReason2["AnchorMenuDescendant"] = "AnchorMenuDescendant";
    ElementAccessibilityIssueReason2["InteractiveContentMenuDescendant"] = "InteractiveContentMenuDescendant";
    ElementAccessibilityIssueReason2["TextMenuDescendant"] = "TextMenuDescendant";
  })(ElementAccessibilityIssueReason = Audits2.ElementAccessibilityIssueReason || (Audits2.ElementAccessibilityIssueReason = {}));
  let StyleSheetLoadingIssueReason;
  ((StyleSheetLoadingIssueReason2) => {
    StyleSheetLoadingIssueReason2["LateImportRule"] = "LateImportRule";
    StyleSheetLoadingIssueReason2["RequestFailed"] = "RequestFailed";
  })(StyleSheetLoadingIssueReason = Audits2.StyleSheetLoadingIssueReason || (Audits2.StyleSheetLoadingIssueReason = {}));
  let PropertyRuleIssueReason;
  ((PropertyRuleIssueReason2) => {
    PropertyRuleIssueReason2["InvalidSyntax"] = "InvalidSyntax";
    PropertyRuleIssueReason2["InvalidInitialValue"] = "InvalidInitialValue";
    PropertyRuleIssueReason2["InvalidInherits"] = "InvalidInherits";
    PropertyRuleIssueReason2["InvalidName"] = "InvalidName";
  })(PropertyRuleIssueReason = Audits2.PropertyRuleIssueReason || (Audits2.PropertyRuleIssueReason = {}));
  let PermissionElementIssueType;
  ((PermissionElementIssueType2) => {
    PermissionElementIssueType2["InvalidType"] = "InvalidType";
    PermissionElementIssueType2["FencedFrameDisallowed"] = "FencedFrameDisallowed";
    PermissionElementIssueType2["CspFrameAncestorsMissing"] = "CspFrameAncestorsMissing";
    PermissionElementIssueType2["PermissionsPolicyBlocked"] = "PermissionsPolicyBlocked";
    PermissionElementIssueType2["PaddingRightUnsupported"] = "PaddingRightUnsupported";
    PermissionElementIssueType2["PaddingBottomUnsupported"] = "PaddingBottomUnsupported";
    PermissionElementIssueType2["InsetBoxShadowUnsupported"] = "InsetBoxShadowUnsupported";
    PermissionElementIssueType2["RequestInProgress"] = "RequestInProgress";
    PermissionElementIssueType2["UntrustedEvent"] = "UntrustedEvent";
    PermissionElementIssueType2["RegistrationFailed"] = "RegistrationFailed";
    PermissionElementIssueType2["TypeNotSupported"] = "TypeNotSupported";
    PermissionElementIssueType2["InvalidTypeActivation"] = "InvalidTypeActivation";
    PermissionElementIssueType2["SecurityChecksFailed"] = "SecurityChecksFailed";
    PermissionElementIssueType2["ActivationDisabled"] = "ActivationDisabled";
    PermissionElementIssueType2["GeolocationDeprecated"] = "GeolocationDeprecated";
    PermissionElementIssueType2["InvalidDisplayStyle"] = "InvalidDisplayStyle";
    PermissionElementIssueType2["NonOpaqueColor"] = "NonOpaqueColor";
    PermissionElementIssueType2["LowContrast"] = "LowContrast";
    PermissionElementIssueType2["FontSizeTooSmall"] = "FontSizeTooSmall";
    PermissionElementIssueType2["FontSizeTooLarge"] = "FontSizeTooLarge";
    PermissionElementIssueType2["InvalidSizeValue"] = "InvalidSizeValue";
    PermissionElementIssueType2["NonSecureContext"] = "NonSecureContext";
    PermissionElementIssueType2["MissingTransientUserActivation"] = "MissingTransientUserActivation";
  })(PermissionElementIssueType = Audits2.PermissionElementIssueType || (Audits2.PermissionElementIssueType = {}));
  let WebInstallIssueReason;
  ((WebInstallIssueReason2) => {
    WebInstallIssueReason2["ManifestParsingOrNetworkError"] = "ManifestParsingOrNetworkError";
    WebInstallIssueReason2["StartUrlInvalid"] = "StartUrlInvalid";
    WebInstallIssueReason2["ManifestMissingNameOrShortName"] = "ManifestMissingNameOrShortName";
    WebInstallIssueReason2["ManifestMissingId"] = "ManifestMissingId";
    WebInstallIssueReason2["NoManifest"] = "NoManifest";
    WebInstallIssueReason2["ManifestNetworkError"] = "ManifestNetworkError";
    WebInstallIssueReason2["ManifestParsingError"] = "ManifestParsingError";
    WebInstallIssueReason2["ManifestInvalidContentType"] = "ManifestInvalidContentType";
    WebInstallIssueReason2["ManifestRedirectNotAllowed"] = "ManifestRedirectNotAllowed";
  })(WebInstallIssueReason = Audits2.WebInstallIssueReason || (Audits2.WebInstallIssueReason = {}));
  let HapticsIssueReason;
  ((HapticsIssueReason2) => {
    HapticsIssueReason2["PermissionsPolicyBlocked"] = "PermissionsPolicyBlocked";
    HapticsIssueReason2["UserActivationRequired"] = "UserActivationRequired";
  })(HapticsIssueReason = Audits2.HapticsIssueReason || (Audits2.HapticsIssueReason = {}));
  let WebMCPToolRejectionReason;
  ((WebMCPToolRejectionReason2) => {
    WebMCPToolRejectionReason2["Unspecified"] = "Unspecified";
    WebMCPToolRejectionReason2["Security"] = "Security";
    WebMCPToolRejectionReason2["Throttling"] = "Throttling";
    WebMCPToolRejectionReason2["Quality"] = "Quality";
    WebMCPToolRejectionReason2["ScanPending"] = "ScanPending";
  })(WebMCPToolRejectionReason = Audits2.WebMCPToolRejectionReason || (Audits2.WebMCPToolRejectionReason = {}));
  let BuiltInAIApi;
  ((BuiltInAIApi2) => {
    BuiltInAIApi2["Translator"] = "Translator";
    BuiltInAIApi2["LanguageDetector"] = "LanguageDetector";
    BuiltInAIApi2["LanguageModel"] = "LanguageModel";
    BuiltInAIApi2["Summarizer"] = "Summarizer";
    BuiltInAIApi2["Writer"] = "Writer";
    BuiltInAIApi2["Rewriter"] = "Rewriter";
    BuiltInAIApi2["Proofreader"] = "Proofreader";
  })(BuiltInAIApi = Audits2.BuiltInAIApi || (Audits2.BuiltInAIApi = {}));
  let BuiltInAIIssueReason;
  ((BuiltInAIIssueReason2) => {
    BuiltInAIIssueReason2["UnsupportedLanguage"] = "UnsupportedLanguage";
    BuiltInAIIssueReason2["UnsupportedDevice"] = "UnsupportedDevice";
    BuiltInAIIssueReason2["DisallowedByPolicy"] = "DisallowedByPolicy";
    BuiltInAIIssueReason2["InvalidStoragePartition"] = "InvalidStoragePartition";
    BuiltInAIIssueReason2["Offline"] = "Offline";
    BuiltInAIIssueReason2["DataSaverEnabled"] = "DataSaverEnabled";
    BuiltInAIIssueReason2["MeteredConnectionBlocked"] = "MeteredConnectionBlocked";
    BuiltInAIIssueReason2["DownloadFailed"] = "DownloadFailed";
    BuiltInAIIssueReason2["InsufficientDiskSpace"] = "InsufficientDiskSpace";
    BuiltInAIIssueReason2["LanguagePackLimitExceeded"] = "LanguagePackLimitExceeded";
    BuiltInAIIssueReason2["ServiceLimitExceeded"] = "ServiceLimitExceeded";
    BuiltInAIIssueReason2["InitializationFailed"] = "InitializationFailed";
    BuiltInAIIssueReason2["DisabledByUserSetting"] = "DisabledByUserSetting";
    BuiltInAIIssueReason2["ModelNotAvailable"] = "ModelNotAvailable";
  })(BuiltInAIIssueReason = Audits2.BuiltInAIIssueReason || (Audits2.BuiltInAIIssueReason = {}));
  let InspectorIssueCode;
  ((InspectorIssueCode2) => {
    InspectorIssueCode2["CookieIssue"] = "CookieIssue";
    InspectorIssueCode2["MixedContentIssue"] = "MixedContentIssue";
    InspectorIssueCode2["BlockedByResponseIssue"] = "BlockedByResponseIssue";
    InspectorIssueCode2["HeavyAdIssue"] = "HeavyAdIssue";
    InspectorIssueCode2["ContentSecurityPolicyIssue"] = "ContentSecurityPolicyIssue";
    InspectorIssueCode2["SharedArrayBufferIssue"] = "SharedArrayBufferIssue";
    InspectorIssueCode2["CorsIssue"] = "CorsIssue";
    InspectorIssueCode2["QuirksModeIssue"] = "QuirksModeIssue";
    InspectorIssueCode2["PartitioningBlobURLIssue"] = "PartitioningBlobURLIssue";
    InspectorIssueCode2["NavigatorUserAgentIssue"] = "NavigatorUserAgentIssue";
    InspectorIssueCode2["GenericIssue"] = "GenericIssue";
    InspectorIssueCode2["DeprecationIssue"] = "DeprecationIssue";
    InspectorIssueCode2["ClientHintIssue"] = "ClientHintIssue";
    InspectorIssueCode2["FederatedAuthRequestIssue"] = "FederatedAuthRequestIssue";
    InspectorIssueCode2["BounceTrackingIssue"] = "BounceTrackingIssue";
    InspectorIssueCode2["CookieDeprecationMetadataIssue"] = "CookieDeprecationMetadataIssue";
    InspectorIssueCode2["StylesheetLoadingIssue"] = "StylesheetLoadingIssue";
    InspectorIssueCode2["FederatedAuthUserInfoRequestIssue"] = "FederatedAuthUserInfoRequestIssue";
    InspectorIssueCode2["PropertyRuleIssue"] = "PropertyRuleIssue";
    InspectorIssueCode2["SharedDictionaryIssue"] = "SharedDictionaryIssue";
    InspectorIssueCode2["ElementAccessibilityIssue"] = "ElementAccessibilityIssue";
    InspectorIssueCode2["SRIMessageSignatureIssue"] = "SRIMessageSignatureIssue";
    InspectorIssueCode2["UnencodedDigestIssue"] = "UnencodedDigestIssue";
    InspectorIssueCode2["ConnectionAllowlistIssue"] = "ConnectionAllowlistIssue";
    InspectorIssueCode2["PermissionElementIssue"] = "PermissionElementIssue";
    InspectorIssueCode2["PerformanceIssue"] = "PerformanceIssue";
    InspectorIssueCode2["SelectivePermissionsInterventionIssue"] = "SelectivePermissionsInterventionIssue";
    InspectorIssueCode2["EmailVerificationRequestIssue"] = "EmailVerificationRequestIssue";
    InspectorIssueCode2["LazyLoadImageIssue"] = "LazyLoadImageIssue";
    InspectorIssueCode2["WebInstallIssue"] = "WebInstallIssue";
    InspectorIssueCode2["ViewportFitCoverMissingSafeAreaInsetTopIssue"] = "ViewportFitCoverMissingSafeAreaInsetTopIssue";
    InspectorIssueCode2["WebMCPToolRejectionIssue"] = "WebMCPToolRejectionIssue";
    InspectorIssueCode2["BuiltInAIIssue"] = "BuiltInAIIssue";
    InspectorIssueCode2["HapticsIssue"] = "HapticsIssue";
  })(InspectorIssueCode = Audits2.InspectorIssueCode || (Audits2.InspectorIssueCode = {}));
  let GetEncodedResponseRequestEncoding;
  ((GetEncodedResponseRequestEncoding2) => {
    GetEncodedResponseRequestEncoding2["Webp"] = "webp";
    GetEncodedResponseRequestEncoding2["Jpeg"] = "jpeg";
    GetEncodedResponseRequestEncoding2["Png"] = "png";
  })(GetEncodedResponseRequestEncoding = Audits2.GetEncodedResponseRequestEncoding || (Audits2.GetEncodedResponseRequestEncoding = {}));
})(Audits || (Audits = {}));
var Autofill;
((Autofill2) => {
  let FillingStrategy;
  ((FillingStrategy2) => {
    FillingStrategy2["AutocompleteAttribute"] = "autocompleteAttribute";
    FillingStrategy2["AutofillInferred"] = "autofillInferred";
  })(FillingStrategy = Autofill2.FillingStrategy || (Autofill2.FillingStrategy = {}));
})(Autofill || (Autofill = {}));
var BackgroundService;
((BackgroundService2) => {
  let ServiceName;
  ((ServiceName2) => {
    ServiceName2["BackgroundFetch"] = "backgroundFetch";
    ServiceName2["BackgroundSync"] = "backgroundSync";
    ServiceName2["PushMessaging"] = "pushMessaging";
    ServiceName2["Notifications"] = "notifications";
    ServiceName2["PaymentHandler"] = "paymentHandler";
    ServiceName2["PeriodicBackgroundSync"] = "periodicBackgroundSync";
  })(ServiceName = BackgroundService2.ServiceName || (BackgroundService2.ServiceName = {}));
})(BackgroundService || (BackgroundService = {}));
var Browser;
((Browser2) => {
  let WindowState;
  ((WindowState2) => {
    WindowState2["Normal"] = "normal";
    WindowState2["Minimized"] = "minimized";
    WindowState2["Maximized"] = "maximized";
    WindowState2["Fullscreen"] = "fullscreen";
  })(WindowState = Browser2.WindowState || (Browser2.WindowState = {}));
  let PermissionType;
  ((PermissionType2) => {
    PermissionType2["Ar"] = "ar";
    PermissionType2["AudioCapture"] = "audioCapture";
    PermissionType2["AutomaticFullscreen"] = "automaticFullscreen";
    PermissionType2["BackgroundFetch"] = "backgroundFetch";
    PermissionType2["BackgroundSync"] = "backgroundSync";
    PermissionType2["CameraPanTiltZoom"] = "cameraPanTiltZoom";
    PermissionType2["CapturedSurfaceControl"] = "capturedSurfaceControl";
    PermissionType2["ClipboardReadWrite"] = "clipboardReadWrite";
    PermissionType2["ClipboardSanitizedWrite"] = "clipboardSanitizedWrite";
    PermissionType2["DisplayCapture"] = "displayCapture";
    PermissionType2["DurableStorage"] = "durableStorage";
    PermissionType2["Geolocation"] = "geolocation";
    PermissionType2["HandTracking"] = "handTracking";
    PermissionType2["IdleDetection"] = "idleDetection";
    PermissionType2["KeyboardLock"] = "keyboardLock";
    PermissionType2["LocalFonts"] = "localFonts";
    PermissionType2["LocalNetwork"] = "localNetwork";
    PermissionType2["LocalNetworkAccess"] = "localNetworkAccess";
    PermissionType2["LoopbackNetwork"] = "loopbackNetwork";
    PermissionType2["Midi"] = "midi";
    PermissionType2["MidiSysex"] = "midiSysex";
    PermissionType2["Nfc"] = "nfc";
    PermissionType2["Notifications"] = "notifications";
    PermissionType2["PaymentHandler"] = "paymentHandler";
    PermissionType2["PeriodicBackgroundSync"] = "periodicBackgroundSync";
    PermissionType2["PointerLock"] = "pointerLock";
    PermissionType2["ProtectedMediaIdentifier"] = "protectedMediaIdentifier";
    PermissionType2["Sensors"] = "sensors";
    PermissionType2["SmartCard"] = "smartCard";
    PermissionType2["SpeakerSelection"] = "speakerSelection";
    PermissionType2["StorageAccess"] = "storageAccess";
    PermissionType2["VideoCapture"] = "videoCapture";
    PermissionType2["Vr"] = "vr";
    PermissionType2["WakeLockScreen"] = "wakeLockScreen";
    PermissionType2["WakeLockSystem"] = "wakeLockSystem";
    PermissionType2["WebAppInstallation"] = "webAppInstallation";
    PermissionType2["WebPrinting"] = "webPrinting";
    PermissionType2["WindowManagement"] = "windowManagement";
  })(PermissionType = Browser2.PermissionType || (Browser2.PermissionType = {}));
  let PermissionSetting;
  ((PermissionSetting2) => {
    PermissionSetting2["Granted"] = "granted";
    PermissionSetting2["Denied"] = "denied";
    PermissionSetting2["Prompt"] = "prompt";
  })(PermissionSetting = Browser2.PermissionSetting || (Browser2.PermissionSetting = {}));
  let BrowserCommandId;
  ((BrowserCommandId2) => {
    BrowserCommandId2["OpenTabSearch"] = "openTabSearch";
    BrowserCommandId2["CloseTabSearch"] = "closeTabSearch";
    BrowserCommandId2["OpenGlic"] = "openGlic";
  })(BrowserCommandId = Browser2.BrowserCommandId || (Browser2.BrowserCommandId = {}));
  let SetDownloadBehaviorRequestBehavior;
  ((SetDownloadBehaviorRequestBehavior2) => {
    SetDownloadBehaviorRequestBehavior2["Deny"] = "deny";
    SetDownloadBehaviorRequestBehavior2["Allow"] = "allow";
    SetDownloadBehaviorRequestBehavior2["AllowAndName"] = "allowAndName";
    SetDownloadBehaviorRequestBehavior2["Default"] = "default";
  })(SetDownloadBehaviorRequestBehavior = Browser2.SetDownloadBehaviorRequestBehavior || (Browser2.SetDownloadBehaviorRequestBehavior = {}));
  let DownloadProgressEventState;
  ((DownloadProgressEventState2) => {
    DownloadProgressEventState2["InProgress"] = "inProgress";
    DownloadProgressEventState2["Completed"] = "completed";
    DownloadProgressEventState2["Canceled"] = "canceled";
  })(DownloadProgressEventState = Browser2.DownloadProgressEventState || (Browser2.DownloadProgressEventState = {}));
})(Browser || (Browser = {}));
var CSS;
((CSS2) => {
  let StyleSheetOrigin;
  ((StyleSheetOrigin2) => {
    StyleSheetOrigin2["Injected"] = "injected";
    StyleSheetOrigin2["UserAgent"] = "user-agent";
    StyleSheetOrigin2["Inspector"] = "inspector";
    StyleSheetOrigin2["Regular"] = "regular";
  })(StyleSheetOrigin = CSS2.StyleSheetOrigin || (CSS2.StyleSheetOrigin = {}));
  let CSSRuleType;
  ((CSSRuleType2) => {
    CSSRuleType2["MediaRule"] = "MediaRule";
    CSSRuleType2["SupportsRule"] = "SupportsRule";
    CSSRuleType2["ContainerRule"] = "ContainerRule";
    CSSRuleType2["LayerRule"] = "LayerRule";
    CSSRuleType2["ScopeRule"] = "ScopeRule";
    CSSRuleType2["StyleRule"] = "StyleRule";
    CSSRuleType2["StartingStyleRule"] = "StartingStyleRule";
    CSSRuleType2["NavigationRule"] = "NavigationRule";
  })(CSSRuleType = CSS2.CSSRuleType || (CSS2.CSSRuleType = {}));
  let CSSMediaSource;
  ((CSSMediaSource2) => {
    CSSMediaSource2["MediaRule"] = "mediaRule";
    CSSMediaSource2["ImportRule"] = "importRule";
    CSSMediaSource2["LinkedSheet"] = "linkedSheet";
    CSSMediaSource2["InlineSheet"] = "inlineSheet";
  })(CSSMediaSource = CSS2.CSSMediaSource || (CSS2.CSSMediaSource = {}));
  let CSSAtRuleType;
  ((CSSAtRuleType2) => {
    CSSAtRuleType2["FontFace"] = "font-face";
    CSSAtRuleType2["FontFeatureValues"] = "font-feature-values";
    CSSAtRuleType2["FontPaletteValues"] = "font-palette-values";
    CSSAtRuleType2["CounterStyle"] = "counter-style";
  })(CSSAtRuleType = CSS2.CSSAtRuleType || (CSS2.CSSAtRuleType = {}));
  let CSSAtRuleSubsection;
  ((CSSAtRuleSubsection2) => {
    CSSAtRuleSubsection2["Swash"] = "swash";
    CSSAtRuleSubsection2["Annotation"] = "annotation";
    CSSAtRuleSubsection2["Ornaments"] = "ornaments";
    CSSAtRuleSubsection2["Stylistic"] = "stylistic";
    CSSAtRuleSubsection2["Styleset"] = "styleset";
    CSSAtRuleSubsection2["CharacterVariant"] = "character-variant";
  })(CSSAtRuleSubsection = CSS2.CSSAtRuleSubsection || (CSS2.CSSAtRuleSubsection = {}));
})(CSS || (CSS = {}));
var CacheStorage;
((CacheStorage2) => {
  let CachedResponseType;
  ((CachedResponseType2) => {
    CachedResponseType2["Basic"] = "basic";
    CachedResponseType2["Cors"] = "cors";
    CachedResponseType2["Default"] = "default";
    CachedResponseType2["Error"] = "error";
    CachedResponseType2["OpaqueResponse"] = "opaqueResponse";
    CachedResponseType2["OpaqueRedirect"] = "opaqueRedirect";
  })(CachedResponseType = CacheStorage2.CachedResponseType || (CacheStorage2.CachedResponseType = {}));
})(CacheStorage || (CacheStorage = {}));
var DOM;
((DOM2) => {
  let PseudoType;
  ((PseudoType2) => {
    PseudoType2["FirstLine"] = "first-line";
    PseudoType2["FirstLetter"] = "first-letter";
    PseudoType2["Checkmark"] = "checkmark";
    PseudoType2["Before"] = "before";
    PseudoType2["After"] = "after";
    PseudoType2["ExpandIcon"] = "expand-icon";
    PseudoType2["PickerIcon"] = "picker-icon";
    PseudoType2["InterestButton"] = "interest-button";
    PseudoType2["Marker"] = "marker";
    PseudoType2["Backdrop"] = "backdrop";
    PseudoType2["Column"] = "column";
    PseudoType2["Selection"] = "selection";
    PseudoType2["SearchText"] = "search-text";
    PseudoType2["TargetText"] = "target-text";
    PseudoType2["SpellingError"] = "spelling-error";
    PseudoType2["GrammarError"] = "grammar-error";
    PseudoType2["Highlight"] = "highlight";
    PseudoType2["FirstLineInherited"] = "first-line-inherited";
    PseudoType2["ScrollMarker"] = "scroll-marker";
    PseudoType2["ScrollMarkerGroup"] = "scroll-marker-group";
    PseudoType2["ScrollButton"] = "scroll-button";
    PseudoType2["Scrollbar"] = "scrollbar";
    PseudoType2["ScrollbarThumb"] = "scrollbar-thumb";
    PseudoType2["ScrollbarButton"] = "scrollbar-button";
    PseudoType2["ScrollbarTrack"] = "scrollbar-track";
    PseudoType2["ScrollbarTrackPiece"] = "scrollbar-track-piece";
    PseudoType2["ScrollbarCorner"] = "scrollbar-corner";
    PseudoType2["Resizer"] = "resizer";
    PseudoType2["InputListButton"] = "input-list-button";
    PseudoType2["ViewTransition"] = "view-transition";
    PseudoType2["ViewTransitionGroup"] = "view-transition-group";
    PseudoType2["ViewTransitionImagePair"] = "view-transition-image-pair";
    PseudoType2["ViewTransitionGroupChildren"] = "view-transition-group-children";
    PseudoType2["ViewTransitionOld"] = "view-transition-old";
    PseudoType2["ViewTransitionNew"] = "view-transition-new";
    PseudoType2["Placeholder"] = "placeholder";
    PseudoType2["FileSelectorButton"] = "file-selector-button";
    PseudoType2["DetailsContent"] = "details-content";
    PseudoType2["Picker"] = "picker";
    PseudoType2["SelectListbox"] = "select-listbox";
    PseudoType2["PermissionIcon"] = "permission-icon";
    PseudoType2["OverscrollAreaParent"] = "overscroll-area-parent";
    PseudoType2["Skeleton"] = "skeleton";
  })(PseudoType = DOM2.PseudoType || (DOM2.PseudoType = {}));
  let ShadowRootType;
  ((ShadowRootType2) => {
    ShadowRootType2["UserAgent"] = "user-agent";
    ShadowRootType2["Open"] = "open";
    ShadowRootType2["Closed"] = "closed";
  })(ShadowRootType = DOM2.ShadowRootType || (DOM2.ShadowRootType = {}));
  let CompatibilityMode;
  ((CompatibilityMode2) => {
    CompatibilityMode2["QuirksMode"] = "QuirksMode";
    CompatibilityMode2["LimitedQuirksMode"] = "LimitedQuirksMode";
    CompatibilityMode2["NoQuirksMode"] = "NoQuirksMode";
  })(CompatibilityMode = DOM2.CompatibilityMode || (DOM2.CompatibilityMode = {}));
  let PhysicalAxes;
  ((PhysicalAxes2) => {
    PhysicalAxes2["Horizontal"] = "Horizontal";
    PhysicalAxes2["Vertical"] = "Vertical";
    PhysicalAxes2["Both"] = "Both";
  })(PhysicalAxes = DOM2.PhysicalAxes || (DOM2.PhysicalAxes = {}));
  let LogicalAxes;
  ((LogicalAxes2) => {
    LogicalAxes2["Inline"] = "Inline";
    LogicalAxes2["Block"] = "Block";
    LogicalAxes2["Both"] = "Both";
  })(LogicalAxes = DOM2.LogicalAxes || (DOM2.LogicalAxes = {}));
  let ScrollOrientation;
  ((ScrollOrientation2) => {
    ScrollOrientation2["Horizontal"] = "horizontal";
    ScrollOrientation2["Vertical"] = "vertical";
  })(ScrollOrientation = DOM2.ScrollOrientation || (DOM2.ScrollOrientation = {}));
  let EnableRequestIncludeWhitespace;
  ((EnableRequestIncludeWhitespace2) => {
    EnableRequestIncludeWhitespace2["None"] = "none";
    EnableRequestIncludeWhitespace2["All"] = "all";
  })(EnableRequestIncludeWhitespace = DOM2.EnableRequestIncludeWhitespace || (DOM2.EnableRequestIncludeWhitespace = {}));
  let GetElementByRelationRequestRelation;
  ((GetElementByRelationRequestRelation2) => {
    GetElementByRelationRequestRelation2["PopoverTarget"] = "PopoverTarget";
    GetElementByRelationRequestRelation2["InterestTarget"] = "InterestTarget";
    GetElementByRelationRequestRelation2["CommandFor"] = "CommandFor";
  })(GetElementByRelationRequestRelation = DOM2.GetElementByRelationRequestRelation || (DOM2.GetElementByRelationRequestRelation = {}));
  let SetTextMarkerRequestType;
  ((SetTextMarkerRequestType2) => {
    SetTextMarkerRequestType2["Spelling"] = "spelling";
    SetTextMarkerRequestType2["Grammar"] = "grammar";
  })(SetTextMarkerRequestType = DOM2.SetTextMarkerRequestType || (DOM2.SetTextMarkerRequestType = {}));
})(DOM || (DOM = {}));
var DOMDebugger;
((DOMDebugger2) => {
  let DOMBreakpointType;
  ((DOMBreakpointType2) => {
    DOMBreakpointType2["SubtreeModified"] = "subtree-modified";
    DOMBreakpointType2["AttributeModified"] = "attribute-modified";
    DOMBreakpointType2["NodeRemoved"] = "node-removed";
  })(DOMBreakpointType = DOMDebugger2.DOMBreakpointType || (DOMDebugger2.DOMBreakpointType = {}));
  let CSPViolationType;
  ((CSPViolationType2) => {
    CSPViolationType2["TrustedtypeSinkViolation"] = "trustedtype-sink-violation";
    CSPViolationType2["TrustedtypePolicyViolation"] = "trustedtype-policy-violation";
  })(CSPViolationType = DOMDebugger2.CSPViolationType || (DOMDebugger2.CSPViolationType = {}));
})(DOMDebugger || (DOMDebugger = {}));
var Emulation;
((Emulation2) => {
  let ScreenOrientationType;
  ((ScreenOrientationType2) => {
    ScreenOrientationType2["PortraitPrimary"] = "portraitPrimary";
    ScreenOrientationType2["PortraitSecondary"] = "portraitSecondary";
    ScreenOrientationType2["LandscapePrimary"] = "landscapePrimary";
    ScreenOrientationType2["LandscapeSecondary"] = "landscapeSecondary";
  })(ScreenOrientationType = Emulation2.ScreenOrientationType || (Emulation2.ScreenOrientationType = {}));
  let DisplayFeatureOrientation;
  ((DisplayFeatureOrientation2) => {
    DisplayFeatureOrientation2["Vertical"] = "vertical";
    DisplayFeatureOrientation2["Horizontal"] = "horizontal";
  })(DisplayFeatureOrientation = Emulation2.DisplayFeatureOrientation || (Emulation2.DisplayFeatureOrientation = {}));
  let DevicePostureType;
  ((DevicePostureType2) => {
    DevicePostureType2["Continuous"] = "continuous";
    DevicePostureType2["Folded"] = "folded";
  })(DevicePostureType = Emulation2.DevicePostureType || (Emulation2.DevicePostureType = {}));
  let VirtualTimePolicy;
  ((VirtualTimePolicy2) => {
    VirtualTimePolicy2["Advance"] = "advance";
    VirtualTimePolicy2["Pause"] = "pause";
    VirtualTimePolicy2["PauseIfNetworkFetchesPending"] = "pauseIfNetworkFetchesPending";
  })(VirtualTimePolicy = Emulation2.VirtualTimePolicy || (Emulation2.VirtualTimePolicy = {}));
  let SensorType;
  ((SensorType2) => {
    SensorType2["AbsoluteOrientation"] = "absolute-orientation";
    SensorType2["Accelerometer"] = "accelerometer";
    SensorType2["AmbientLight"] = "ambient-light";
    SensorType2["Gravity"] = "gravity";
    SensorType2["Gyroscope"] = "gyroscope";
    SensorType2["LinearAcceleration"] = "linear-acceleration";
    SensorType2["Magnetometer"] = "magnetometer";
    SensorType2["RelativeOrientation"] = "relative-orientation";
  })(SensorType = Emulation2.SensorType || (Emulation2.SensorType = {}));
  let PressureSource;
  ((PressureSource2) => {
    PressureSource2["Cpu"] = "cpu";
  })(PressureSource = Emulation2.PressureSource || (Emulation2.PressureSource = {}));
  let PressureState;
  ((PressureState2) => {
    PressureState2["Nominal"] = "nominal";
    PressureState2["Fair"] = "fair";
    PressureState2["Serious"] = "serious";
    PressureState2["Critical"] = "critical";
  })(PressureState = Emulation2.PressureState || (Emulation2.PressureState = {}));
  let DisabledImageType;
  ((DisabledImageType2) => {
    DisabledImageType2["Avif"] = "avif";
    DisabledImageType2["Jxl"] = "jxl";
    DisabledImageType2["Webp"] = "webp";
  })(DisabledImageType = Emulation2.DisabledImageType || (Emulation2.DisabledImageType = {}));
  let SetDeviceMetricsOverrideRequestScrollbarType;
  ((SetDeviceMetricsOverrideRequestScrollbarType2) => {
    SetDeviceMetricsOverrideRequestScrollbarType2["Overlay"] = "overlay";
    SetDeviceMetricsOverrideRequestScrollbarType2["Classic"] = "classic";
    SetDeviceMetricsOverrideRequestScrollbarType2["Default"] = "default";
  })(SetDeviceMetricsOverrideRequestScrollbarType = Emulation2.SetDeviceMetricsOverrideRequestScrollbarType || (Emulation2.SetDeviceMetricsOverrideRequestScrollbarType = {}));
  let SetDeviceMetricsOverrideRequestViewportMeta;
  ((SetDeviceMetricsOverrideRequestViewportMeta2) => {
    SetDeviceMetricsOverrideRequestViewportMeta2["Enable"] = "enable";
    SetDeviceMetricsOverrideRequestViewportMeta2["Default"] = "default";
  })(SetDeviceMetricsOverrideRequestViewportMeta = Emulation2.SetDeviceMetricsOverrideRequestViewportMeta || (Emulation2.SetDeviceMetricsOverrideRequestViewportMeta = {}));
  let SetDeviceMetricsOverrideRequestTextLayoutMode;
  ((SetDeviceMetricsOverrideRequestTextLayoutMode2) => {
    SetDeviceMetricsOverrideRequestTextLayoutMode2["Mobile"] = "mobile";
    SetDeviceMetricsOverrideRequestTextLayoutMode2["Default"] = "default";
  })(SetDeviceMetricsOverrideRequestTextLayoutMode = Emulation2.SetDeviceMetricsOverrideRequestTextLayoutMode || (Emulation2.SetDeviceMetricsOverrideRequestTextLayoutMode = {}));
  let SetEmitTouchEventsForMouseRequestConfiguration;
  ((SetEmitTouchEventsForMouseRequestConfiguration2) => {
    SetEmitTouchEventsForMouseRequestConfiguration2["Mobile"] = "mobile";
    SetEmitTouchEventsForMouseRequestConfiguration2["Desktop"] = "desktop";
  })(SetEmitTouchEventsForMouseRequestConfiguration = Emulation2.SetEmitTouchEventsForMouseRequestConfiguration || (Emulation2.SetEmitTouchEventsForMouseRequestConfiguration = {}));
  let SetEmulatedVisionDeficiencyRequestType;
  ((SetEmulatedVisionDeficiencyRequestType2) => {
    SetEmulatedVisionDeficiencyRequestType2["None"] = "none";
    SetEmulatedVisionDeficiencyRequestType2["BlurredVision"] = "blurredVision";
    SetEmulatedVisionDeficiencyRequestType2["ReducedContrast"] = "reducedContrast";
    SetEmulatedVisionDeficiencyRequestType2["Achromatopsia"] = "achromatopsia";
    SetEmulatedVisionDeficiencyRequestType2["Deuteranopia"] = "deuteranopia";
    SetEmulatedVisionDeficiencyRequestType2["Protanopia"] = "protanopia";
    SetEmulatedVisionDeficiencyRequestType2["Tritanopia"] = "tritanopia";
  })(SetEmulatedVisionDeficiencyRequestType = Emulation2.SetEmulatedVisionDeficiencyRequestType || (Emulation2.SetEmulatedVisionDeficiencyRequestType = {}));
  let SetCPUPerformanceOverrideRequestPerformanceTier;
  ((SetCPUPerformanceOverrideRequestPerformanceTier2) => {
    SetCPUPerformanceOverrideRequestPerformanceTier2["Unknown"] = "unknown";
    SetCPUPerformanceOverrideRequestPerformanceTier2["Low"] = "low";
    SetCPUPerformanceOverrideRequestPerformanceTier2["Mid"] = "mid";
    SetCPUPerformanceOverrideRequestPerformanceTier2["High"] = "high";
    SetCPUPerformanceOverrideRequestPerformanceTier2["Ultra"] = "ultra";
  })(SetCPUPerformanceOverrideRequestPerformanceTier = Emulation2.SetCPUPerformanceOverrideRequestPerformanceTier || (Emulation2.SetCPUPerformanceOverrideRequestPerformanceTier = {}));
})(Emulation || (Emulation = {}));
var Extensions;
((Extensions2) => {
  let StorageArea;
  ((StorageArea2) => {
    StorageArea2["Session"] = "session";
    StorageArea2["Local"] = "local";
    StorageArea2["Sync"] = "sync";
    StorageArea2["Managed"] = "managed";
  })(StorageArea = Extensions2.StorageArea || (Extensions2.StorageArea = {}));
})(Extensions || (Extensions = {}));
var Fetch;
((Fetch2) => {
  let RequestStage;
  ((RequestStage2) => {
    RequestStage2["Request"] = "Request";
    RequestStage2["Response"] = "Response";
  })(RequestStage = Fetch2.RequestStage || (Fetch2.RequestStage = {}));
  let AuthChallengeSource;
  ((AuthChallengeSource2) => {
    AuthChallengeSource2["Server"] = "Server";
    AuthChallengeSource2["Proxy"] = "Proxy";
  })(AuthChallengeSource = Fetch2.AuthChallengeSource || (Fetch2.AuthChallengeSource = {}));
  let AuthChallengeResponseResponse;
  ((AuthChallengeResponseResponse2) => {
    AuthChallengeResponseResponse2["Default"] = "Default";
    AuthChallengeResponseResponse2["CancelAuth"] = "CancelAuth";
    AuthChallengeResponseResponse2["ProvideCredentials"] = "ProvideCredentials";
  })(AuthChallengeResponseResponse = Fetch2.AuthChallengeResponseResponse || (Fetch2.AuthChallengeResponseResponse = {}));
})(Fetch || (Fetch = {}));
var IndexedDB;
((IndexedDB2) => {
  let KeyType;
  ((KeyType2) => {
    KeyType2["Number"] = "number";
    KeyType2["String"] = "string";
    KeyType2["Date"] = "date";
    KeyType2["Array"] = "array";
  })(KeyType = IndexedDB2.KeyType || (IndexedDB2.KeyType = {}));
  let KeyPathType;
  ((KeyPathType2) => {
    KeyPathType2["Null"] = "null";
    KeyPathType2["String"] = "string";
    KeyPathType2["Array"] = "array";
  })(KeyPathType = IndexedDB2.KeyPathType || (IndexedDB2.KeyPathType = {}));
})(IndexedDB || (IndexedDB = {}));
var Input;
((Input2) => {
  let GestureSourceType;
  ((GestureSourceType2) => {
    GestureSourceType2["Default"] = "default";
    GestureSourceType2["Touch"] = "touch";
    GestureSourceType2["Mouse"] = "mouse";
  })(GestureSourceType = Input2.GestureSourceType || (Input2.GestureSourceType = {}));
  let MouseButton;
  ((MouseButton2) => {
    MouseButton2["None"] = "none";
    MouseButton2["Left"] = "left";
    MouseButton2["Middle"] = "middle";
    MouseButton2["Right"] = "right";
    MouseButton2["Back"] = "back";
    MouseButton2["Forward"] = "forward";
  })(MouseButton = Input2.MouseButton || (Input2.MouseButton = {}));
  let DispatchDragEventRequestType;
  ((DispatchDragEventRequestType2) => {
    DispatchDragEventRequestType2["DragEnter"] = "dragEnter";
    DispatchDragEventRequestType2["DragOver"] = "dragOver";
    DispatchDragEventRequestType2["Drop"] = "drop";
    DispatchDragEventRequestType2["DragCancel"] = "dragCancel";
  })(DispatchDragEventRequestType = Input2.DispatchDragEventRequestType || (Input2.DispatchDragEventRequestType = {}));
  let DispatchKeyEventRequestType;
  ((DispatchKeyEventRequestType2) => {
    DispatchKeyEventRequestType2["KeyDown"] = "keyDown";
    DispatchKeyEventRequestType2["KeyUp"] = "keyUp";
    DispatchKeyEventRequestType2["RawKeyDown"] = "rawKeyDown";
    DispatchKeyEventRequestType2["Char"] = "char";
  })(DispatchKeyEventRequestType = Input2.DispatchKeyEventRequestType || (Input2.DispatchKeyEventRequestType = {}));
  let DispatchMouseEventRequestType;
  ((DispatchMouseEventRequestType2) => {
    DispatchMouseEventRequestType2["MousePressed"] = "mousePressed";
    DispatchMouseEventRequestType2["MouseReleased"] = "mouseReleased";
    DispatchMouseEventRequestType2["MouseMoved"] = "mouseMoved";
    DispatchMouseEventRequestType2["MouseWheel"] = "mouseWheel";
  })(DispatchMouseEventRequestType = Input2.DispatchMouseEventRequestType || (Input2.DispatchMouseEventRequestType = {}));
  let DispatchMouseEventRequestPointerType;
  ((DispatchMouseEventRequestPointerType2) => {
    DispatchMouseEventRequestPointerType2["Mouse"] = "mouse";
    DispatchMouseEventRequestPointerType2["Pen"] = "pen";
  })(DispatchMouseEventRequestPointerType = Input2.DispatchMouseEventRequestPointerType || (Input2.DispatchMouseEventRequestPointerType = {}));
  let DispatchTouchEventRequestType;
  ((DispatchTouchEventRequestType2) => {
    DispatchTouchEventRequestType2["TouchStart"] = "touchStart";
    DispatchTouchEventRequestType2["TouchEnd"] = "touchEnd";
    DispatchTouchEventRequestType2["TouchMove"] = "touchMove";
    DispatchTouchEventRequestType2["TouchCancel"] = "touchCancel";
  })(DispatchTouchEventRequestType = Input2.DispatchTouchEventRequestType || (Input2.DispatchTouchEventRequestType = {}));
  let EmulateTouchFromMouseEventRequestType;
  ((EmulateTouchFromMouseEventRequestType2) => {
    EmulateTouchFromMouseEventRequestType2["MousePressed"] = "mousePressed";
    EmulateTouchFromMouseEventRequestType2["MouseReleased"] = "mouseReleased";
    EmulateTouchFromMouseEventRequestType2["MouseMoved"] = "mouseMoved";
    EmulateTouchFromMouseEventRequestType2["MouseWheel"] = "mouseWheel";
  })(EmulateTouchFromMouseEventRequestType = Input2.EmulateTouchFromMouseEventRequestType || (Input2.EmulateTouchFromMouseEventRequestType = {}));
})(Input || (Input = {}));
var LayerTree;
((LayerTree2) => {
  let ScrollRectType;
  ((ScrollRectType2) => {
    ScrollRectType2["RepaintsOnScroll"] = "RepaintsOnScroll";
    ScrollRectType2["TouchEventHandler"] = "TouchEventHandler";
    ScrollRectType2["WheelEventHandler"] = "WheelEventHandler";
  })(ScrollRectType = LayerTree2.ScrollRectType || (LayerTree2.ScrollRectType = {}));
})(LayerTree || (LayerTree = {}));
var Log;
((Log3) => {
  let LogEntrySource;
  ((LogEntrySource2) => {
    LogEntrySource2["XML"] = "xml";
    LogEntrySource2["Javascript"] = "javascript";
    LogEntrySource2["Network"] = "network";
    LogEntrySource2["Storage"] = "storage";
    LogEntrySource2["Appcache"] = "appcache";
    LogEntrySource2["Rendering"] = "rendering";
    LogEntrySource2["Security"] = "security";
    LogEntrySource2["Deprecation"] = "deprecation";
    LogEntrySource2["Worker"] = "worker";
    LogEntrySource2["Violation"] = "violation";
    LogEntrySource2["Intervention"] = "intervention";
    LogEntrySource2["Recommendation"] = "recommendation";
    LogEntrySource2["Other"] = "other";
  })(LogEntrySource = Log3.LogEntrySource || (Log3.LogEntrySource = {}));
  let LogEntryLevel;
  ((LogEntryLevel2) => {
    LogEntryLevel2["Verbose"] = "verbose";
    LogEntryLevel2["Info"] = "info";
    LogEntryLevel2["Warning"] = "warning";
    LogEntryLevel2["Error"] = "error";
  })(LogEntryLevel = Log3.LogEntryLevel || (Log3.LogEntryLevel = {}));
  let LogEntryCategory;
  ((LogEntryCategory2) => {
    LogEntryCategory2["Cors"] = "cors";
    LogEntryCategory2["Fetch4xx"] = "fetch-4xx";
    LogEntryCategory2["Xhr4xx"] = "xhr-4xx";
  })(LogEntryCategory = Log3.LogEntryCategory || (Log3.LogEntryCategory = {}));
  let ViolationSettingName;
  ((ViolationSettingName2) => {
    ViolationSettingName2["LongTask"] = "longTask";
    ViolationSettingName2["LongLayout"] = "longLayout";
    ViolationSettingName2["BlockedEvent"] = "blockedEvent";
    ViolationSettingName2["BlockedParser"] = "blockedParser";
    ViolationSettingName2["DiscouragedAPIUse"] = "discouragedAPIUse";
    ViolationSettingName2["Handler"] = "handler";
    ViolationSettingName2["RecurringHandler"] = "recurringHandler";
  })(ViolationSettingName = Log3.ViolationSettingName || (Log3.ViolationSettingName = {}));
})(Log || (Log = {}));
var Media;
((Media2) => {
  let PlayerMessageLevel;
  ((PlayerMessageLevel2) => {
    PlayerMessageLevel2["Error"] = "error";
    PlayerMessageLevel2["Warning"] = "warning";
    PlayerMessageLevel2["Info"] = "info";
    PlayerMessageLevel2["Debug"] = "debug";
  })(PlayerMessageLevel = Media2.PlayerMessageLevel || (Media2.PlayerMessageLevel = {}));
})(Media || (Media = {}));
var Memory;
((Memory2) => {
  let PressureLevel;
  ((PressureLevel2) => {
    PressureLevel2["Moderate"] = "moderate";
    PressureLevel2["Critical"] = "critical";
  })(PressureLevel = Memory2.PressureLevel || (Memory2.PressureLevel = {}));
})(Memory || (Memory = {}));
var Network;
((Network2) => {
  let ResourceType11;
  ((ResourceType12) => {
    ResourceType12["Document"] = "Document";
    ResourceType12["Stylesheet"] = "Stylesheet";
    ResourceType12["Image"] = "Image";
    ResourceType12["Media"] = "Media";
    ResourceType12["Font"] = "Font";
    ResourceType12["Script"] = "Script";
    ResourceType12["TextTrack"] = "TextTrack";
    ResourceType12["XHR"] = "XHR";
    ResourceType12["Fetch"] = "Fetch";
    ResourceType12["Prefetch"] = "Prefetch";
    ResourceType12["EventSource"] = "EventSource";
    ResourceType12["WebSocket"] = "WebSocket";
    ResourceType12["Manifest"] = "Manifest";
    ResourceType12["SignedExchange"] = "SignedExchange";
    ResourceType12["Ping"] = "Ping";
    ResourceType12["CSPViolationReport"] = "CSPViolationReport";
    ResourceType12["Preflight"] = "Preflight";
    ResourceType12["FedCM"] = "FedCM";
    ResourceType12["EmailVerification"] = "EmailVerification";
    ResourceType12["Other"] = "Other";
  })(ResourceType11 = Network2.ResourceType || (Network2.ResourceType = {}));
  let ErrorReason;
  ((ErrorReason2) => {
    ErrorReason2["Failed"] = "Failed";
    ErrorReason2["Aborted"] = "Aborted";
    ErrorReason2["TimedOut"] = "TimedOut";
    ErrorReason2["AccessDenied"] = "AccessDenied";
    ErrorReason2["ConnectionClosed"] = "ConnectionClosed";
    ErrorReason2["ConnectionReset"] = "ConnectionReset";
    ErrorReason2["ConnectionRefused"] = "ConnectionRefused";
    ErrorReason2["ConnectionAborted"] = "ConnectionAborted";
    ErrorReason2["ConnectionFailed"] = "ConnectionFailed";
    ErrorReason2["NameNotResolved"] = "NameNotResolved";
    ErrorReason2["InternetDisconnected"] = "InternetDisconnected";
    ErrorReason2["AddressUnreachable"] = "AddressUnreachable";
    ErrorReason2["BlockedByClient"] = "BlockedByClient";
    ErrorReason2["BlockedByResponse"] = "BlockedByResponse";
  })(ErrorReason = Network2.ErrorReason || (Network2.ErrorReason = {}));
  let ConnectionType;
  ((ConnectionType2) => {
    ConnectionType2["None"] = "none";
    ConnectionType2["Cellular2g"] = "cellular2g";
    ConnectionType2["Cellular3g"] = "cellular3g";
    ConnectionType2["Cellular4g"] = "cellular4g";
    ConnectionType2["Bluetooth"] = "bluetooth";
    ConnectionType2["Ethernet"] = "ethernet";
    ConnectionType2["Wifi"] = "wifi";
    ConnectionType2["Wimax"] = "wimax";
    ConnectionType2["Other"] = "other";
  })(ConnectionType = Network2.ConnectionType || (Network2.ConnectionType = {}));
  let CookieSameSite;
  ((CookieSameSite2) => {
    CookieSameSite2["Strict"] = "Strict";
    CookieSameSite2["Lax"] = "Lax";
    CookieSameSite2["None"] = "None";
  })(CookieSameSite = Network2.CookieSameSite || (Network2.CookieSameSite = {}));
  let CookiePriority;
  ((CookiePriority2) => {
    CookiePriority2["Low"] = "Low";
    CookiePriority2["Medium"] = "Medium";
    CookiePriority2["High"] = "High";
  })(CookiePriority = Network2.CookiePriority || (Network2.CookiePriority = {}));
  let CookieSourceScheme;
  ((CookieSourceScheme2) => {
    CookieSourceScheme2["Unset"] = "Unset";
    CookieSourceScheme2["NonSecure"] = "NonSecure";
    CookieSourceScheme2["Secure"] = "Secure";
  })(CookieSourceScheme = Network2.CookieSourceScheme || (Network2.CookieSourceScheme = {}));
  let ResourcePriority;
  ((ResourcePriority2) => {
    ResourcePriority2["VeryLow"] = "VeryLow";
    ResourcePriority2["Low"] = "Low";
    ResourcePriority2["Medium"] = "Medium";
    ResourcePriority2["High"] = "High";
    ResourcePriority2["VeryHigh"] = "VeryHigh";
  })(ResourcePriority = Network2.ResourcePriority || (Network2.ResourcePriority = {}));
  let RenderBlockingBehavior;
  ((RenderBlockingBehavior2) => {
    RenderBlockingBehavior2["Blocking"] = "Blocking";
    RenderBlockingBehavior2["InBodyParserBlocking"] = "InBodyParserBlocking";
    RenderBlockingBehavior2["NonBlocking"] = "NonBlocking";
    RenderBlockingBehavior2["NonBlockingDynamic"] = "NonBlockingDynamic";
    RenderBlockingBehavior2["PotentiallyBlocking"] = "PotentiallyBlocking";
  })(RenderBlockingBehavior = Network2.RenderBlockingBehavior || (Network2.RenderBlockingBehavior = {}));
  let RequestReferrerPolicy;
  ((RequestReferrerPolicy2) => {
    RequestReferrerPolicy2["UnsafeUrl"] = "unsafe-url";
    RequestReferrerPolicy2["NoReferrerWhenDowngrade"] = "no-referrer-when-downgrade";
    RequestReferrerPolicy2["NoReferrer"] = "no-referrer";
    RequestReferrerPolicy2["Origin"] = "origin";
    RequestReferrerPolicy2["OriginWhenCrossOrigin"] = "origin-when-cross-origin";
    RequestReferrerPolicy2["SameOrigin"] = "same-origin";
    RequestReferrerPolicy2["StrictOrigin"] = "strict-origin";
    RequestReferrerPolicy2["StrictOriginWhenCrossOrigin"] = "strict-origin-when-cross-origin";
  })(RequestReferrerPolicy = Network2.RequestReferrerPolicy || (Network2.RequestReferrerPolicy = {}));
  let CertificateTransparencyCompliance;
  ((CertificateTransparencyCompliance2) => {
    CertificateTransparencyCompliance2["Unknown"] = "unknown";
    CertificateTransparencyCompliance2["NotCompliant"] = "not-compliant";
    CertificateTransparencyCompliance2["Compliant"] = "compliant";
  })(CertificateTransparencyCompliance = Network2.CertificateTransparencyCompliance || (Network2.CertificateTransparencyCompliance = {}));
  let BlockedReason;
  ((BlockedReason2) => {
    BlockedReason2["Other"] = "other";
    BlockedReason2["Csp"] = "csp";
    BlockedReason2["MixedContent"] = "mixed-content";
    BlockedReason2["Origin"] = "origin";
    BlockedReason2["Inspector"] = "inspector";
    BlockedReason2["Integrity"] = "integrity";
    BlockedReason2["SubresourceFilter"] = "subresource-filter";
    BlockedReason2["ContentType"] = "content-type";
    BlockedReason2["CoepFrameResourceNeedsCoepHeader"] = "coep-frame-resource-needs-coep-header";
    BlockedReason2["CoopSandboxedIframeCannotNavigateToCoopPage"] = "coop-sandboxed-iframe-cannot-navigate-to-coop-page";
    BlockedReason2["CorpNotSameOrigin"] = "corp-not-same-origin";
    BlockedReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoep"] = "corp-not-same-origin-after-defaulted-to-same-origin-by-coep";
    BlockedReason2["CorpNotSameOriginAfterDefaultedToSameOriginByDip"] = "corp-not-same-origin-after-defaulted-to-same-origin-by-dip";
    BlockedReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoepAndDip"] = "corp-not-same-origin-after-defaulted-to-same-origin-by-coep-and-dip";
    BlockedReason2["CorpNotSameSite"] = "corp-not-same-site";
    BlockedReason2["SriMessageSignatureMismatch"] = "sri-message-signature-mismatch";
  })(BlockedReason = Network2.BlockedReason || (Network2.BlockedReason = {}));
  let CorsError;
  ((CorsError2) => {
    CorsError2["DisallowedByMode"] = "DisallowedByMode";
    CorsError2["InvalidResponse"] = "InvalidResponse";
    CorsError2["WildcardOriginNotAllowed"] = "WildcardOriginNotAllowed";
    CorsError2["MissingAllowOriginHeader"] = "MissingAllowOriginHeader";
    CorsError2["MultipleAllowOriginValues"] = "MultipleAllowOriginValues";
    CorsError2["InvalidAllowOriginValue"] = "InvalidAllowOriginValue";
    CorsError2["AllowOriginMismatch"] = "AllowOriginMismatch";
    CorsError2["InvalidAllowCredentials"] = "InvalidAllowCredentials";
    CorsError2["CorsDisabledScheme"] = "CorsDisabledScheme";
    CorsError2["PreflightInvalidStatus"] = "PreflightInvalidStatus";
    CorsError2["PreflightDisallowedRedirect"] = "PreflightDisallowedRedirect";
    CorsError2["PreflightWildcardOriginNotAllowed"] = "PreflightWildcardOriginNotAllowed";
    CorsError2["PreflightMissingAllowOriginHeader"] = "PreflightMissingAllowOriginHeader";
    CorsError2["PreflightMultipleAllowOriginValues"] = "PreflightMultipleAllowOriginValues";
    CorsError2["PreflightInvalidAllowOriginValue"] = "PreflightInvalidAllowOriginValue";
    CorsError2["PreflightAllowOriginMismatch"] = "PreflightAllowOriginMismatch";
    CorsError2["PreflightInvalidAllowCredentials"] = "PreflightInvalidAllowCredentials";
    CorsError2["PreflightMissingAllowExternal"] = "PreflightMissingAllowExternal";
    CorsError2["PreflightInvalidAllowExternal"] = "PreflightInvalidAllowExternal";
    CorsError2["InvalidAllowMethodsPreflightResponse"] = "InvalidAllowMethodsPreflightResponse";
    CorsError2["InvalidAllowHeadersPreflightResponse"] = "InvalidAllowHeadersPreflightResponse";
    CorsError2["MethodDisallowedByPreflightResponse"] = "MethodDisallowedByPreflightResponse";
    CorsError2["HeaderDisallowedByPreflightResponse"] = "HeaderDisallowedByPreflightResponse";
    CorsError2["RedirectContainsCredentials"] = "RedirectContainsCredentials";
    CorsError2["InsecureLocalNetwork"] = "InsecureLocalNetwork";
    CorsError2["InvalidLocalNetworkAccess"] = "InvalidLocalNetworkAccess";
    CorsError2["NoCorsRedirectModeNotFollow"] = "NoCorsRedirectModeNotFollow";
    CorsError2["LocalNetworkAccessPermissionDenied"] = "LocalNetworkAccessPermissionDenied";
  })(CorsError = Network2.CorsError || (Network2.CorsError = {}));
  let ServiceWorkerResponseSource;
  ((ServiceWorkerResponseSource2) => {
    ServiceWorkerResponseSource2["CacheStorage"] = "cache-storage";
    ServiceWorkerResponseSource2["HttpCache"] = "http-cache";
    ServiceWorkerResponseSource2["FallbackCode"] = "fallback-code";
    ServiceWorkerResponseSource2["Network"] = "network";
  })(ServiceWorkerResponseSource = Network2.ServiceWorkerResponseSource || (Network2.ServiceWorkerResponseSource = {}));
  let TrustTokenParamsRefreshPolicy;
  ((TrustTokenParamsRefreshPolicy2) => {
    TrustTokenParamsRefreshPolicy2["UseCached"] = "UseCached";
    TrustTokenParamsRefreshPolicy2["Refresh"] = "Refresh";
  })(TrustTokenParamsRefreshPolicy = Network2.TrustTokenParamsRefreshPolicy || (Network2.TrustTokenParamsRefreshPolicy = {}));
  let TrustTokenOperationType;
  ((TrustTokenOperationType2) => {
    TrustTokenOperationType2["Issuance"] = "Issuance";
    TrustTokenOperationType2["Redemption"] = "Redemption";
    TrustTokenOperationType2["Signing"] = "Signing";
  })(TrustTokenOperationType = Network2.TrustTokenOperationType || (Network2.TrustTokenOperationType = {}));
  let AlternateProtocolUsage;
  ((AlternateProtocolUsage2) => {
    AlternateProtocolUsage2["AlternativeJobWonWithoutRace"] = "alternativeJobWonWithoutRace";
    AlternateProtocolUsage2["AlternativeJobWonRace"] = "alternativeJobWonRace";
    AlternateProtocolUsage2["MainJobWonRace"] = "mainJobWonRace";
    AlternateProtocolUsage2["MappingMissing"] = "mappingMissing";
    AlternateProtocolUsage2["Broken"] = "broken";
    AlternateProtocolUsage2["DnsAlpnH3JobWonWithoutRace"] = "dnsAlpnH3JobWonWithoutRace";
    AlternateProtocolUsage2["DnsAlpnH3JobWonRace"] = "dnsAlpnH3JobWonRace";
    AlternateProtocolUsage2["UnspecifiedReason"] = "unspecifiedReason";
  })(AlternateProtocolUsage = Network2.AlternateProtocolUsage || (Network2.AlternateProtocolUsage = {}));
  let ServiceWorkerRouterSource;
  ((ServiceWorkerRouterSource2) => {
    ServiceWorkerRouterSource2["Network"] = "network";
    ServiceWorkerRouterSource2["Cache"] = "cache";
    ServiceWorkerRouterSource2["FetchEvent"] = "fetch-event";
    ServiceWorkerRouterSource2["RaceNetworkAndFetchHandler"] = "race-network-and-fetch-handler";
    ServiceWorkerRouterSource2["RaceNetworkAndCache"] = "race-network-and-cache";
  })(ServiceWorkerRouterSource = Network2.ServiceWorkerRouterSource || (Network2.ServiceWorkerRouterSource = {}));
  let InitiatorType;
  ((InitiatorType2) => {
    InitiatorType2["Parser"] = "parser";
    InitiatorType2["Script"] = "script";
    InitiatorType2["Preload"] = "preload";
    InitiatorType2["SignedExchange"] = "SignedExchange";
    InitiatorType2["Preflight"] = "preflight";
    InitiatorType2["FedCM"] = "FedCM";
    InitiatorType2["EmailVerification"] = "EmailVerification";
    InitiatorType2["Other"] = "other";
  })(InitiatorType = Network2.InitiatorType || (Network2.InitiatorType = {}));
  let SetCookieBlockedReason;
  ((SetCookieBlockedReason2) => {
    SetCookieBlockedReason2["SecureOnly"] = "SecureOnly";
    SetCookieBlockedReason2["SameSiteStrict"] = "SameSiteStrict";
    SetCookieBlockedReason2["SameSiteLax"] = "SameSiteLax";
    SetCookieBlockedReason2["SameSiteUnspecifiedTreatedAsLax"] = "SameSiteUnspecifiedTreatedAsLax";
    SetCookieBlockedReason2["SameSiteNoneInsecure"] = "SameSiteNoneInsecure";
    SetCookieBlockedReason2["UserPreferences"] = "UserPreferences";
    SetCookieBlockedReason2["ThirdPartyPhaseout"] = "ThirdPartyPhaseout";
    SetCookieBlockedReason2["SyntaxError"] = "SyntaxError";
    SetCookieBlockedReason2["SchemeNotSupported"] = "SchemeNotSupported";
    SetCookieBlockedReason2["OverwriteSecure"] = "OverwriteSecure";
    SetCookieBlockedReason2["InvalidDomain"] = "InvalidDomain";
    SetCookieBlockedReason2["InvalidPrefix"] = "InvalidPrefix";
    SetCookieBlockedReason2["UnknownError"] = "UnknownError";
    SetCookieBlockedReason2["SchemefulSameSiteStrict"] = "SchemefulSameSiteStrict";
    SetCookieBlockedReason2["SchemefulSameSiteLax"] = "SchemefulSameSiteLax";
    SetCookieBlockedReason2["SchemefulSameSiteUnspecifiedTreatedAsLax"] = "SchemefulSameSiteUnspecifiedTreatedAsLax";
    SetCookieBlockedReason2["NameValuePairExceedsMaxSize"] = "NameValuePairExceedsMaxSize";
    SetCookieBlockedReason2["DisallowedCharacter"] = "DisallowedCharacter";
    SetCookieBlockedReason2["NoCookieContent"] = "NoCookieContent";
  })(SetCookieBlockedReason = Network2.SetCookieBlockedReason || (Network2.SetCookieBlockedReason = {}));
  let CookieBlockedReason;
  ((CookieBlockedReason2) => {
    CookieBlockedReason2["SecureOnly"] = "SecureOnly";
    CookieBlockedReason2["NotOnPath"] = "NotOnPath";
    CookieBlockedReason2["DomainMismatch"] = "DomainMismatch";
    CookieBlockedReason2["SameSiteStrict"] = "SameSiteStrict";
    CookieBlockedReason2["SameSiteLax"] = "SameSiteLax";
    CookieBlockedReason2["SameSiteUnspecifiedTreatedAsLax"] = "SameSiteUnspecifiedTreatedAsLax";
    CookieBlockedReason2["SameSiteNoneInsecure"] = "SameSiteNoneInsecure";
    CookieBlockedReason2["UserPreferences"] = "UserPreferences";
    CookieBlockedReason2["ThirdPartyPhaseout"] = "ThirdPartyPhaseout";
    CookieBlockedReason2["UnknownError"] = "UnknownError";
    CookieBlockedReason2["SchemefulSameSiteStrict"] = "SchemefulSameSiteStrict";
    CookieBlockedReason2["SchemefulSameSiteLax"] = "SchemefulSameSiteLax";
    CookieBlockedReason2["SchemefulSameSiteUnspecifiedTreatedAsLax"] = "SchemefulSameSiteUnspecifiedTreatedAsLax";
    CookieBlockedReason2["NameValuePairExceedsMaxSize"] = "NameValuePairExceedsMaxSize";
    CookieBlockedReason2["PortMismatch"] = "PortMismatch";
    CookieBlockedReason2["SchemeMismatch"] = "SchemeMismatch";
    CookieBlockedReason2["AnonymousContext"] = "AnonymousContext";
  })(CookieBlockedReason = Network2.CookieBlockedReason || (Network2.CookieBlockedReason = {}));
  let CookieExemptionReason;
  ((CookieExemptionReason2) => {
    CookieExemptionReason2["None"] = "None";
    CookieExemptionReason2["UserSetting"] = "UserSetting";
    CookieExemptionReason2["EnterprisePolicy"] = "EnterprisePolicy";
    CookieExemptionReason2["StorageAccess"] = "StorageAccess";
    CookieExemptionReason2["TopLevelStorageAccess"] = "TopLevelStorageAccess";
    CookieExemptionReason2["Scheme"] = "Scheme";
    CookieExemptionReason2["SameSiteNoneCookiesInSandbox"] = "SameSiteNoneCookiesInSandbox";
  })(CookieExemptionReason = Network2.CookieExemptionReason || (Network2.CookieExemptionReason = {}));
  let AuthChallengeSource;
  ((AuthChallengeSource2) => {
    AuthChallengeSource2["Server"] = "Server";
    AuthChallengeSource2["Proxy"] = "Proxy";
  })(AuthChallengeSource = Network2.AuthChallengeSource || (Network2.AuthChallengeSource = {}));
  let AuthChallengeResponseResponse;
  ((AuthChallengeResponseResponse2) => {
    AuthChallengeResponseResponse2["Default"] = "Default";
    AuthChallengeResponseResponse2["CancelAuth"] = "CancelAuth";
    AuthChallengeResponseResponse2["ProvideCredentials"] = "ProvideCredentials";
  })(AuthChallengeResponseResponse = Network2.AuthChallengeResponseResponse || (Network2.AuthChallengeResponseResponse = {}));
  let SignedExchangeErrorField;
  ((SignedExchangeErrorField2) => {
    SignedExchangeErrorField2["SignatureSig"] = "signatureSig";
    SignedExchangeErrorField2["SignatureIntegrity"] = "signatureIntegrity";
    SignedExchangeErrorField2["SignatureCertUrl"] = "signatureCertUrl";
    SignedExchangeErrorField2["SignatureCertSha256"] = "signatureCertSha256";
    SignedExchangeErrorField2["SignatureValidityUrl"] = "signatureValidityUrl";
    SignedExchangeErrorField2["SignatureTimestamps"] = "signatureTimestamps";
  })(SignedExchangeErrorField = Network2.SignedExchangeErrorField || (Network2.SignedExchangeErrorField = {}));
  let DirectSocketDnsQueryType;
  ((DirectSocketDnsQueryType2) => {
    DirectSocketDnsQueryType2["Ipv4"] = "ipv4";
    DirectSocketDnsQueryType2["Ipv6"] = "ipv6";
  })(DirectSocketDnsQueryType = Network2.DirectSocketDnsQueryType || (Network2.DirectSocketDnsQueryType = {}));
  let LocalNetworkAccessRequestPolicy;
  ((LocalNetworkAccessRequestPolicy2) => {
    LocalNetworkAccessRequestPolicy2["Allow"] = "Allow";
    LocalNetworkAccessRequestPolicy2["BlockFromInsecureToMorePrivate"] = "BlockFromInsecureToMorePrivate";
    LocalNetworkAccessRequestPolicy2["WarnFromInsecureToMorePrivate"] = "WarnFromInsecureToMorePrivate";
    LocalNetworkAccessRequestPolicy2["PermissionBlock"] = "PermissionBlock";
    LocalNetworkAccessRequestPolicy2["PermissionWarn"] = "PermissionWarn";
  })(LocalNetworkAccessRequestPolicy = Network2.LocalNetworkAccessRequestPolicy || (Network2.LocalNetworkAccessRequestPolicy = {}));
  let IPAddressSpace;
  ((IPAddressSpace2) => {
    IPAddressSpace2["Loopback"] = "Loopback";
    IPAddressSpace2["Local"] = "Local";
    IPAddressSpace2["Public"] = "Public";
    IPAddressSpace2["Unknown"] = "Unknown";
  })(IPAddressSpace = Network2.IPAddressSpace || (Network2.IPAddressSpace = {}));
  let CrossOriginOpenerPolicyValue;
  ((CrossOriginOpenerPolicyValue2) => {
    CrossOriginOpenerPolicyValue2["SameOrigin"] = "SameOrigin";
    CrossOriginOpenerPolicyValue2["SameOriginAllowPopups"] = "SameOriginAllowPopups";
    CrossOriginOpenerPolicyValue2["RestrictProperties"] = "RestrictProperties";
    CrossOriginOpenerPolicyValue2["UnsafeNone"] = "UnsafeNone";
    CrossOriginOpenerPolicyValue2["SameOriginPlusCoep"] = "SameOriginPlusCoep";
    CrossOriginOpenerPolicyValue2["RestrictPropertiesPlusCoep"] = "RestrictPropertiesPlusCoep";
    CrossOriginOpenerPolicyValue2["NoopenerAllowPopups"] = "NoopenerAllowPopups";
  })(CrossOriginOpenerPolicyValue = Network2.CrossOriginOpenerPolicyValue || (Network2.CrossOriginOpenerPolicyValue = {}));
  let CrossOriginEmbedderPolicyValue;
  ((CrossOriginEmbedderPolicyValue2) => {
    CrossOriginEmbedderPolicyValue2["None"] = "None";
    CrossOriginEmbedderPolicyValue2["Credentialless"] = "Credentialless";
    CrossOriginEmbedderPolicyValue2["RequireCorp"] = "RequireCorp";
  })(CrossOriginEmbedderPolicyValue = Network2.CrossOriginEmbedderPolicyValue || (Network2.CrossOriginEmbedderPolicyValue = {}));
  let ContentSecurityPolicySource;
  ((ContentSecurityPolicySource2) => {
    ContentSecurityPolicySource2["HTTP"] = "HTTP";
    ContentSecurityPolicySource2["Meta"] = "Meta";
  })(ContentSecurityPolicySource = Network2.ContentSecurityPolicySource || (Network2.ContentSecurityPolicySource = {}));
  let ReportStatus;
  ((ReportStatus2) => {
    ReportStatus2["Queued"] = "Queued";
    ReportStatus2["Pending"] = "Pending";
    ReportStatus2["MarkedForRemoval"] = "MarkedForRemoval";
    ReportStatus2["Success"] = "Success";
  })(ReportStatus = Network2.ReportStatus || (Network2.ReportStatus = {}));
  let DeviceBoundSessionWithUsageUsage;
  ((DeviceBoundSessionWithUsageUsage2) => {
    DeviceBoundSessionWithUsageUsage2["NotInScope"] = "NotInScope";
    DeviceBoundSessionWithUsageUsage2["InScopeRefreshNotYetNeeded"] = "InScopeRefreshNotYetNeeded";
    DeviceBoundSessionWithUsageUsage2["InScopeRefreshNotAllowed"] = "InScopeRefreshNotAllowed";
    DeviceBoundSessionWithUsageUsage2["ProactiveRefreshNotPossible"] = "ProactiveRefreshNotPossible";
    DeviceBoundSessionWithUsageUsage2["ProactiveRefreshAttempted"] = "ProactiveRefreshAttempted";
    DeviceBoundSessionWithUsageUsage2["Deferred"] = "Deferred";
  })(DeviceBoundSessionWithUsageUsage = Network2.DeviceBoundSessionWithUsageUsage || (Network2.DeviceBoundSessionWithUsageUsage = {}));
  let DeviceBoundSessionUrlRuleRuleType;
  ((DeviceBoundSessionUrlRuleRuleType2) => {
    DeviceBoundSessionUrlRuleRuleType2["Exclude"] = "Exclude";
    DeviceBoundSessionUrlRuleRuleType2["Include"] = "Include";
  })(DeviceBoundSessionUrlRuleRuleType = Network2.DeviceBoundSessionUrlRuleRuleType || (Network2.DeviceBoundSessionUrlRuleRuleType = {}));
  let DeviceBoundSessionFetchResult;
  ((DeviceBoundSessionFetchResult2) => {
    DeviceBoundSessionFetchResult2["Success"] = "Success";
    DeviceBoundSessionFetchResult2["SigningKeyGenerationError"] = "SigningKeyGenerationError";
    DeviceBoundSessionFetchResult2["AttestationKeyGenerationError"] = "AttestationKeyGenerationError";
    DeviceBoundSessionFetchResult2["SigningError"] = "SigningError";
    DeviceBoundSessionFetchResult2["TransientSigningError"] = "TransientSigningError";
    DeviceBoundSessionFetchResult2["ServerRequestedTermination"] = "ServerRequestedTermination";
    DeviceBoundSessionFetchResult2["InvalidSessionId"] = "InvalidSessionId";
    DeviceBoundSessionFetchResult2["InvalidChallenge"] = "InvalidChallenge";
    DeviceBoundSessionFetchResult2["TooManyChallenges"] = "TooManyChallenges";
    DeviceBoundSessionFetchResult2["InvalidFetcherUrl"] = "InvalidFetcherUrl";
    DeviceBoundSessionFetchResult2["InvalidRefreshUrl"] = "InvalidRefreshUrl";
    DeviceBoundSessionFetchResult2["TransientHttpError"] = "TransientHttpError";
    DeviceBoundSessionFetchResult2["ScopeOriginSameSiteMismatch"] = "ScopeOriginSameSiteMismatch";
    DeviceBoundSessionFetchResult2["RefreshUrlSameSiteMismatch"] = "RefreshUrlSameSiteMismatch";
    DeviceBoundSessionFetchResult2["MismatchedSessionId"] = "MismatchedSessionId";
    DeviceBoundSessionFetchResult2["MissingScope"] = "MissingScope";
    DeviceBoundSessionFetchResult2["NoCredentials"] = "NoCredentials";
    DeviceBoundSessionFetchResult2["SubdomainRegistrationWellKnownUnavailable"] = "SubdomainRegistrationWellKnownUnavailable";
    DeviceBoundSessionFetchResult2["SubdomainRegistrationUnauthorized"] = "SubdomainRegistrationUnauthorized";
    DeviceBoundSessionFetchResult2["SubdomainRegistrationWellKnownMalformed"] = "SubdomainRegistrationWellKnownMalformed";
    DeviceBoundSessionFetchResult2["SessionProviderWellKnownUnavailable"] = "SessionProviderWellKnownUnavailable";
    DeviceBoundSessionFetchResult2["RelyingPartyWellKnownUnavailable"] = "RelyingPartyWellKnownUnavailable";
    DeviceBoundSessionFetchResult2["FederatedKeyThumbprintMismatch"] = "FederatedKeyThumbprintMismatch";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionUrl"] = "InvalidFederatedSessionUrl";
    DeviceBoundSessionFetchResult2["InvalidFederatedKey"] = "InvalidFederatedKey";
    DeviceBoundSessionFetchResult2["TooManyRelyingOriginLabels"] = "TooManyRelyingOriginLabels";
    DeviceBoundSessionFetchResult2["BoundCookieSetForbidden"] = "BoundCookieSetForbidden";
    DeviceBoundSessionFetchResult2["NetError"] = "NetError";
    DeviceBoundSessionFetchResult2["ProxyError"] = "ProxyError";
    DeviceBoundSessionFetchResult2["EmptySessionConfig"] = "EmptySessionConfig";
    DeviceBoundSessionFetchResult2["InvalidCredentialsConfig"] = "InvalidCredentialsConfig";
    DeviceBoundSessionFetchResult2["InvalidCredentialsType"] = "InvalidCredentialsType";
    DeviceBoundSessionFetchResult2["InvalidCredentialsEmptyName"] = "InvalidCredentialsEmptyName";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookie"] = "InvalidCredentialsCookie";
    DeviceBoundSessionFetchResult2["PersistentHttpError"] = "PersistentHttpError";
    DeviceBoundSessionFetchResult2["RegistrationAttemptedChallenge"] = "RegistrationAttemptedChallenge";
    DeviceBoundSessionFetchResult2["InvalidScopeOrigin"] = "InvalidScopeOrigin";
    DeviceBoundSessionFetchResult2["ScopeOriginContainsPath"] = "ScopeOriginContainsPath";
    DeviceBoundSessionFetchResult2["RefreshInitiatorNotString"] = "RefreshInitiatorNotString";
    DeviceBoundSessionFetchResult2["RefreshInitiatorInvalidHostPattern"] = "RefreshInitiatorInvalidHostPattern";
    DeviceBoundSessionFetchResult2["InvalidScopeSpecification"] = "InvalidScopeSpecification";
    DeviceBoundSessionFetchResult2["MissingScopeSpecificationType"] = "MissingScopeSpecificationType";
    DeviceBoundSessionFetchResult2["EmptyScopeSpecificationDomain"] = "EmptyScopeSpecificationDomain";
    DeviceBoundSessionFetchResult2["EmptyScopeSpecificationPath"] = "EmptyScopeSpecificationPath";
    DeviceBoundSessionFetchResult2["InvalidScopeSpecificationType"] = "InvalidScopeSpecificationType";
    DeviceBoundSessionFetchResult2["InvalidScopeIncludeSite"] = "InvalidScopeIncludeSite";
    DeviceBoundSessionFetchResult2["MissingScopeIncludeSite"] = "MissingScopeIncludeSite";
    DeviceBoundSessionFetchResult2["FederatedNotAuthorizedByProvider"] = "FederatedNotAuthorizedByProvider";
    DeviceBoundSessionFetchResult2["FederatedNotAuthorizedByRelyingParty"] = "FederatedNotAuthorizedByRelyingParty";
    DeviceBoundSessionFetchResult2["SessionProviderWellKnownMalformed"] = "SessionProviderWellKnownMalformed";
    DeviceBoundSessionFetchResult2["SessionProviderWellKnownHasProviderOrigin"] = "SessionProviderWellKnownHasProviderOrigin";
    DeviceBoundSessionFetchResult2["RelyingPartyWellKnownMalformed"] = "RelyingPartyWellKnownMalformed";
    DeviceBoundSessionFetchResult2["RelyingPartyWellKnownHasRelyingOrigins"] = "RelyingPartyWellKnownHasRelyingOrigins";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionProviderSessionMissing"] = "InvalidFederatedSessionProviderSessionMissing";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionWrongProviderOrigin"] = "InvalidFederatedSessionWrongProviderOrigin";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieCreationTime"] = "InvalidCredentialsCookieCreationTime";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieName"] = "InvalidCredentialsCookieName";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieParsing"] = "InvalidCredentialsCookieParsing";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieUnpermittedAttribute"] = "InvalidCredentialsCookieUnpermittedAttribute";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieInvalidDomain"] = "InvalidCredentialsCookieInvalidDomain";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookiePrefix"] = "InvalidCredentialsCookiePrefix";
    DeviceBoundSessionFetchResult2["InvalidScopeRulePath"] = "InvalidScopeRulePath";
    DeviceBoundSessionFetchResult2["InvalidScopeRuleHostPattern"] = "InvalidScopeRuleHostPattern";
    DeviceBoundSessionFetchResult2["ScopeRuleOriginScopedHostPatternMismatch"] = "ScopeRuleOriginScopedHostPatternMismatch";
    DeviceBoundSessionFetchResult2["ScopeRuleSiteScopedHostPatternMismatch"] = "ScopeRuleSiteScopedHostPatternMismatch";
    DeviceBoundSessionFetchResult2["SigningQuotaExceeded"] = "SigningQuotaExceeded";
    DeviceBoundSessionFetchResult2["InvalidConfigJson"] = "InvalidConfigJson";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionProviderFailedToRestoreKey"] = "InvalidFederatedSessionProviderFailedToRestoreKey";
    DeviceBoundSessionFetchResult2["FailedToUnwrapKey"] = "FailedToUnwrapKey";
    DeviceBoundSessionFetchResult2["SessionDeletedDuringRefresh"] = "SessionDeletedDuringRefresh";
    DeviceBoundSessionFetchResult2["CrossOriginRegistrationSiteNotIncluded"] = "CrossOriginRegistrationSiteNotIncluded";
    DeviceBoundSessionFetchResult2["PreProvisionedKeyAccessNotGranted"] = "PreProvisionedKeyAccessNotGranted";
    DeviceBoundSessionFetchResult2["PreProvisionedKeyNotFound"] = "PreProvisionedKeyNotFound";
    DeviceBoundSessionFetchResult2["AttestationCertificationError"] = "AttestationCertificationError";
    DeviceBoundSessionFetchResult2["AttestationSigningError"] = "AttestationSigningError";
    DeviceBoundSessionFetchResult2["FederatedRegistrationRedirected"] = "FederatedRegistrationRedirected";
    DeviceBoundSessionFetchResult2["CrossSiteRefreshSessionConfig"] = "CrossSiteRefreshSessionConfig";
    DeviceBoundSessionFetchResult2["PreProvisionedKeyInUse"] = "PreProvisionedKeyInUse";
    DeviceBoundSessionFetchResult2["PreProvisionedKeyDeletedDuringRegistration"] = "PreProvisionedKeyDeletedDuringRegistration";
    DeviceBoundSessionFetchResult2["CrossSiteRegistrationSessionConfig"] = "CrossSiteRegistrationSessionConfig";
  })(DeviceBoundSessionFetchResult = Network2.DeviceBoundSessionFetchResult || (Network2.DeviceBoundSessionFetchResult = {}));
  let RefreshEventDetailsRefreshResult;
  ((RefreshEventDetailsRefreshResult2) => {
    RefreshEventDetailsRefreshResult2["Refreshed"] = "Refreshed";
    RefreshEventDetailsRefreshResult2["InitializedService"] = "InitializedService";
    RefreshEventDetailsRefreshResult2["Unreachable"] = "Unreachable";
    RefreshEventDetailsRefreshResult2["ServerError"] = "ServerError";
    RefreshEventDetailsRefreshResult2["FatalError"] = "FatalError";
    RefreshEventDetailsRefreshResult2["SigningQuotaExceeded"] = "SigningQuotaExceeded";
    RefreshEventDetailsRefreshResult2["RefreshedAsWaiter"] = "RefreshedAsWaiter";
    RefreshEventDetailsRefreshResult2["TransientSigningError"] = "TransientSigningError";
    RefreshEventDetailsRefreshResult2["InScopeRefreshNotYetNeeded"] = "InScopeRefreshNotYetNeeded";
    RefreshEventDetailsRefreshResult2["Canceled"] = "Canceled";
  })(RefreshEventDetailsRefreshResult = Network2.RefreshEventDetailsRefreshResult || (Network2.RefreshEventDetailsRefreshResult = {}));
  let TerminationEventDetailsDeletionReason;
  ((TerminationEventDetailsDeletionReason2) => {
    TerminationEventDetailsDeletionReason2["Expired"] = "Expired";
    TerminationEventDetailsDeletionReason2["FailedToRestoreKey"] = "FailedToRestoreKey";
    TerminationEventDetailsDeletionReason2["FailedToUnwrapKey"] = "FailedToUnwrapKey";
    TerminationEventDetailsDeletionReason2["StoragePartitionCleared"] = "StoragePartitionCleared";
    TerminationEventDetailsDeletionReason2["ClearBrowsingData"] = "ClearBrowsingData";
    TerminationEventDetailsDeletionReason2["ServerRequested"] = "ServerRequested";
    TerminationEventDetailsDeletionReason2["InvalidSessionParams"] = "InvalidSessionParams";
    TerminationEventDetailsDeletionReason2["RefreshFatalError"] = "RefreshFatalError";
    TerminationEventDetailsDeletionReason2["DevTools"] = "DevTools";
    TerminationEventDetailsDeletionReason2["Replaced"] = "Replaced";
  })(TerminationEventDetailsDeletionReason = Network2.TerminationEventDetailsDeletionReason || (Network2.TerminationEventDetailsDeletionReason = {}));
  let ChallengeEventDetailsChallengeResult;
  ((ChallengeEventDetailsChallengeResult2) => {
    ChallengeEventDetailsChallengeResult2["Success"] = "Success";
    ChallengeEventDetailsChallengeResult2["NoSessionId"] = "NoSessionId";
    ChallengeEventDetailsChallengeResult2["NoSessionMatch"] = "NoSessionMatch";
    ChallengeEventDetailsChallengeResult2["CantSetBoundCookie"] = "CantSetBoundCookie";
  })(ChallengeEventDetailsChallengeResult = Network2.ChallengeEventDetailsChallengeResult || (Network2.ChallengeEventDetailsChallengeResult = {}));
  let TrustTokenOperationDoneEventStatus;
  ((TrustTokenOperationDoneEventStatus2) => {
    TrustTokenOperationDoneEventStatus2["Ok"] = "Ok";
    TrustTokenOperationDoneEventStatus2["InvalidArgument"] = "InvalidArgument";
    TrustTokenOperationDoneEventStatus2["MissingIssuerKeys"] = "MissingIssuerKeys";
    TrustTokenOperationDoneEventStatus2["FailedPrecondition"] = "FailedPrecondition";
    TrustTokenOperationDoneEventStatus2["ResourceExhausted"] = "ResourceExhausted";
    TrustTokenOperationDoneEventStatus2["AlreadyExists"] = "AlreadyExists";
    TrustTokenOperationDoneEventStatus2["ResourceLimited"] = "ResourceLimited";
    TrustTokenOperationDoneEventStatus2["Unauthorized"] = "Unauthorized";
    TrustTokenOperationDoneEventStatus2["BadResponse"] = "BadResponse";
    TrustTokenOperationDoneEventStatus2["InternalError"] = "InternalError";
    TrustTokenOperationDoneEventStatus2["UnknownError"] = "UnknownError";
    TrustTokenOperationDoneEventStatus2["FulfilledLocally"] = "FulfilledLocally";
    TrustTokenOperationDoneEventStatus2["SiteIssuerLimit"] = "SiteIssuerLimit";
  })(TrustTokenOperationDoneEventStatus = Network2.TrustTokenOperationDoneEventStatus || (Network2.TrustTokenOperationDoneEventStatus = {}));
})(Network || (Network = {}));
var Overlay;
((Overlay2) => {
  let LineStylePattern;
  ((LineStylePattern2) => {
    LineStylePattern2["Dashed"] = "dashed";
    LineStylePattern2["Dotted"] = "dotted";
  })(LineStylePattern = Overlay2.LineStylePattern || (Overlay2.LineStylePattern = {}));
  let ContrastAlgorithm;
  ((ContrastAlgorithm2) => {
    ContrastAlgorithm2["Aa"] = "aa";
    ContrastAlgorithm2["Aaa"] = "aaa";
    ContrastAlgorithm2["Apca"] = "apca";
  })(ContrastAlgorithm = Overlay2.ContrastAlgorithm || (Overlay2.ContrastAlgorithm = {}));
  let ColorFormat;
  ((ColorFormat2) => {
    ColorFormat2["Rgb"] = "rgb";
    ColorFormat2["Hsl"] = "hsl";
    ColorFormat2["Hwb"] = "hwb";
    ColorFormat2["Hex"] = "hex";
  })(ColorFormat = Overlay2.ColorFormat || (Overlay2.ColorFormat = {}));
  let DisplayCutoutShape;
  ((DisplayCutoutShape2) => {
    DisplayCutoutShape2["Pill"] = "pill";
    DisplayCutoutShape2["Notch"] = "notch";
    DisplayCutoutShape2["Circle"] = "circle";
    DisplayCutoutShape2["Rectangle"] = "rectangle";
  })(DisplayCutoutShape = Overlay2.DisplayCutoutShape || (Overlay2.DisplayCutoutShape = {}));
  let InspectMode;
  ((InspectMode2) => {
    InspectMode2["SearchForNode"] = "searchForNode";
    InspectMode2["SearchForUAShadowDOM"] = "searchForUAShadowDOM";
    InspectMode2["CaptureAreaScreenshot"] = "captureAreaScreenshot";
    InspectMode2["None"] = "none";
  })(InspectMode = Overlay2.InspectMode || (Overlay2.InspectMode = {}));
})(Overlay || (Overlay = {}));
var Page;
((Page2) => {
  let AdFrameType;
  ((AdFrameType2) => {
    AdFrameType2["None"] = "none";
    AdFrameType2["Child"] = "child";
    AdFrameType2["Root"] = "root";
  })(AdFrameType = Page2.AdFrameType || (Page2.AdFrameType = {}));
  let AdFrameExplanation;
  ((AdFrameExplanation2) => {
    AdFrameExplanation2["ParentIsAd"] = "ParentIsAd";
    AdFrameExplanation2["CreatedByAdScript"] = "CreatedByAdScript";
    AdFrameExplanation2["MatchedBlockingRule"] = "MatchedBlockingRule";
  })(AdFrameExplanation = Page2.AdFrameExplanation || (Page2.AdFrameExplanation = {}));
  let SecureContextType;
  ((SecureContextType2) => {
    SecureContextType2["Secure"] = "Secure";
    SecureContextType2["SecureLocalhost"] = "SecureLocalhost";
    SecureContextType2["InsecureScheme"] = "InsecureScheme";
    SecureContextType2["InsecureAncestor"] = "InsecureAncestor";
  })(SecureContextType = Page2.SecureContextType || (Page2.SecureContextType = {}));
  let CrossOriginIsolatedContextType;
  ((CrossOriginIsolatedContextType2) => {
    CrossOriginIsolatedContextType2["Isolated"] = "Isolated";
    CrossOriginIsolatedContextType2["NotIsolated"] = "NotIsolated";
    CrossOriginIsolatedContextType2["NotIsolatedFeatureDisabled"] = "NotIsolatedFeatureDisabled";
  })(CrossOriginIsolatedContextType = Page2.CrossOriginIsolatedContextType || (Page2.CrossOriginIsolatedContextType = {}));
  let GatedAPIFeatures;
  ((GatedAPIFeatures2) => {
    GatedAPIFeatures2["SharedArrayBuffers"] = "SharedArrayBuffers";
    GatedAPIFeatures2["SharedArrayBuffersTransferAllowed"] = "SharedArrayBuffersTransferAllowed";
    GatedAPIFeatures2["PerformanceMeasureMemory"] = "PerformanceMeasureMemory";
    GatedAPIFeatures2["PerformanceProfile"] = "PerformanceProfile";
  })(GatedAPIFeatures = Page2.GatedAPIFeatures || (Page2.GatedAPIFeatures = {}));
  let PermissionsPolicyFeature;
  ((PermissionsPolicyFeature2) => {
    PermissionsPolicyFeature2["Accelerometer"] = "accelerometer";
    PermissionsPolicyFeature2["AllScreensCapture"] = "all-screens-capture";
    PermissionsPolicyFeature2["AmbientLightSensor"] = "ambient-light-sensor";
    PermissionsPolicyFeature2["AriaNotify"] = "aria-notify";
    PermissionsPolicyFeature2["Autofill"] = "autofill";
    PermissionsPolicyFeature2["Autoplay"] = "autoplay";
    PermissionsPolicyFeature2["Bluetooth"] = "bluetooth";
    PermissionsPolicyFeature2["Camera"] = "camera";
    PermissionsPolicyFeature2["CapturedSurfaceControl"] = "captured-surface-control";
    PermissionsPolicyFeature2["ChDpr"] = "ch-dpr";
    PermissionsPolicyFeature2["ChDeviceMemory"] = "ch-device-memory";
    PermissionsPolicyFeature2["ChDownlink"] = "ch-downlink";
    PermissionsPolicyFeature2["ChEct"] = "ch-ect";
    PermissionsPolicyFeature2["ChPrefersColorScheme"] = "ch-prefers-color-scheme";
    PermissionsPolicyFeature2["ChPrefersReducedMotion"] = "ch-prefers-reduced-motion";
    PermissionsPolicyFeature2["ChPrefersReducedTransparency"] = "ch-prefers-reduced-transparency";
    PermissionsPolicyFeature2["ChRtt"] = "ch-rtt";
    PermissionsPolicyFeature2["ChSaveData"] = "ch-save-data";
    PermissionsPolicyFeature2["ChUa"] = "ch-ua";
    PermissionsPolicyFeature2["ChUaArch"] = "ch-ua-arch";
    PermissionsPolicyFeature2["ChUaBitness"] = "ch-ua-bitness";
    PermissionsPolicyFeature2["ChUaHighEntropyValues"] = "ch-ua-high-entropy-values";
    PermissionsPolicyFeature2["ChUaPlatform"] = "ch-ua-platform";
    PermissionsPolicyFeature2["ChUaModel"] = "ch-ua-model";
    PermissionsPolicyFeature2["ChUaMobile"] = "ch-ua-mobile";
    PermissionsPolicyFeature2["ChUaFormFactors"] = "ch-ua-form-factors";
    PermissionsPolicyFeature2["ChUaFullVersion"] = "ch-ua-full-version";
    PermissionsPolicyFeature2["ChUaFullVersionList"] = "ch-ua-full-version-list";
    PermissionsPolicyFeature2["ChUaPlatformVersion"] = "ch-ua-platform-version";
    PermissionsPolicyFeature2["ChUaWow64"] = "ch-ua-wow64";
    PermissionsPolicyFeature2["ChViewportHeight"] = "ch-viewport-height";
    PermissionsPolicyFeature2["ChViewportWidth"] = "ch-viewport-width";
    PermissionsPolicyFeature2["ChWidth"] = "ch-width";
    PermissionsPolicyFeature2["ClipboardRead"] = "clipboard-read";
    PermissionsPolicyFeature2["ClipboardWrite"] = "clipboard-write";
    PermissionsPolicyFeature2["ComputePressure"] = "compute-pressure";
    PermissionsPolicyFeature2["ControlledFrame"] = "controlled-frame";
    PermissionsPolicyFeature2["CrossOriginIsolated"] = "cross-origin-isolated";
    PermissionsPolicyFeature2["CrossOriginStorage"] = "cross-origin-storage";
    PermissionsPolicyFeature2["DeferredFetch"] = "deferred-fetch";
    PermissionsPolicyFeature2["DeferredFetchMinimal"] = "deferred-fetch-minimal";
    PermissionsPolicyFeature2["DeviceAttributes"] = "device-attributes";
    PermissionsPolicyFeature2["DigitalCredentialsCreate"] = "digital-credentials-create";
    PermissionsPolicyFeature2["DigitalCredentialsGet"] = "digital-credentials-get";
    PermissionsPolicyFeature2["DirectSockets"] = "direct-sockets";
    PermissionsPolicyFeature2["DirectSocketsMulticast"] = "direct-sockets-multicast";
    PermissionsPolicyFeature2["DisplayCapture"] = "display-capture";
    PermissionsPolicyFeature2["DocumentDomain"] = "document-domain";
    PermissionsPolicyFeature2["EncryptedMedia"] = "encrypted-media";
    PermissionsPolicyFeature2["ExecutionWhileOutOfViewport"] = "execution-while-out-of-viewport";
    PermissionsPolicyFeature2["ExecutionWhileNotRendered"] = "execution-while-not-rendered";
    PermissionsPolicyFeature2["FocusWithoutUserActivation"] = "focus-without-user-activation";
    PermissionsPolicyFeature2["Fullscreen"] = "fullscreen";
    PermissionsPolicyFeature2["Frobulate"] = "frobulate";
    PermissionsPolicyFeature2["Gamepad"] = "gamepad";
    PermissionsPolicyFeature2["Geolocation"] = "geolocation";
    PermissionsPolicyFeature2["Gyroscope"] = "gyroscope";
    PermissionsPolicyFeature2["Haptics"] = "haptics";
    PermissionsPolicyFeature2["Hid"] = "hid";
    PermissionsPolicyFeature2["IdentityCredentialsGet"] = "identity-credentials-get";
    PermissionsPolicyFeature2["IdleDetection"] = "idle-detection";
    PermissionsPolicyFeature2["KeyboardMap"] = "keyboard-map";
    PermissionsPolicyFeature2["LanguageDetector"] = "language-detector";
    PermissionsPolicyFeature2["LanguageModel"] = "language-model";
    PermissionsPolicyFeature2["LocalFonts"] = "local-fonts";
    PermissionsPolicyFeature2["LocalNetwork"] = "local-network";
    PermissionsPolicyFeature2["LocalNetworkAccess"] = "local-network-access";
    PermissionsPolicyFeature2["LoopbackNetwork"] = "loopback-network";
    PermissionsPolicyFeature2["Magnetometer"] = "magnetometer";
    PermissionsPolicyFeature2["ManualText"] = "manual-text";
    PermissionsPolicyFeature2["MediaPlaybackWhileNotVisible"] = "media-playback-while-not-visible";
    PermissionsPolicyFeature2["Microphone"] = "microphone";
    PermissionsPolicyFeature2["Midi"] = "midi";
    PermissionsPolicyFeature2["Monetization"] = "monetization";
    PermissionsPolicyFeature2["OnDeviceSpeechRecognition"] = "on-device-speech-recognition";
    PermissionsPolicyFeature2["OtpCredentials"] = "otp-credentials";
    PermissionsPolicyFeature2["Payment"] = "payment";
    PermissionsPolicyFeature2["PictureInPicture"] = "picture-in-picture";
    PermissionsPolicyFeature2["PrivateStateTokenIssuance"] = "private-state-token-issuance";
    PermissionsPolicyFeature2["PrivateStateTokenRedemption"] = "private-state-token-redemption";
    PermissionsPolicyFeature2["PublickeyCredentialsCreate"] = "publickey-credentials-create";
    PermissionsPolicyFeature2["PublickeyCredentialsGet"] = "publickey-credentials-get";
    PermissionsPolicyFeature2["PublickeyCredentialsRemoteClientDataJson"] = "publickey-credentials-remote-client-data-json";
    PermissionsPolicyFeature2["Rewriter"] = "rewriter";
    PermissionsPolicyFeature2["ScreenWakeLock"] = "screen-wake-lock";
    PermissionsPolicyFeature2["SemanticEmbedder"] = "semantic-embedder";
    PermissionsPolicyFeature2["Serial"] = "serial";
    PermissionsPolicyFeature2["SmartCard"] = "smart-card";
    PermissionsPolicyFeature2["SpeakerSelection"] = "speaker-selection";
    PermissionsPolicyFeature2["StorageAccess"] = "storage-access";
    PermissionsPolicyFeature2["SubApps"] = "sub-apps";
    PermissionsPolicyFeature2["Summarizer"] = "summarizer";
    PermissionsPolicyFeature2["SyncXhr"] = "sync-xhr";
    PermissionsPolicyFeature2["ToolComposition"] = "tool-composition";
    PermissionsPolicyFeature2["Translator"] = "translator";
    PermissionsPolicyFeature2["UnboundedElement"] = "unbounded-element";
    PermissionsPolicyFeature2["Unload"] = "unload";
    PermissionsPolicyFeature2["Usb"] = "usb";
    PermissionsPolicyFeature2["UsbUnrestricted"] = "usb-unrestricted";
    PermissionsPolicyFeature2["VerticalScroll"] = "vertical-scroll";
    PermissionsPolicyFeature2["WebAppInstallation"] = "web-app-installation";
    PermissionsPolicyFeature2["Webnn"] = "webnn";
    PermissionsPolicyFeature2["WebPrinting"] = "web-printing";
    PermissionsPolicyFeature2["WebShare"] = "web-share";
    PermissionsPolicyFeature2["WindowManagement"] = "window-management";
    PermissionsPolicyFeature2["Writer"] = "writer";
    PermissionsPolicyFeature2["XrSpatialTracking"] = "xr-spatial-tracking";
  })(PermissionsPolicyFeature = Page2.PermissionsPolicyFeature || (Page2.PermissionsPolicyFeature = {}));
  let PermissionsPolicyBlockReason;
  ((PermissionsPolicyBlockReason2) => {
    PermissionsPolicyBlockReason2["Header"] = "Header";
    PermissionsPolicyBlockReason2["IframeAttribute"] = "IframeAttribute";
    PermissionsPolicyBlockReason2["InFencedFrameTree"] = "InFencedFrameTree";
    PermissionsPolicyBlockReason2["InIsolatedApp"] = "InIsolatedApp";
  })(PermissionsPolicyBlockReason = Page2.PermissionsPolicyBlockReason || (Page2.PermissionsPolicyBlockReason = {}));
  let OriginTrialTokenStatus;
  ((OriginTrialTokenStatus2) => {
    OriginTrialTokenStatus2["Success"] = "Success";
    OriginTrialTokenStatus2["NotSupported"] = "NotSupported";
    OriginTrialTokenStatus2["Insecure"] = "Insecure";
    OriginTrialTokenStatus2["Expired"] = "Expired";
    OriginTrialTokenStatus2["WrongOrigin"] = "WrongOrigin";
    OriginTrialTokenStatus2["InvalidSignature"] = "InvalidSignature";
    OriginTrialTokenStatus2["Malformed"] = "Malformed";
    OriginTrialTokenStatus2["WrongVersion"] = "WrongVersion";
    OriginTrialTokenStatus2["FeatureDisabled"] = "FeatureDisabled";
    OriginTrialTokenStatus2["TokenDisabled"] = "TokenDisabled";
    OriginTrialTokenStatus2["FeatureDisabledForUser"] = "FeatureDisabledForUser";
    OriginTrialTokenStatus2["UnknownTrial"] = "UnknownTrial";
  })(OriginTrialTokenStatus = Page2.OriginTrialTokenStatus || (Page2.OriginTrialTokenStatus = {}));
  let OriginTrialStatus;
  ((OriginTrialStatus2) => {
    OriginTrialStatus2["Enabled"] = "Enabled";
    OriginTrialStatus2["ValidTokenNotProvided"] = "ValidTokenNotProvided";
    OriginTrialStatus2["OSNotSupported"] = "OSNotSupported";
    OriginTrialStatus2["TrialNotAllowed"] = "TrialNotAllowed";
  })(OriginTrialStatus = Page2.OriginTrialStatus || (Page2.OriginTrialStatus = {}));
  let OriginTrialUsageRestriction;
  ((OriginTrialUsageRestriction2) => {
    OriginTrialUsageRestriction2["None"] = "None";
    OriginTrialUsageRestriction2["Subset"] = "Subset";
  })(OriginTrialUsageRestriction = Page2.OriginTrialUsageRestriction || (Page2.OriginTrialUsageRestriction = {}));
  let TransitionType;
  ((TransitionType2) => {
    TransitionType2["Link"] = "link";
    TransitionType2["Typed"] = "typed";
    TransitionType2["Address_bar"] = "address_bar";
    TransitionType2["Auto_bookmark"] = "auto_bookmark";
    TransitionType2["Auto_subframe"] = "auto_subframe";
    TransitionType2["Manual_subframe"] = "manual_subframe";
    TransitionType2["Generated"] = "generated";
    TransitionType2["Auto_toplevel"] = "auto_toplevel";
    TransitionType2["Form_submit"] = "form_submit";
    TransitionType2["Reload"] = "reload";
    TransitionType2["Keyword"] = "keyword";
    TransitionType2["Keyword_generated"] = "keyword_generated";
    TransitionType2["Other"] = "other";
  })(TransitionType = Page2.TransitionType || (Page2.TransitionType = {}));
  let DialogType;
  ((DialogType2) => {
    DialogType2["Alert"] = "alert";
    DialogType2["Confirm"] = "confirm";
    DialogType2["Prompt"] = "prompt";
    DialogType2["Beforeunload"] = "beforeunload";
  })(DialogType = Page2.DialogType || (Page2.DialogType = {}));
  let ClientNavigationReason;
  ((ClientNavigationReason2) => {
    ClientNavigationReason2["AnchorClick"] = "anchorClick";
    ClientNavigationReason2["FormSubmissionGet"] = "formSubmissionGet";
    ClientNavigationReason2["FormSubmissionPost"] = "formSubmissionPost";
    ClientNavigationReason2["HttpHeaderRefresh"] = "httpHeaderRefresh";
    ClientNavigationReason2["InitialFrameNavigation"] = "initialFrameNavigation";
    ClientNavigationReason2["MetaTagRefresh"] = "metaTagRefresh";
    ClientNavigationReason2["Other"] = "other";
    ClientNavigationReason2["PageBlockInterstitial"] = "pageBlockInterstitial";
    ClientNavigationReason2["Reload"] = "reload";
    ClientNavigationReason2["ScriptInitiated"] = "scriptInitiated";
  })(ClientNavigationReason = Page2.ClientNavigationReason || (Page2.ClientNavigationReason = {}));
  let ClientNavigationDisposition;
  ((ClientNavigationDisposition2) => {
    ClientNavigationDisposition2["CurrentTab"] = "currentTab";
    ClientNavigationDisposition2["NewTab"] = "newTab";
    ClientNavigationDisposition2["NewWindow"] = "newWindow";
    ClientNavigationDisposition2["Download"] = "download";
  })(ClientNavigationDisposition = Page2.ClientNavigationDisposition || (Page2.ClientNavigationDisposition = {}));
  let ReferrerPolicy;
  ((ReferrerPolicy2) => {
    ReferrerPolicy2["NoReferrer"] = "noReferrer";
    ReferrerPolicy2["NoReferrerWhenDowngrade"] = "noReferrerWhenDowngrade";
    ReferrerPolicy2["Origin"] = "origin";
    ReferrerPolicy2["OriginWhenCrossOrigin"] = "originWhenCrossOrigin";
    ReferrerPolicy2["SameOrigin"] = "sameOrigin";
    ReferrerPolicy2["StrictOrigin"] = "strictOrigin";
    ReferrerPolicy2["StrictOriginWhenCrossOrigin"] = "strictOriginWhenCrossOrigin";
    ReferrerPolicy2["UnsafeUrl"] = "unsafeUrl";
  })(ReferrerPolicy = Page2.ReferrerPolicy || (Page2.ReferrerPolicy = {}));
  let NavigationType;
  ((NavigationType2) => {
    NavigationType2["Navigation"] = "Navigation";
    NavigationType2["BackForwardCacheRestore"] = "BackForwardCacheRestore";
  })(NavigationType = Page2.NavigationType || (Page2.NavigationType = {}));
  let BackForwardCacheNotRestoredReason;
  ((BackForwardCacheNotRestoredReason2) => {
    BackForwardCacheNotRestoredReason2["NotPrimaryMainFrame"] = "NotPrimaryMainFrame";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabled"] = "BackForwardCacheDisabled";
    BackForwardCacheNotRestoredReason2["RelatedActiveContentsExist"] = "RelatedActiveContentsExist";
    BackForwardCacheNotRestoredReason2["HTTPStatusNotOK"] = "HTTPStatusNotOK";
    BackForwardCacheNotRestoredReason2["SchemeNotHTTPOrHTTPS"] = "SchemeNotHTTPOrHTTPS";
    BackForwardCacheNotRestoredReason2["Loading"] = "Loading";
    BackForwardCacheNotRestoredReason2["WasGrantedMediaAccess"] = "WasGrantedMediaAccess";
    BackForwardCacheNotRestoredReason2["DisableForRenderFrameHostCalled"] = "DisableForRenderFrameHostCalled";
    BackForwardCacheNotRestoredReason2["DomainNotAllowed"] = "DomainNotAllowed";
    BackForwardCacheNotRestoredReason2["HTTPMethodNotGET"] = "HTTPMethodNotGET";
    BackForwardCacheNotRestoredReason2["SubframeIsNavigating"] = "SubframeIsNavigating";
    BackForwardCacheNotRestoredReason2["Timeout"] = "Timeout";
    BackForwardCacheNotRestoredReason2["CacheLimit"] = "CacheLimit";
    BackForwardCacheNotRestoredReason2["JavaScriptExecution"] = "JavaScriptExecution";
    BackForwardCacheNotRestoredReason2["RendererProcessKilled"] = "RendererProcessKilled";
    BackForwardCacheNotRestoredReason2["RendererProcessCrashed"] = "RendererProcessCrashed";
    BackForwardCacheNotRestoredReason2["SchedulerTrackedFeatureUsed"] = "SchedulerTrackedFeatureUsed";
    BackForwardCacheNotRestoredReason2["ConflictingBrowsingInstance"] = "ConflictingBrowsingInstance";
    BackForwardCacheNotRestoredReason2["CacheFlushed"] = "CacheFlushed";
    BackForwardCacheNotRestoredReason2["ServiceWorkerVersionActivation"] = "ServiceWorkerVersionActivation";
    BackForwardCacheNotRestoredReason2["SessionRestored"] = "SessionRestored";
    BackForwardCacheNotRestoredReason2["ServiceWorkerPostMessage"] = "ServiceWorkerPostMessage";
    BackForwardCacheNotRestoredReason2["EnteredBackForwardCacheBeforeServiceWorkerHostAdded"] = "EnteredBackForwardCacheBeforeServiceWorkerHostAdded";
    BackForwardCacheNotRestoredReason2["RenderFrameHostReused_SameSite"] = "RenderFrameHostReused_SameSite";
    BackForwardCacheNotRestoredReason2["RenderFrameHostReused_CrossSite"] = "RenderFrameHostReused_CrossSite";
    BackForwardCacheNotRestoredReason2["ServiceWorkerClaim"] = "ServiceWorkerClaim";
    BackForwardCacheNotRestoredReason2["IgnoreEventAndEvict"] = "IgnoreEventAndEvict";
    BackForwardCacheNotRestoredReason2["HaveInnerContents"] = "HaveInnerContents";
    BackForwardCacheNotRestoredReason2["TimeoutPuttingInCache"] = "TimeoutPuttingInCache";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledByLowMemory"] = "BackForwardCacheDisabledByLowMemory";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledByCommandLine"] = "BackForwardCacheDisabledByCommandLine";
    BackForwardCacheNotRestoredReason2["NetworkRequestDatAPIpeDrainedAsBytesConsumer"] = "NetworkRequestDatapipeDrainedAsBytesConsumer";
    BackForwardCacheNotRestoredReason2["NetworkRequestRedirected"] = "NetworkRequestRedirected";
    BackForwardCacheNotRestoredReason2["NetworkRequestTimeout"] = "NetworkRequestTimeout";
    BackForwardCacheNotRestoredReason2["NetworkExceedsBufferLimit"] = "NetworkExceedsBufferLimit";
    BackForwardCacheNotRestoredReason2["NavigationCancelledWhileRestoring"] = "NavigationCancelledWhileRestoring";
    BackForwardCacheNotRestoredReason2["NotMostRecentNavigationEntry"] = "NotMostRecentNavigationEntry";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledForPrerender"] = "BackForwardCacheDisabledForPrerender";
    BackForwardCacheNotRestoredReason2["UserAgentOverrideDiffers"] = "UserAgentOverrideDiffers";
    BackForwardCacheNotRestoredReason2["ForegroundCacheLimit"] = "ForegroundCacheLimit";
    BackForwardCacheNotRestoredReason2["ForwardCacheDisabled"] = "ForwardCacheDisabled";
    BackForwardCacheNotRestoredReason2["BrowsingInstanceNotSwapped"] = "BrowsingInstanceNotSwapped";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledForDelegate"] = "BackForwardCacheDisabledForDelegate";
    BackForwardCacheNotRestoredReason2["UnloadHandlerExistsInMainFrame"] = "UnloadHandlerExistsInMainFrame";
    BackForwardCacheNotRestoredReason2["UnloadHandlerExistsInSubFrame"] = "UnloadHandlerExistsInSubFrame";
    BackForwardCacheNotRestoredReason2["ServiceWorkerUnregistration"] = "ServiceWorkerUnregistration";
    BackForwardCacheNotRestoredReason2["CacheControlNoStore"] = "CacheControlNoStore";
    BackForwardCacheNotRestoredReason2["CacheControlNoStoreCookieModified"] = "CacheControlNoStoreCookieModified";
    BackForwardCacheNotRestoredReason2["CacheControlNoStoreHTTPOnlyCookieModified"] = "CacheControlNoStoreHTTPOnlyCookieModified";
    BackForwardCacheNotRestoredReason2["NoResponseHead"] = "NoResponseHead";
    BackForwardCacheNotRestoredReason2["Unknown"] = "Unknown";
    BackForwardCacheNotRestoredReason2["ActivationNavigationsDisallowedForBug1234857"] = "ActivationNavigationsDisallowedForBug1234857";
    BackForwardCacheNotRestoredReason2["ErrorDocument"] = "ErrorDocument";
    BackForwardCacheNotRestoredReason2["FencedFramesEmbedder"] = "FencedFramesEmbedder";
    BackForwardCacheNotRestoredReason2["CookieDisabled"] = "CookieDisabled";
    BackForwardCacheNotRestoredReason2["HTTPAuthRequired"] = "HTTPAuthRequired";
    BackForwardCacheNotRestoredReason2["CookieFlushed"] = "CookieFlushed";
    BackForwardCacheNotRestoredReason2["BroadcastChannelOnMessage"] = "BroadcastChannelOnMessage";
    BackForwardCacheNotRestoredReason2["WebViewSettingsChanged"] = "WebViewSettingsChanged";
    BackForwardCacheNotRestoredReason2["WebViewJavaScriptObjectChanged"] = "WebViewJavaScriptObjectChanged";
    BackForwardCacheNotRestoredReason2["WebViewMessageListenerInjected"] = "WebViewMessageListenerInjected";
    BackForwardCacheNotRestoredReason2["WebViewSafeBrowsingAllowlistChanged"] = "WebViewSafeBrowsingAllowlistChanged";
    BackForwardCacheNotRestoredReason2["WebViewDocumentStartJavascriptChanged"] = "WebViewDocumentStartJavascriptChanged";
    BackForwardCacheNotRestoredReason2["WebSocket"] = "WebSocket";
    BackForwardCacheNotRestoredReason2["WebTransport"] = "WebTransport";
    BackForwardCacheNotRestoredReason2["WebRTC"] = "WebRTC";
    BackForwardCacheNotRestoredReason2["MainResourceHasCacheControlNoStore"] = "MainResourceHasCacheControlNoStore";
    BackForwardCacheNotRestoredReason2["MainResourceHasCacheControlNoCache"] = "MainResourceHasCacheControlNoCache";
    BackForwardCacheNotRestoredReason2["SubresourceHasCacheControlNoStore"] = "SubresourceHasCacheControlNoStore";
    BackForwardCacheNotRestoredReason2["SubresourceHasCacheControlNoCache"] = "SubresourceHasCacheControlNoCache";
    BackForwardCacheNotRestoredReason2["ContainsPlugins"] = "ContainsPlugins";
    BackForwardCacheNotRestoredReason2["DocumentLoaded"] = "DocumentLoaded";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestOthers"] = "OutstandingNetworkRequestOthers";
    BackForwardCacheNotRestoredReason2["RequestedMIDIPermission"] = "RequestedMIDIPermission";
    BackForwardCacheNotRestoredReason2["RequestedAudioCapturePermission"] = "RequestedAudioCapturePermission";
    BackForwardCacheNotRestoredReason2["RequestedVideoCapturePermission"] = "RequestedVideoCapturePermission";
    BackForwardCacheNotRestoredReason2["RequestedBackForwardCacheBlockedSensors"] = "RequestedBackForwardCacheBlockedSensors";
    BackForwardCacheNotRestoredReason2["RequestedBackgroundWorkPermission"] = "RequestedBackgroundWorkPermission";
    BackForwardCacheNotRestoredReason2["BroadcastChannel"] = "BroadcastChannel";
    BackForwardCacheNotRestoredReason2["WebXR"] = "WebXR";
    BackForwardCacheNotRestoredReason2["SharedWorker"] = "SharedWorker";
    BackForwardCacheNotRestoredReason2["SharedWorkerMessage"] = "SharedWorkerMessage";
    BackForwardCacheNotRestoredReason2["SharedWorkerWithNoActiveClient"] = "SharedWorkerWithNoActiveClient";
    BackForwardCacheNotRestoredReason2["WebLocks"] = "WebLocks";
    BackForwardCacheNotRestoredReason2["WebLocksContention"] = "WebLocksContention";
    BackForwardCacheNotRestoredReason2["WebHID"] = "WebHID";
    BackForwardCacheNotRestoredReason2["WebBluetooth"] = "WebBluetooth";
    BackForwardCacheNotRestoredReason2["WebShare"] = "WebShare";
    BackForwardCacheNotRestoredReason2["RequestedStorageAccessGrant"] = "RequestedStorageAccessGrant";
    BackForwardCacheNotRestoredReason2["WebNfc"] = "WebNfc";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestFetch"] = "OutstandingNetworkRequestFetch";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestXHR"] = "OutstandingNetworkRequestXHR";
    BackForwardCacheNotRestoredReason2["AppBanner"] = "AppBanner";
    BackForwardCacheNotRestoredReason2["Printing"] = "Printing";
    BackForwardCacheNotRestoredReason2["WebDatabase"] = "WebDatabase";
    BackForwardCacheNotRestoredReason2["PictureInPicture"] = "PictureInPicture";
    BackForwardCacheNotRestoredReason2["SpeechRecognizer"] = "SpeechRecognizer";
    BackForwardCacheNotRestoredReason2["IdleManager"] = "IdleManager";
    BackForwardCacheNotRestoredReason2["PaymentManager"] = "PaymentManager";
    BackForwardCacheNotRestoredReason2["SpeechSynthesis"] = "SpeechSynthesis";
    BackForwardCacheNotRestoredReason2["KeyboardLock"] = "KeyboardLock";
    BackForwardCacheNotRestoredReason2["WebOTPService"] = "WebOTPService";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestDirectSocket"] = "OutstandingNetworkRequestDirectSocket";
    BackForwardCacheNotRestoredReason2["InjectedJavascript"] = "InjectedJavascript";
    BackForwardCacheNotRestoredReason2["InjectedStyleSheet"] = "InjectedStyleSheet";
    BackForwardCacheNotRestoredReason2["KeepaliveRequest"] = "KeepaliveRequest";
    BackForwardCacheNotRestoredReason2["IndexedDBEvent"] = "IndexedDBEvent";
    BackForwardCacheNotRestoredReason2["Dummy"] = "Dummy";
    BackForwardCacheNotRestoredReason2["JsNetworkRequestReceivedCacheControlNoStoreResource"] = "JsNetworkRequestReceivedCacheControlNoStoreResource";
    BackForwardCacheNotRestoredReason2["WebRTCUsedWithCCNS"] = "WebRTCUsedWithCCNS";
    BackForwardCacheNotRestoredReason2["WebTransportUsedWithCCNS"] = "WebTransportUsedWithCCNS";
    BackForwardCacheNotRestoredReason2["WebSocketUsedWithCCNS"] = "WebSocketUsedWithCCNS";
    BackForwardCacheNotRestoredReason2["SmartCard"] = "SmartCard";
    BackForwardCacheNotRestoredReason2["LiveMediaStreamTrack"] = "LiveMediaStreamTrack";
    BackForwardCacheNotRestoredReason2["UnloadHandler"] = "UnloadHandler";
    BackForwardCacheNotRestoredReason2["ParserAborted"] = "ParserAborted";
    BackForwardCacheNotRestoredReason2["ContentSecurityHandler"] = "ContentSecurityHandler";
    BackForwardCacheNotRestoredReason2["ContentWebAuthenticationAPI"] = "ContentWebAuthenticationAPI";
    BackForwardCacheNotRestoredReason2["ContentFileChooser"] = "ContentFileChooser";
    BackForwardCacheNotRestoredReason2["ContentSerial"] = "ContentSerial";
    BackForwardCacheNotRestoredReason2["ContentFileSystemAccess"] = "ContentFileSystemAccess";
    BackForwardCacheNotRestoredReason2["ContentMediaDevicesDispatcherHost"] = "ContentMediaDevicesDispatcherHost";
    BackForwardCacheNotRestoredReason2["ContentWebBluetooth"] = "ContentWebBluetooth";
    BackForwardCacheNotRestoredReason2["ContentWebUSB"] = "ContentWebUSB";
    BackForwardCacheNotRestoredReason2["ContentMediaSessionService"] = "ContentMediaSessionService";
    BackForwardCacheNotRestoredReason2["ContentScreenReader"] = "ContentScreenReader";
    BackForwardCacheNotRestoredReason2["ContentDiscarded"] = "ContentDiscarded";
    BackForwardCacheNotRestoredReason2["EmbedderPopupBlockerTabHelper"] = "EmbedderPopupBlockerTabHelper";
    BackForwardCacheNotRestoredReason2["EmbedderSafeBrowsingTriggeredPopupBlocker"] = "EmbedderSafeBrowsingTriggeredPopupBlocker";
    BackForwardCacheNotRestoredReason2["EmbedderSafeBrowsingThreatDetails"] = "EmbedderSafeBrowsingThreatDetails";
    BackForwardCacheNotRestoredReason2["EmbedderAppBannerManager"] = "EmbedderAppBannerManager";
    BackForwardCacheNotRestoredReason2["EmbedderDomDistillerViewerSource"] = "EmbedderDomDistillerViewerSource";
    BackForwardCacheNotRestoredReason2["EmbedderDomDistillerSelfDeletingRequestDelegate"] = "EmbedderDomDistillerSelfDeletingRequestDelegate";
    BackForwardCacheNotRestoredReason2["EmbedderOomInterventionTabHelper"] = "EmbedderOomInterventionTabHelper";
    BackForwardCacheNotRestoredReason2["EmbedderOfflinePage"] = "EmbedderOfflinePage";
    BackForwardCacheNotRestoredReason2["EmbedderChromePasswordManagerClientBindCredentialManager"] = "EmbedderChromePasswordManagerClientBindCredentialManager";
    BackForwardCacheNotRestoredReason2["EmbedderPermissionRequestManager"] = "EmbedderPermissionRequestManager";
    BackForwardCacheNotRestoredReason2["EmbedderModalDialog"] = "EmbedderModalDialog";
    BackForwardCacheNotRestoredReason2["EmbedderExtensions"] = "EmbedderExtensions";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionMessaging"] = "EmbedderExtensionMessaging";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionMessagingForOpenPort"] = "EmbedderExtensionMessagingForOpenPort";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionSentMessageToCachedFrame"] = "EmbedderExtensionSentMessageToCachedFrame";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionFrame"] = "EmbedderExtensionFrame";
    BackForwardCacheNotRestoredReason2["EmbedderPrivilegedWebContents"] = "EmbedderPrivilegedWebContents";
    BackForwardCacheNotRestoredReason2["RequestedByWebViewClient"] = "RequestedByWebViewClient";
    BackForwardCacheNotRestoredReason2["PostMessageByWebViewClient"] = "PostMessageByWebViewClient";
    BackForwardCacheNotRestoredReason2["CacheControlNoStoreDeviceBoundSessionTerminated"] = "CacheControlNoStoreDeviceBoundSessionTerminated";
    BackForwardCacheNotRestoredReason2["CacheLimitPrunedOnModerateMemoryPressure"] = "CacheLimitPrunedOnModerateMemoryPressure";
    BackForwardCacheNotRestoredReason2["CacheLimitPrunedOnCriticalMemoryPressure"] = "CacheLimitPrunedOnCriticalMemoryPressure";
  })(BackForwardCacheNotRestoredReason = Page2.BackForwardCacheNotRestoredReason || (Page2.BackForwardCacheNotRestoredReason = {}));
  let BackForwardCacheNotRestoredReasonType;
  ((BackForwardCacheNotRestoredReasonType2) => {
    BackForwardCacheNotRestoredReasonType2["SupportPending"] = "SupportPending";
    BackForwardCacheNotRestoredReasonType2["PageSupportNeeded"] = "PageSupportNeeded";
    BackForwardCacheNotRestoredReasonType2["Circumstantial"] = "Circumstantial";
  })(BackForwardCacheNotRestoredReasonType = Page2.BackForwardCacheNotRestoredReasonType || (Page2.BackForwardCacheNotRestoredReasonType = {}));
  let CaptureScreenshotRequestFormat;
  ((CaptureScreenshotRequestFormat2) => {
    CaptureScreenshotRequestFormat2["Jpeg"] = "jpeg";
    CaptureScreenshotRequestFormat2["Png"] = "png";
    CaptureScreenshotRequestFormat2["Webp"] = "webp";
  })(CaptureScreenshotRequestFormat = Page2.CaptureScreenshotRequestFormat || (Page2.CaptureScreenshotRequestFormat = {}));
  let CaptureSnapshotRequestFormat;
  ((CaptureSnapshotRequestFormat2) => {
    CaptureSnapshotRequestFormat2["MHTML"] = "mhtml";
  })(CaptureSnapshotRequestFormat = Page2.CaptureSnapshotRequestFormat || (Page2.CaptureSnapshotRequestFormat = {}));
  let PrintToPDFRequestTransferMode;
  ((PrintToPDFRequestTransferMode2) => {
    PrintToPDFRequestTransferMode2["ReturnAsBase64"] = "ReturnAsBase64";
    PrintToPDFRequestTransferMode2["ReturnAsStream"] = "ReturnAsStream";
  })(PrintToPDFRequestTransferMode = Page2.PrintToPDFRequestTransferMode || (Page2.PrintToPDFRequestTransferMode = {}));
  let SetDownloadBehaviorRequestBehavior;
  ((SetDownloadBehaviorRequestBehavior2) => {
    SetDownloadBehaviorRequestBehavior2["Deny"] = "deny";
    SetDownloadBehaviorRequestBehavior2["Allow"] = "allow";
    SetDownloadBehaviorRequestBehavior2["Default"] = "default";
  })(SetDownloadBehaviorRequestBehavior = Page2.SetDownloadBehaviorRequestBehavior || (Page2.SetDownloadBehaviorRequestBehavior = {}));
  let SetTouchEmulationEnabledRequestConfiguration;
  ((SetTouchEmulationEnabledRequestConfiguration2) => {
    SetTouchEmulationEnabledRequestConfiguration2["Mobile"] = "mobile";
    SetTouchEmulationEnabledRequestConfiguration2["Desktop"] = "desktop";
  })(SetTouchEmulationEnabledRequestConfiguration = Page2.SetTouchEmulationEnabledRequestConfiguration || (Page2.SetTouchEmulationEnabledRequestConfiguration = {}));
  let StartScreencastRequestFormat;
  ((StartScreencastRequestFormat2) => {
    StartScreencastRequestFormat2["Jpeg"] = "jpeg";
    StartScreencastRequestFormat2["Png"] = "png";
  })(StartScreencastRequestFormat = Page2.StartScreencastRequestFormat || (Page2.StartScreencastRequestFormat = {}));
  let StartScreenRecordingRequestCaptureArea;
  ((StartScreenRecordingRequestCaptureArea2) => {
    StartScreenRecordingRequestCaptureArea2["Target"] = "target";
    StartScreenRecordingRequestCaptureArea2["BrowserWindow"] = "browserWindow";
  })(StartScreenRecordingRequestCaptureArea = Page2.StartScreenRecordingRequestCaptureArea || (Page2.StartScreenRecordingRequestCaptureArea = {}));
  let StartScreenRecordingRequestFormat;
  ((StartScreenRecordingRequestFormat2) => {
    StartScreenRecordingRequestFormat2["Mp4"] = "mp4";
    StartScreenRecordingRequestFormat2["Webm"] = "webm";
  })(StartScreenRecordingRequestFormat = Page2.StartScreenRecordingRequestFormat || (Page2.StartScreenRecordingRequestFormat = {}));
  let SetWebLifecycleStateRequestState;
  ((SetWebLifecycleStateRequestState2) => {
    SetWebLifecycleStateRequestState2["Frozen"] = "frozen";
    SetWebLifecycleStateRequestState2["Active"] = "active";
  })(SetWebLifecycleStateRequestState = Page2.SetWebLifecycleStateRequestState || (Page2.SetWebLifecycleStateRequestState = {}));
  let SetSPCTransactionModeRequestMode;
  ((SetSPCTransactionModeRequestMode2) => {
    SetSPCTransactionModeRequestMode2["None"] = "none";
    SetSPCTransactionModeRequestMode2["AutoAccept"] = "autoAccept";
    SetSPCTransactionModeRequestMode2["AutoChooseToAuthAnotherWay"] = "autoChooseToAuthAnotherWay";
    SetSPCTransactionModeRequestMode2["AutoReject"] = "autoReject";
    SetSPCTransactionModeRequestMode2["AutoOptOut"] = "autoOptOut";
  })(SetSPCTransactionModeRequestMode = Page2.SetSPCTransactionModeRequestMode || (Page2.SetSPCTransactionModeRequestMode = {}));
  let SetRPHRegistrationModeRequestMode;
  ((SetRPHRegistrationModeRequestMode2) => {
    SetRPHRegistrationModeRequestMode2["None"] = "none";
    SetRPHRegistrationModeRequestMode2["AutoAccept"] = "autoAccept";
    SetRPHRegistrationModeRequestMode2["AutoReject"] = "autoReject";
  })(SetRPHRegistrationModeRequestMode = Page2.SetRPHRegistrationModeRequestMode || (Page2.SetRPHRegistrationModeRequestMode = {}));
  let SetInterceptFileChooserDialogRequestMode;
  ((SetInterceptFileChooserDialogRequestMode2) => {
    SetInterceptFileChooserDialogRequestMode2["Handle"] = "handle";
    SetInterceptFileChooserDialogRequestMode2["Cancel"] = "cancel";
  })(SetInterceptFileChooserDialogRequestMode = Page2.SetInterceptFileChooserDialogRequestMode || (Page2.SetInterceptFileChooserDialogRequestMode = {}));
  let HandleFileChooserRequestAction;
  ((HandleFileChooserRequestAction2) => {
    HandleFileChooserRequestAction2["Accept"] = "accept";
    HandleFileChooserRequestAction2["Cancel"] = "cancel";
  })(HandleFileChooserRequestAction = Page2.HandleFileChooserRequestAction || (Page2.HandleFileChooserRequestAction = {}));
  let FileChooserOpenedEventMode;
  ((FileChooserOpenedEventMode2) => {
    FileChooserOpenedEventMode2["SelectSingle"] = "selectSingle";
    FileChooserOpenedEventMode2["SelectMultiple"] = "selectMultiple";
  })(FileChooserOpenedEventMode = Page2.FileChooserOpenedEventMode || (Page2.FileChooserOpenedEventMode = {}));
  let FileChooserOpenedEventType;
  ((FileChooserOpenedEventType2) => {
    FileChooserOpenedEventType2["OpenFile"] = "openFile";
    FileChooserOpenedEventType2["SaveFile"] = "saveFile";
    FileChooserOpenedEventType2["Directory"] = "directory";
  })(FileChooserOpenedEventType = Page2.FileChooserOpenedEventType || (Page2.FileChooserOpenedEventType = {}));
  let FrameDetachedEventReason;
  ((FrameDetachedEventReason2) => {
    FrameDetachedEventReason2["Remove"] = "remove";
    FrameDetachedEventReason2["Swap"] = "swap";
  })(FrameDetachedEventReason = Page2.FrameDetachedEventReason || (Page2.FrameDetachedEventReason = {}));
  let FrameStartedNavigatingEventNavigationType;
  ((FrameStartedNavigatingEventNavigationType2) => {
    FrameStartedNavigatingEventNavigationType2["Reload"] = "reload";
    FrameStartedNavigatingEventNavigationType2["ReloadBypassingCache"] = "reloadBypassingCache";
    FrameStartedNavigatingEventNavigationType2["Restore"] = "restore";
    FrameStartedNavigatingEventNavigationType2["RestoreWithPost"] = "restoreWithPost";
    FrameStartedNavigatingEventNavigationType2["HistorySameDocument"] = "historySameDocument";
    FrameStartedNavigatingEventNavigationType2["HistoryDifferentDocument"] = "historyDifferentDocument";
    FrameStartedNavigatingEventNavigationType2["SameDocument"] = "sameDocument";
    FrameStartedNavigatingEventNavigationType2["DifferentDocument"] = "differentDocument";
  })(FrameStartedNavigatingEventNavigationType = Page2.FrameStartedNavigatingEventNavigationType || (Page2.FrameStartedNavigatingEventNavigationType = {}));
  let DownloadProgressEventState;
  ((DownloadProgressEventState2) => {
    DownloadProgressEventState2["InProgress"] = "inProgress";
    DownloadProgressEventState2["Completed"] = "completed";
    DownloadProgressEventState2["Canceled"] = "canceled";
  })(DownloadProgressEventState = Page2.DownloadProgressEventState || (Page2.DownloadProgressEventState = {}));
  let NavigatedWithinDocumentEventNavigationType;
  ((NavigatedWithinDocumentEventNavigationType2) => {
    NavigatedWithinDocumentEventNavigationType2["Fragment"] = "fragment";
    NavigatedWithinDocumentEventNavigationType2["HistoryAPI"] = "historyApi";
    NavigatedWithinDocumentEventNavigationType2["Other"] = "other";
  })(NavigatedWithinDocumentEventNavigationType = Page2.NavigatedWithinDocumentEventNavigationType || (Page2.NavigatedWithinDocumentEventNavigationType = {}));
})(Page || (Page = {}));
var Performance;
((Performance2) => {
  let EnableRequestTimeDomain;
  ((EnableRequestTimeDomain2) => {
    EnableRequestTimeDomain2["TimeTicks"] = "timeTicks";
    EnableRequestTimeDomain2["ThreadTicks"] = "threadTicks";
  })(EnableRequestTimeDomain = Performance2.EnableRequestTimeDomain || (Performance2.EnableRequestTimeDomain = {}));
  let SetTimeDomainRequestTimeDomain;
  ((SetTimeDomainRequestTimeDomain2) => {
    SetTimeDomainRequestTimeDomain2["TimeTicks"] = "timeTicks";
    SetTimeDomainRequestTimeDomain2["ThreadTicks"] = "threadTicks";
  })(SetTimeDomainRequestTimeDomain = Performance2.SetTimeDomainRequestTimeDomain || (Performance2.SetTimeDomainRequestTimeDomain = {}));
})(Performance || (Performance = {}));
var Preload;
((Preload2) => {
  let RuleSetErrorType;
  ((RuleSetErrorType2) => {
    RuleSetErrorType2["SourceIsNotJsonObject"] = "SourceIsNotJsonObject";
    RuleSetErrorType2["InvalidRulesSkipped"] = "InvalidRulesSkipped";
    RuleSetErrorType2["InvalidRulesetLevelTag"] = "InvalidRulesetLevelTag";
  })(RuleSetErrorType = Preload2.RuleSetErrorType || (Preload2.RuleSetErrorType = {}));
  let SpeculationAction;
  ((SpeculationAction2) => {
    SpeculationAction2["Prefetch"] = "Prefetch";
    SpeculationAction2["Prerender"] = "Prerender";
    SpeculationAction2["PrerenderUntilScript"] = "PrerenderUntilScript";
  })(SpeculationAction = Preload2.SpeculationAction || (Preload2.SpeculationAction = {}));
  let SpeculationTargetHint;
  ((SpeculationTargetHint2) => {
    SpeculationTargetHint2["Blank"] = "Blank";
    SpeculationTargetHint2["Self"] = "Self";
  })(SpeculationTargetHint = Preload2.SpeculationTargetHint || (Preload2.SpeculationTargetHint = {}));
  let PrerenderFinalStatus;
  ((PrerenderFinalStatus2) => {
    PrerenderFinalStatus2["Activated"] = "Activated";
    PrerenderFinalStatus2["Destroyed"] = "Destroyed";
    PrerenderFinalStatus2["LowEndDevice"] = "LowEndDevice";
    PrerenderFinalStatus2["InvalidSchemeRedirect"] = "InvalidSchemeRedirect";
    PrerenderFinalStatus2["InvalidSchemeNavigation"] = "InvalidSchemeNavigation";
    PrerenderFinalStatus2["NavigationRequestBlockedByCsp"] = "NavigationRequestBlockedByCsp";
    PrerenderFinalStatus2["MojoBinderPolicy"] = "MojoBinderPolicy";
    PrerenderFinalStatus2["RendererProcessCrashed"] = "RendererProcessCrashed";
    PrerenderFinalStatus2["RendererProcessKilled"] = "RendererProcessKilled";
    PrerenderFinalStatus2["Download"] = "Download";
    PrerenderFinalStatus2["TriggerDestroyed"] = "TriggerDestroyed";
    PrerenderFinalStatus2["NavigationNotCommitted"] = "NavigationNotCommitted";
    PrerenderFinalStatus2["NavigationBadHttpStatus"] = "NavigationBadHttpStatus";
    PrerenderFinalStatus2["ClientCertRequested"] = "ClientCertRequested";
    PrerenderFinalStatus2["NavigationRequestNetworkError"] = "NavigationRequestNetworkError";
    PrerenderFinalStatus2["CancelAllHostsForTesting"] = "CancelAllHostsForTesting";
    PrerenderFinalStatus2["DidFailLoad"] = "DidFailLoad";
    PrerenderFinalStatus2["Stop"] = "Stop";
    PrerenderFinalStatus2["SslCertificateError"] = "SslCertificateError";
    PrerenderFinalStatus2["LoginAuthRequested"] = "LoginAuthRequested";
    PrerenderFinalStatus2["UaChangeRequiresReload"] = "UaChangeRequiresReload";
    PrerenderFinalStatus2["BlockedByClient"] = "BlockedByClient";
    PrerenderFinalStatus2["AudioOutputDeviceRequested"] = "AudioOutputDeviceRequested";
    PrerenderFinalStatus2["MixedContent"] = "MixedContent";
    PrerenderFinalStatus2["TriggerBackgrounded"] = "TriggerBackgrounded";
    PrerenderFinalStatus2["MemoryLimitExceeded"] = "MemoryLimitExceeded";
    PrerenderFinalStatus2["DataSaverEnabled"] = "DataSaverEnabled";
    PrerenderFinalStatus2["TriggerUrlHasEffectiveUrl"] = "TriggerUrlHasEffectiveUrl";
    PrerenderFinalStatus2["ActivatedBeforeStarted"] = "ActivatedBeforeStarted";
    PrerenderFinalStatus2["InactivePageRestriction"] = "InactivePageRestriction";
    PrerenderFinalStatus2["StartFailed"] = "StartFailed";
    PrerenderFinalStatus2["TimeoutBackgrounded"] = "TimeoutBackgrounded";
    PrerenderFinalStatus2["CrossSiteRedirectInInitialNavigation"] = "CrossSiteRedirectInInitialNavigation";
    PrerenderFinalStatus2["CrossSiteNavigationInInitialNavigation"] = "CrossSiteNavigationInInitialNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginRedirectNotOptInInInitialNavigation"] = "SameSiteCrossOriginRedirectNotOptInInInitialNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginNavigationNotOptInInInitialNavigation"] = "SameSiteCrossOriginNavigationNotOptInInInitialNavigation";
    PrerenderFinalStatus2["ActivationNavigationParameterMismatch"] = "ActivationNavigationParameterMismatch";
    PrerenderFinalStatus2["ActivatedInBackground"] = "ActivatedInBackground";
    PrerenderFinalStatus2["EmbedderHostDisallowed"] = "EmbedderHostDisallowed";
    PrerenderFinalStatus2["ActivationNavigationDestroyedBeforeSuccess"] = "ActivationNavigationDestroyedBeforeSuccess";
    PrerenderFinalStatus2["TabClosedByUserGesture"] = "TabClosedByUserGesture";
    PrerenderFinalStatus2["TabClosedWithoutUserGesture"] = "TabClosedWithoutUserGesture";
    PrerenderFinalStatus2["PrimaryMainFrameRendererProcessCrashed"] = "PrimaryMainFrameRendererProcessCrashed";
    PrerenderFinalStatus2["PrimaryMainFrameRendererProcessKilled"] = "PrimaryMainFrameRendererProcessKilled";
    PrerenderFinalStatus2["ActivationFramePolicyNotCompatible"] = "ActivationFramePolicyNotCompatible";
    PrerenderFinalStatus2["PreloadingDisabled"] = "PreloadingDisabled";
    PrerenderFinalStatus2["BatterySaverEnabled"] = "BatterySaverEnabled";
    PrerenderFinalStatus2["ActivatedDuringMainFrameNavigation"] = "ActivatedDuringMainFrameNavigation";
    PrerenderFinalStatus2["PreloadingUnsupportedByWebContents"] = "PreloadingUnsupportedByWebContents";
    PrerenderFinalStatus2["CrossSiteRedirectInMainFrameNavigation"] = "CrossSiteRedirectInMainFrameNavigation";
    PrerenderFinalStatus2["CrossSiteNavigationInMainFrameNavigation"] = "CrossSiteNavigationInMainFrameNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginRedirectNotOptInInMainFrameNavigation"] = "SameSiteCrossOriginRedirectNotOptInInMainFrameNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginNavigationNotOptInInMainFrameNavigation"] = "SameSiteCrossOriginNavigationNotOptInInMainFrameNavigation";
    PrerenderFinalStatus2["MemoryPressureOnTrigger"] = "MemoryPressureOnTrigger";
    PrerenderFinalStatus2["MemoryPressureAfterTriggered"] = "MemoryPressureAfterTriggered";
    PrerenderFinalStatus2["PrerenderingDisabledByDevTools"] = "PrerenderingDisabledByDevTools";
    PrerenderFinalStatus2["SpeculationRuleRemoved"] = "SpeculationRuleRemoved";
    PrerenderFinalStatus2["ActivatedWithAuxiliaryBrowsingContexts"] = "ActivatedWithAuxiliaryBrowsingContexts";
    PrerenderFinalStatus2["MaxNumOfRunningEagerPrerendersExceeded"] = "MaxNumOfRunningEagerPrerendersExceeded";
    PrerenderFinalStatus2["MaxNumOfRunningNonEagerPrerendersExceeded"] = "MaxNumOfRunningNonEagerPrerendersExceeded";
    PrerenderFinalStatus2["MaxNumOfRunningEmbedderPrerendersExceeded"] = "MaxNumOfRunningEmbedderPrerendersExceeded";
    PrerenderFinalStatus2["PrerenderingUrlHasEffectiveUrl"] = "PrerenderingUrlHasEffectiveUrl";
    PrerenderFinalStatus2["RedirectedPrerenderingUrlHasEffectiveUrl"] = "RedirectedPrerenderingUrlHasEffectiveUrl";
    PrerenderFinalStatus2["ActivationUrlHasEffectiveUrl"] = "ActivationUrlHasEffectiveUrl";
    PrerenderFinalStatus2["JavaScriptInterfaceAdded"] = "JavaScriptInterfaceAdded";
    PrerenderFinalStatus2["JavaScriptInterfaceRemoved"] = "JavaScriptInterfaceRemoved";
    PrerenderFinalStatus2["AllPrerenderingCanceled"] = "AllPrerenderingCanceled";
    PrerenderFinalStatus2["WindowClosed"] = "WindowClosed";
    PrerenderFinalStatus2["SlowNetwork"] = "SlowNetwork";
    PrerenderFinalStatus2["OtherPrerenderedPageActivated"] = "OtherPrerenderedPageActivated";
    PrerenderFinalStatus2["V8OptimizerDisabled"] = "V8OptimizerDisabled";
    PrerenderFinalStatus2["PrerenderFailedDuringPrefetch"] = "PrerenderFailedDuringPrefetch";
    PrerenderFinalStatus2["BrowsingDataRemoved"] = "BrowsingDataRemoved";
    PrerenderFinalStatus2["PrerenderHostReused"] = "PrerenderHostReused";
    PrerenderFinalStatus2["FormSubmitWhenPrerendering"] = "FormSubmitWhenPrerendering";
    PrerenderFinalStatus2["CrossDocumentRestart"] = "CrossDocumentRestart";
    PrerenderFinalStatus2["PrefetchFailedCrossOriginSubframe"] = "PrefetchFailedCrossOriginSubframe";
    PrerenderFinalStatus2["UnexpectedMainFrameNavigation"] = "UnexpectedMainFrameNavigation";
    PrerenderFinalStatus2["AudioOutput"] = "AudioOutput";
  })(PrerenderFinalStatus = Preload2.PrerenderFinalStatus || (Preload2.PrerenderFinalStatus = {}));
  let PreloadingStatus;
  ((PreloadingStatus2) => {
    PreloadingStatus2["Pending"] = "Pending";
    PreloadingStatus2["Running"] = "Running";
    PreloadingStatus2["Ready"] = "Ready";
    PreloadingStatus2["Success"] = "Success";
    PreloadingStatus2["Failure"] = "Failure";
    PreloadingStatus2["NotSupported"] = "NotSupported";
  })(PreloadingStatus = Preload2.PreloadingStatus || (Preload2.PreloadingStatus = {}));
  let PrefetchStatus;
  ((PrefetchStatus2) => {
    PrefetchStatus2["PrefetchAllowed"] = "PrefetchAllowed";
    PrefetchStatus2["PrefetchFailedIneligibleRedirect"] = "PrefetchFailedIneligibleRedirect";
    PrefetchStatus2["PrefetchFailedInvalidRedirect"] = "PrefetchFailedInvalidRedirect";
    PrefetchStatus2["PrefetchFailedMIMENotSupported"] = "PrefetchFailedMIMENotSupported";
    PrefetchStatus2["PrefetchFailedNetError"] = "PrefetchFailedNetError";
    PrefetchStatus2["PrefetchFailedNon2XX"] = "PrefetchFailedNon2XX";
    PrefetchStatus2["PrefetchEvictedAfterBrowsingDataRemoved"] = "PrefetchEvictedAfterBrowsingDataRemoved";
    PrefetchStatus2["PrefetchEvictedAfterCandidateRemoved"] = "PrefetchEvictedAfterCandidateRemoved";
    PrefetchStatus2["PrefetchEvictedForNewerPrefetch"] = "PrefetchEvictedForNewerPrefetch";
    PrefetchStatus2["PrefetchHeldback"] = "PrefetchHeldback";
    PrefetchStatus2["PrefetchIneligibleRetryAfter"] = "PrefetchIneligibleRetryAfter";
    PrefetchStatus2["PrefetchIsPrivacyDecoy"] = "PrefetchIsPrivacyDecoy";
    PrefetchStatus2["PrefetchIsStale"] = "PrefetchIsStale";
    PrefetchStatus2["PrefetchNotEligibleBlockedByConnectionAllowlist"] = "PrefetchNotEligibleBlockedByConnectionAllowlist";
    PrefetchStatus2["PrefetchNotEligibleBrowserContextOffTheRecord"] = "PrefetchNotEligibleBrowserContextOffTheRecord";
    PrefetchStatus2["PrefetchNotEligibleCrossOrigin"] = "PrefetchNotEligibleCrossOrigin";
    PrefetchStatus2["PrefetchNotEligibleDataSaverEnabled"] = "PrefetchNotEligibleDataSaverEnabled";
    PrefetchStatus2["PrefetchNotEligibleExistingProxy"] = "PrefetchNotEligibleExistingProxy";
    PrefetchStatus2["PrefetchNotEligibleHostIsNonUnique"] = "PrefetchNotEligibleHostIsNonUnique";
    PrefetchStatus2["PrefetchNotEligibleNonDefaultStoragePartition"] = "PrefetchNotEligibleNonDefaultStoragePartition";
    PrefetchStatus2["PrefetchNotEligibleSameSiteCrossOriginPrefetchRequiredProxy"] = "PrefetchNotEligibleSameSiteCrossOriginPrefetchRequiredProxy";
    PrefetchStatus2["PrefetchNotEligibleSchemeIsNotHttps"] = "PrefetchNotEligibleSchemeIsNotHttps";
    PrefetchStatus2["PrefetchNotEligibleUserHasCookies"] = "PrefetchNotEligibleUserHasCookies";
    PrefetchStatus2["PrefetchNotEligibleUserHasServiceWorker"] = "PrefetchNotEligibleUserHasServiceWorker";
    PrefetchStatus2["PrefetchNotEligibleUserHasServiceWorkerNoFetchHandler"] = "PrefetchNotEligibleUserHasServiceWorkerNoFetchHandler";
    PrefetchStatus2["PrefetchNotEligibleRedirectFromServiceWorker"] = "PrefetchNotEligibleRedirectFromServiceWorker";
    PrefetchStatus2["PrefetchNotEligibleRedirectToServiceWorker"] = "PrefetchNotEligibleRedirectToServiceWorker";
    PrefetchStatus2["PrefetchNotEligibleBatterySaverEnabled"] = "PrefetchNotEligibleBatterySaverEnabled";
    PrefetchStatus2["PrefetchNotEligiblePreloadingDisabled"] = "PrefetchNotEligiblePreloadingDisabled";
    PrefetchStatus2["PrefetchNotFinishedInTime"] = "PrefetchNotFinishedInTime";
    PrefetchStatus2["PrefetchNotStarted"] = "PrefetchNotStarted";
    PrefetchStatus2["PrefetchNotUsedCookiesChanged"] = "PrefetchNotUsedCookiesChanged";
    PrefetchStatus2["PrefetchProxyNotAvailable"] = "PrefetchProxyNotAvailable";
    PrefetchStatus2["PrefetchResponseUsed"] = "PrefetchResponseUsed";
    PrefetchStatus2["PrefetchSuccessfulButNotUsed"] = "PrefetchSuccessfulButNotUsed";
    PrefetchStatus2["PrefetchNotUsedProbeFailed"] = "PrefetchNotUsedProbeFailed";
    PrefetchStatus2["PrefetchCancelledOnUserNavigation"] = "PrefetchCancelledOnUserNavigation";
  })(PrefetchStatus = Preload2.PrefetchStatus || (Preload2.PrefetchStatus = {}));
})(Preload || (Preload = {}));
var Security;
((Security2) => {
  let MixedContentType;
  ((MixedContentType2) => {
    MixedContentType2["Blockable"] = "blockable";
    MixedContentType2["OptionallyBlockable"] = "optionally-blockable";
    MixedContentType2["None"] = "none";
  })(MixedContentType = Security2.MixedContentType || (Security2.MixedContentType = {}));
  let SecurityState;
  ((SecurityState2) => {
    SecurityState2["Unknown"] = "unknown";
    SecurityState2["Neutral"] = "neutral";
    SecurityState2["Insecure"] = "insecure";
    SecurityState2["Secure"] = "secure";
    SecurityState2["Info"] = "info";
    SecurityState2["InsecureBroken"] = "insecure-broken";
  })(SecurityState = Security2.SecurityState || (Security2.SecurityState = {}));
  let SafetyTipStatus;
  ((SafetyTipStatus2) => {
    SafetyTipStatus2["BadReputation"] = "badReputation";
    SafetyTipStatus2["Lookalike"] = "lookalike";
  })(SafetyTipStatus = Security2.SafetyTipStatus || (Security2.SafetyTipStatus = {}));
  let CertificateErrorAction;
  ((CertificateErrorAction2) => {
    CertificateErrorAction2["Continue"] = "continue";
    CertificateErrorAction2["Cancel"] = "cancel";
  })(CertificateErrorAction = Security2.CertificateErrorAction || (Security2.CertificateErrorAction = {}));
})(Security || (Security = {}));
var ServiceWorker;
((ServiceWorker2) => {
  let ServiceWorkerVersionRunningStatus;
  ((ServiceWorkerVersionRunningStatus2) => {
    ServiceWorkerVersionRunningStatus2["Stopped"] = "stopped";
    ServiceWorkerVersionRunningStatus2["Starting"] = "starting";
    ServiceWorkerVersionRunningStatus2["Running"] = "running";
    ServiceWorkerVersionRunningStatus2["Stopping"] = "stopping";
  })(ServiceWorkerVersionRunningStatus = ServiceWorker2.ServiceWorkerVersionRunningStatus || (ServiceWorker2.ServiceWorkerVersionRunningStatus = {}));
  let ServiceWorkerVersionStatus;
  ((ServiceWorkerVersionStatus2) => {
    ServiceWorkerVersionStatus2["New"] = "new";
    ServiceWorkerVersionStatus2["Installing"] = "installing";
    ServiceWorkerVersionStatus2["Installed"] = "installed";
    ServiceWorkerVersionStatus2["Activating"] = "activating";
    ServiceWorkerVersionStatus2["Activated"] = "activated";
    ServiceWorkerVersionStatus2["Redundant"] = "redundant";
  })(ServiceWorkerVersionStatus = ServiceWorker2.ServiceWorkerVersionStatus || (ServiceWorker2.ServiceWorkerVersionStatus = {}));
  let ServiceWorkerRouterSourceType;
  ((ServiceWorkerRouterSourceType2) => {
    ServiceWorkerRouterSourceType2["Cache"] = "cache";
    ServiceWorkerRouterSourceType2["FetchEvent"] = "fetchEvent";
    ServiceWorkerRouterSourceType2["Network"] = "network";
    ServiceWorkerRouterSourceType2["RaceNetworkAndFetchHandler"] = "raceNetworkAndFetchHandler";
    ServiceWorkerRouterSourceType2["RaceNetworkAndCache"] = "raceNetworkAndCache";
    ServiceWorkerRouterSourceType2["SourceDict"] = "sourceDict";
  })(ServiceWorkerRouterSourceType = ServiceWorker2.ServiceWorkerRouterSourceType || (ServiceWorker2.ServiceWorkerRouterSourceType = {}));
})(ServiceWorker || (ServiceWorker = {}));
var Storage;
((Storage2) => {
  let StorageType;
  ((StorageType2) => {
    StorageType2["Cookies"] = "cookies";
    StorageType2["File_systems"] = "file_systems";
    StorageType2["Indexeddb"] = "indexeddb";
    StorageType2["Local_storage"] = "local_storage";
    StorageType2["Shader_cache"] = "shader_cache";
    StorageType2["Websql"] = "websql";
    StorageType2["Service_workers"] = "service_workers";
    StorageType2["Cache_storage"] = "cache_storage";
    StorageType2["Storage_buckets"] = "storage_buckets";
    StorageType2["All"] = "all";
    StorageType2["Other"] = "other";
  })(StorageType = Storage2.StorageType || (Storage2.StorageType = {}));
  let StorageBucketsDurability;
  ((StorageBucketsDurability2) => {
    StorageBucketsDurability2["Relaxed"] = "relaxed";
    StorageBucketsDurability2["Strict"] = "strict";
  })(StorageBucketsDurability = Storage2.StorageBucketsDurability || (Storage2.StorageBucketsDurability = {}));
})(Storage || (Storage = {}));
var SystemInfo;
((SystemInfo2) => {
  let SubsamplingFormat;
  ((SubsamplingFormat2) => {
    SubsamplingFormat2["Yuv420"] = "yuv420";
    SubsamplingFormat2["Yuv422"] = "yuv422";
    SubsamplingFormat2["Yuv444"] = "yuv444";
  })(SubsamplingFormat = SystemInfo2.SubsamplingFormat || (SystemInfo2.SubsamplingFormat = {}));
  let ImageType;
  ((ImageType2) => {
    ImageType2["Jpeg"] = "jpeg";
    ImageType2["Webp"] = "webp";
    ImageType2["Unknown"] = "unknown";
  })(ImageType = SystemInfo2.ImageType || (SystemInfo2.ImageType = {}));
  let ScrollbarType;
  ((ScrollbarType2) => {
    ScrollbarType2["Overlay"] = "overlay";
    ScrollbarType2["Classic"] = "classic";
    ScrollbarType2["Default"] = "default";
  })(ScrollbarType = SystemInfo2.ScrollbarType || (SystemInfo2.ScrollbarType = {}));
})(SystemInfo || (SystemInfo = {}));
var Target;
((Target4) => {
  let WindowState;
  ((WindowState2) => {
    WindowState2["Normal"] = "normal";
    WindowState2["Minimized"] = "minimized";
    WindowState2["Maximized"] = "maximized";
    WindowState2["Fullscreen"] = "fullscreen";
  })(WindowState = Target4.WindowState || (Target4.WindowState = {}));
})(Target || (Target = {}));
var Tracing;
((Tracing3) => {
  let TraceConfigRecordMode;
  ((TraceConfigRecordMode2) => {
    TraceConfigRecordMode2["RecordUntilFull"] = "recordUntilFull";
    TraceConfigRecordMode2["RecordContinuously"] = "recordContinuously";
    TraceConfigRecordMode2["RecordAsMuchAsPossible"] = "recordAsMuchAsPossible";
    TraceConfigRecordMode2["EchoToConsole"] = "echoToConsole";
  })(TraceConfigRecordMode = Tracing3.TraceConfigRecordMode || (Tracing3.TraceConfigRecordMode = {}));
  let StreamFormat;
  ((StreamFormat2) => {
    StreamFormat2["Json"] = "json";
    StreamFormat2["Proto"] = "proto";
  })(StreamFormat = Tracing3.StreamFormat || (Tracing3.StreamFormat = {}));
  let StreamCompression;
  ((StreamCompression2) => {
    StreamCompression2["None"] = "none";
    StreamCompression2["Gzip"] = "gzip";
  })(StreamCompression = Tracing3.StreamCompression || (Tracing3.StreamCompression = {}));
  let MemoryDumpLevelOfDetail;
  ((MemoryDumpLevelOfDetail2) => {
    MemoryDumpLevelOfDetail2["Background"] = "background";
    MemoryDumpLevelOfDetail2["Light"] = "light";
    MemoryDumpLevelOfDetail2["Detailed"] = "detailed";
  })(MemoryDumpLevelOfDetail = Tracing3.MemoryDumpLevelOfDetail || (Tracing3.MemoryDumpLevelOfDetail = {}));
  let TracingBackend;
  ((TracingBackend2) => {
    TracingBackend2["Auto"] = "auto";
    TracingBackend2["Chrome"] = "chrome";
    TracingBackend2["System"] = "system";
  })(TracingBackend = Tracing3.TracingBackend || (Tracing3.TracingBackend = {}));
  let StartRequestTransferMode;
  ((StartRequestTransferMode2) => {
    StartRequestTransferMode2["ReportEvents"] = "ReportEvents";
    StartRequestTransferMode2["ReturnAsStream"] = "ReturnAsStream";
  })(StartRequestTransferMode = Tracing3.StartRequestTransferMode || (Tracing3.StartRequestTransferMode = {}));
})(Tracing || (Tracing = {}));
var WebAudio;
((WebAudio2) => {
  let ContextType;
  ((ContextType2) => {
    ContextType2["Realtime"] = "realtime";
    ContextType2["Offline"] = "offline";
  })(ContextType = WebAudio2.ContextType || (WebAudio2.ContextType = {}));
  let ContextState;
  ((ContextState2) => {
    ContextState2["Suspended"] = "suspended";
    ContextState2["Running"] = "running";
    ContextState2["Closed"] = "closed";
    ContextState2["Interrupted"] = "interrupted";
  })(ContextState = WebAudio2.ContextState || (WebAudio2.ContextState = {}));
  let ChannelCountMode;
  ((ChannelCountMode2) => {
    ChannelCountMode2["ClampedMax"] = "clamped-max";
    ChannelCountMode2["Explicit"] = "explicit";
    ChannelCountMode2["Max"] = "max";
  })(ChannelCountMode = WebAudio2.ChannelCountMode || (WebAudio2.ChannelCountMode = {}));
  let ChannelInterpretation;
  ((ChannelInterpretation2) => {
    ChannelInterpretation2["Discrete"] = "discrete";
    ChannelInterpretation2["Speakers"] = "speakers";
  })(ChannelInterpretation = WebAudio2.ChannelInterpretation || (WebAudio2.ChannelInterpretation = {}));
  let AutomationRate;
  ((AutomationRate2) => {
    AutomationRate2["ARate"] = "a-rate";
    AutomationRate2["KRate"] = "k-rate";
  })(AutomationRate = WebAudio2.AutomationRate || (WebAudio2.AutomationRate = {}));
})(WebAudio || (WebAudio = {}));
var WebAuthn;
((WebAuthn2) => {
  let AuthenticatorProtocol;
  ((AuthenticatorProtocol2) => {
    AuthenticatorProtocol2["U2f"] = "u2f";
    AuthenticatorProtocol2["Ctap2"] = "ctap2";
  })(AuthenticatorProtocol = WebAuthn2.AuthenticatorProtocol || (WebAuthn2.AuthenticatorProtocol = {}));
  let Ctap2Version;
  ((Ctap2Version2) => {
    Ctap2Version2["Ctap2_0"] = "ctap2_0";
    Ctap2Version2["Ctap2_1"] = "ctap2_1";
    Ctap2Version2["Ctap2_2"] = "ctap2_2";
  })(Ctap2Version = WebAuthn2.Ctap2Version || (WebAuthn2.Ctap2Version = {}));
  let AuthenticatorTransport;
  ((AuthenticatorTransport2) => {
    AuthenticatorTransport2["Usb"] = "usb";
    AuthenticatorTransport2["Nfc"] = "nfc";
    AuthenticatorTransport2["Ble"] = "ble";
    AuthenticatorTransport2["Cable"] = "cable";
    AuthenticatorTransport2["Hybrid"] = "hybrid";
    AuthenticatorTransport2["SmartCard"] = "smart-card";
    AuthenticatorTransport2["Internal"] = "internal";
  })(AuthenticatorTransport = WebAuthn2.AuthenticatorTransport || (WebAuthn2.AuthenticatorTransport = {}));
})(WebAuthn || (WebAuthn = {}));
var WebMCP;
((WebMCP2) => {
  let InvocationStatus;
  ((InvocationStatus2) => {
    InvocationStatus2["Completed"] = "Completed";
    InvocationStatus2["Canceled"] = "Canceled";
    InvocationStatus2["Error"] = "Error";
  })(InvocationStatus = WebMCP2.InvocationStatus || (WebMCP2.InvocationStatus = {}));
})(WebMCP || (WebMCP = {}));
var Debugger;
((Debugger2) => {
  let ScopeType;
  ((ScopeType2) => {
    ScopeType2["Global"] = "global";
    ScopeType2["Local"] = "local";
    ScopeType2["With"] = "with";
    ScopeType2["Closure"] = "closure";
    ScopeType2["Catch"] = "catch";
    ScopeType2["Block"] = "block";
    ScopeType2["Script"] = "script";
    ScopeType2["Eval"] = "eval";
    ScopeType2["Module"] = "module";
    ScopeType2["WasmExpressionStack"] = "wasm-expression-stack";
  })(ScopeType = Debugger2.ScopeType || (Debugger2.ScopeType = {}));
  let ScopeEmptyReason;
  ((ScopeEmptyReason2) => {
    ScopeEmptyReason2["NoVariables"] = "no-variables";
    ScopeEmptyReason2["AllUnavailable"] = "all-unavailable";
  })(ScopeEmptyReason = Debugger2.ScopeEmptyReason || (Debugger2.ScopeEmptyReason = {}));
  let BreakLocationType;
  ((BreakLocationType2) => {
    BreakLocationType2["DebuggerStatement"] = "debuggerStatement";
    BreakLocationType2["Call"] = "call";
    BreakLocationType2["Return"] = "return";
  })(BreakLocationType = Debugger2.BreakLocationType || (Debugger2.BreakLocationType = {}));
  let ScriptLanguage;
  ((ScriptLanguage2) => {
    ScriptLanguage2["JavaScript"] = "JavaScript";
    ScriptLanguage2["WebAssembly"] = "WebAssembly";
  })(ScriptLanguage = Debugger2.ScriptLanguage || (Debugger2.ScriptLanguage = {}));
  let DebugSymbolsType;
  ((DebugSymbolsType2) => {
    DebugSymbolsType2["SourceMap"] = "SourceMap";
    DebugSymbolsType2["EmbeddedDWARF"] = "EmbeddedDWARF";
    DebugSymbolsType2["ExternalDWARF"] = "ExternalDWARF";
  })(DebugSymbolsType = Debugger2.DebugSymbolsType || (Debugger2.DebugSymbolsType = {}));
  let ContinueToLocationRequestTargetCallFrames;
  ((ContinueToLocationRequestTargetCallFrames2) => {
    ContinueToLocationRequestTargetCallFrames2["Any"] = "any";
    ContinueToLocationRequestTargetCallFrames2["Current"] = "current";
  })(ContinueToLocationRequestTargetCallFrames = Debugger2.ContinueToLocationRequestTargetCallFrames || (Debugger2.ContinueToLocationRequestTargetCallFrames = {}));
  let RestartFrameRequestMode;
  ((RestartFrameRequestMode2) => {
    RestartFrameRequestMode2["StepInto"] = "StepInto";
  })(RestartFrameRequestMode = Debugger2.RestartFrameRequestMode || (Debugger2.RestartFrameRequestMode = {}));
  let SetInstrumentationBreakpointRequestInstrumentation;
  ((SetInstrumentationBreakpointRequestInstrumentation2) => {
    SetInstrumentationBreakpointRequestInstrumentation2["BeforeScriptExecution"] = "beforeScriptExecution";
    SetInstrumentationBreakpointRequestInstrumentation2["BeforeScriptWithSourceMapExecution"] = "beforeScriptWithSourceMapExecution";
  })(SetInstrumentationBreakpointRequestInstrumentation = Debugger2.SetInstrumentationBreakpointRequestInstrumentation || (Debugger2.SetInstrumentationBreakpointRequestInstrumentation = {}));
  let SetPauseOnExceptionsRequestState;
  ((SetPauseOnExceptionsRequestState2) => {
    SetPauseOnExceptionsRequestState2["None"] = "none";
    SetPauseOnExceptionsRequestState2["Caught"] = "caught";
    SetPauseOnExceptionsRequestState2["Uncaught"] = "uncaught";
    SetPauseOnExceptionsRequestState2["All"] = "all";
  })(SetPauseOnExceptionsRequestState = Debugger2.SetPauseOnExceptionsRequestState || (Debugger2.SetPauseOnExceptionsRequestState = {}));
  let SetScriptSourceResponseStatus;
  ((SetScriptSourceResponseStatus2) => {
    SetScriptSourceResponseStatus2["Ok"] = "Ok";
    SetScriptSourceResponseStatus2["CompileError"] = "CompileError";
    SetScriptSourceResponseStatus2["BlockedByActiveGenerator"] = "BlockedByActiveGenerator";
    SetScriptSourceResponseStatus2["BlockedByActiveFunction"] = "BlockedByActiveFunction";
    SetScriptSourceResponseStatus2["BlockedByTopLevelEsModuleChange"] = "BlockedByTopLevelEsModuleChange";
  })(SetScriptSourceResponseStatus = Debugger2.SetScriptSourceResponseStatus || (Debugger2.SetScriptSourceResponseStatus = {}));
  let PausedEventReason;
  ((PausedEventReason2) => {
    PausedEventReason2["Ambiguous"] = "ambiguous";
    PausedEventReason2["Assert"] = "assert";
    PausedEventReason2["CSPViolation"] = "CSPViolation";
    PausedEventReason2["DebugCommand"] = "debugCommand";
    PausedEventReason2["DOM"] = "DOM";
    PausedEventReason2["EventListener"] = "EventListener";
    PausedEventReason2["Exception"] = "exception";
    PausedEventReason2["Instrumentation"] = "instrumentation";
    PausedEventReason2["OOM"] = "OOM";
    PausedEventReason2["Other"] = "other";
    PausedEventReason2["PromiseRejection"] = "promiseRejection";
    PausedEventReason2["XHR"] = "XHR";
    PausedEventReason2["Step"] = "step";
  })(PausedEventReason = Debugger2.PausedEventReason || (Debugger2.PausedEventReason = {}));
})(Debugger || (Debugger = {}));
var Runtime;
((Runtime4) => {
  let SerializationOptionsSerialization;
  ((SerializationOptionsSerialization2) => {
    SerializationOptionsSerialization2["Deep"] = "deep";
    SerializationOptionsSerialization2["Json"] = "json";
    SerializationOptionsSerialization2["IdOnly"] = "idOnly";
  })(SerializationOptionsSerialization = Runtime4.SerializationOptionsSerialization || (Runtime4.SerializationOptionsSerialization = {}));
  let DeepSerializedValueType;
  ((DeepSerializedValueType2) => {
    DeepSerializedValueType2["Undefined"] = "undefined";
    DeepSerializedValueType2["Null"] = "null";
    DeepSerializedValueType2["String"] = "string";
    DeepSerializedValueType2["Number"] = "number";
    DeepSerializedValueType2["Boolean"] = "boolean";
    DeepSerializedValueType2["Bigint"] = "bigint";
    DeepSerializedValueType2["Regexp"] = "regexp";
    DeepSerializedValueType2["Date"] = "date";
    DeepSerializedValueType2["Symbol"] = "symbol";
    DeepSerializedValueType2["Array"] = "array";
    DeepSerializedValueType2["Object"] = "object";
    DeepSerializedValueType2["Function"] = "function";
    DeepSerializedValueType2["Map"] = "map";
    DeepSerializedValueType2["Set"] = "set";
    DeepSerializedValueType2["Weakmap"] = "weakmap";
    DeepSerializedValueType2["Weakset"] = "weakset";
    DeepSerializedValueType2["Error"] = "error";
    DeepSerializedValueType2["Proxy"] = "proxy";
    DeepSerializedValueType2["Promise"] = "promise";
    DeepSerializedValueType2["Typedarray"] = "typedarray";
    DeepSerializedValueType2["Arraybuffer"] = "arraybuffer";
    DeepSerializedValueType2["Node"] = "node";
    DeepSerializedValueType2["Window"] = "window";
    DeepSerializedValueType2["Generator"] = "generator";
  })(DeepSerializedValueType = Runtime4.DeepSerializedValueType || (Runtime4.DeepSerializedValueType = {}));
  let RemoteObjectType;
  ((RemoteObjectType2) => {
    RemoteObjectType2["Object"] = "object";
    RemoteObjectType2["Function"] = "function";
    RemoteObjectType2["Undefined"] = "undefined";
    RemoteObjectType2["String"] = "string";
    RemoteObjectType2["Number"] = "number";
    RemoteObjectType2["Boolean"] = "boolean";
    RemoteObjectType2["Symbol"] = "symbol";
    RemoteObjectType2["Bigint"] = "bigint";
  })(RemoteObjectType = Runtime4.RemoteObjectType || (Runtime4.RemoteObjectType = {}));
  let RemoteObjectSubtype;
  ((RemoteObjectSubtype2) => {
    RemoteObjectSubtype2["Array"] = "array";
    RemoteObjectSubtype2["Null"] = "null";
    RemoteObjectSubtype2["Node"] = "node";
    RemoteObjectSubtype2["Regexp"] = "regexp";
    RemoteObjectSubtype2["Date"] = "date";
    RemoteObjectSubtype2["Map"] = "map";
    RemoteObjectSubtype2["Set"] = "set";
    RemoteObjectSubtype2["Weakmap"] = "weakmap";
    RemoteObjectSubtype2["Weakset"] = "weakset";
    RemoteObjectSubtype2["Iterator"] = "iterator";
    RemoteObjectSubtype2["Generator"] = "generator";
    RemoteObjectSubtype2["Error"] = "error";
    RemoteObjectSubtype2["Proxy"] = "proxy";
    RemoteObjectSubtype2["Promise"] = "promise";
    RemoteObjectSubtype2["Typedarray"] = "typedarray";
    RemoteObjectSubtype2["Arraybuffer"] = "arraybuffer";
    RemoteObjectSubtype2["Dataview"] = "dataview";
    RemoteObjectSubtype2["Webassemblymemory"] = "webassemblymemory";
    RemoteObjectSubtype2["Wasmvalue"] = "wasmvalue";
    RemoteObjectSubtype2["Deferredmodule"] = "deferredmodule";
    RemoteObjectSubtype2["Trustedtype"] = "trustedtype";
  })(RemoteObjectSubtype = Runtime4.RemoteObjectSubtype || (Runtime4.RemoteObjectSubtype = {}));
  let ObjectPreviewType;
  ((ObjectPreviewType2) => {
    ObjectPreviewType2["Object"] = "object";
    ObjectPreviewType2["Function"] = "function";
    ObjectPreviewType2["Undefined"] = "undefined";
    ObjectPreviewType2["String"] = "string";
    ObjectPreviewType2["Number"] = "number";
    ObjectPreviewType2["Boolean"] = "boolean";
    ObjectPreviewType2["Symbol"] = "symbol";
    ObjectPreviewType2["Bigint"] = "bigint";
  })(ObjectPreviewType = Runtime4.ObjectPreviewType || (Runtime4.ObjectPreviewType = {}));
  let ObjectPreviewSubtype;
  ((ObjectPreviewSubtype2) => {
    ObjectPreviewSubtype2["Array"] = "array";
    ObjectPreviewSubtype2["Null"] = "null";
    ObjectPreviewSubtype2["Node"] = "node";
    ObjectPreviewSubtype2["Regexp"] = "regexp";
    ObjectPreviewSubtype2["Date"] = "date";
    ObjectPreviewSubtype2["Map"] = "map";
    ObjectPreviewSubtype2["Set"] = "set";
    ObjectPreviewSubtype2["Weakmap"] = "weakmap";
    ObjectPreviewSubtype2["Weakset"] = "weakset";
    ObjectPreviewSubtype2["Iterator"] = "iterator";
    ObjectPreviewSubtype2["Generator"] = "generator";
    ObjectPreviewSubtype2["Error"] = "error";
    ObjectPreviewSubtype2["Proxy"] = "proxy";
    ObjectPreviewSubtype2["Promise"] = "promise";
    ObjectPreviewSubtype2["Typedarray"] = "typedarray";
    ObjectPreviewSubtype2["Arraybuffer"] = "arraybuffer";
    ObjectPreviewSubtype2["Dataview"] = "dataview";
    ObjectPreviewSubtype2["Webassemblymemory"] = "webassemblymemory";
    ObjectPreviewSubtype2["Wasmvalue"] = "wasmvalue";
    ObjectPreviewSubtype2["Deferredmodule"] = "deferredmodule";
    ObjectPreviewSubtype2["Trustedtype"] = "trustedtype";
  })(ObjectPreviewSubtype = Runtime4.ObjectPreviewSubtype || (Runtime4.ObjectPreviewSubtype = {}));
  let PropertyPreviewType;
  ((PropertyPreviewType2) => {
    PropertyPreviewType2["Object"] = "object";
    PropertyPreviewType2["Function"] = "function";
    PropertyPreviewType2["Undefined"] = "undefined";
    PropertyPreviewType2["String"] = "string";
    PropertyPreviewType2["Number"] = "number";
    PropertyPreviewType2["Boolean"] = "boolean";
    PropertyPreviewType2["Symbol"] = "symbol";
    PropertyPreviewType2["Accessor"] = "accessor";
    PropertyPreviewType2["Bigint"] = "bigint";
  })(PropertyPreviewType = Runtime4.PropertyPreviewType || (Runtime4.PropertyPreviewType = {}));
  let PropertyPreviewSubtype;
  ((PropertyPreviewSubtype2) => {
    PropertyPreviewSubtype2["Array"] = "array";
    PropertyPreviewSubtype2["Null"] = "null";
    PropertyPreviewSubtype2["Node"] = "node";
    PropertyPreviewSubtype2["Regexp"] = "regexp";
    PropertyPreviewSubtype2["Date"] = "date";
    PropertyPreviewSubtype2["Map"] = "map";
    PropertyPreviewSubtype2["Set"] = "set";
    PropertyPreviewSubtype2["Weakmap"] = "weakmap";
    PropertyPreviewSubtype2["Weakset"] = "weakset";
    PropertyPreviewSubtype2["Iterator"] = "iterator";
    PropertyPreviewSubtype2["Generator"] = "generator";
    PropertyPreviewSubtype2["Error"] = "error";
    PropertyPreviewSubtype2["Proxy"] = "proxy";
    PropertyPreviewSubtype2["Promise"] = "promise";
    PropertyPreviewSubtype2["Typedarray"] = "typedarray";
    PropertyPreviewSubtype2["Arraybuffer"] = "arraybuffer";
    PropertyPreviewSubtype2["Dataview"] = "dataview";
    PropertyPreviewSubtype2["Webassemblymemory"] = "webassemblymemory";
    PropertyPreviewSubtype2["Wasmvalue"] = "wasmvalue";
    PropertyPreviewSubtype2["Deferredmodule"] = "deferredmodule";
    PropertyPreviewSubtype2["Trustedtype"] = "trustedtype";
  })(PropertyPreviewSubtype = Runtime4.PropertyPreviewSubtype || (Runtime4.PropertyPreviewSubtype = {}));
  let ConsoleAPICalledEventType;
  ((ConsoleAPICalledEventType2) => {
    ConsoleAPICalledEventType2["Log"] = "log";
    ConsoleAPICalledEventType2["Debug"] = "debug";
    ConsoleAPICalledEventType2["Info"] = "info";
    ConsoleAPICalledEventType2["Error"] = "error";
    ConsoleAPICalledEventType2["Warning"] = "warning";
    ConsoleAPICalledEventType2["Dir"] = "dir";
    ConsoleAPICalledEventType2["DirXML"] = "dirxml";
    ConsoleAPICalledEventType2["Table"] = "table";
    ConsoleAPICalledEventType2["Trace"] = "trace";
    ConsoleAPICalledEventType2["Clear"] = "clear";
    ConsoleAPICalledEventType2["StartGroup"] = "startGroup";
    ConsoleAPICalledEventType2["StartGroupCollapsed"] = "startGroupCollapsed";
    ConsoleAPICalledEventType2["EndGroup"] = "endGroup";
    ConsoleAPICalledEventType2["Assert"] = "assert";
    ConsoleAPICalledEventType2["Profile"] = "profile";
    ConsoleAPICalledEventType2["ProfileEnd"] = "profileEnd";
    ConsoleAPICalledEventType2["Count"] = "count";
    ConsoleAPICalledEventType2["TimeEnd"] = "timeEnd";
  })(ConsoleAPICalledEventType = Runtime4.ConsoleAPICalledEventType || (Runtime4.ConsoleAPICalledEventType = {}));
})(Runtime || (Runtime = {}));

// ../../front_end/panels/network/RequestDeviceBoundSessionsView.ts
import * as UI3 from "../../ui/legacy/legacy.js";
import { html as html3, nothing as nothing3, render as render3 } from "../../ui/lit/lit.js";
import * as VisualLogging3 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/network/requestDeviceBoundSessionsView.css.js
var requestDeviceBoundSessionsView_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */
@scope to (devtools-widget > *) {
  .request-device-bound-sessions-view {
    margin: var(--sys-size-9);
    overflow-y: auto;
    scroll-behavior: smooth;
  }

  .device-bound-session-grid-wrapper devtools-data-grid {
    display: block;
  }
}

/*# sourceURL=${import.meta.resolve("./requestDeviceBoundSessionsView.css")} */`;

// ../../front_end/panels/network/RequestDeviceBoundSessionsView.ts
var UIStrings3 = {
  /**
   * @description Heading for the ID of a session.
   */
  sessionId: "Session ID",
  /**
   * @description Heading for the decision on whether an HTTP request was deferred. (i.e. paused and
   * later unpaused).
   */
  deferralDecision: "Deferral decision",
  /**
   * @description One of the HTTP request deferral decisions. This one notes that the
   * request was deferred (i.e. paused and later unpaused). The reasoning for the deferral
   * is that there was a refresh.
   */
  deferred: "Deferred (Refresh)",
  /**
   * @description One of the HTTP request deferral decisions. This one notes that the
   * request was not deferred (i.e. not paused and later unpaused). The reasoning for it
   * not being deferred is that there was a refresh attempted proactively.
   */
  proactiveRefreshAttempted: "Not deferred (Proactive refresh attempted)",
  /**
   * @description One of the HTTP request deferral decisions. This one notes that the
   * request was not deferred (i.e. not paused and later unpaused). The reasoning for it
   * not being deferred is that while the HTTP request is in scope of a session, it was
   * not possible to trigger a refresh proactively.
   */
  proactiveRefreshNotPossible: "Not deferred (Request is in scope of session but proactive refresh isn\u2019t possible)",
  /**
   * @description One of the HTTP request deferral decisions. This one notes that the
   * request was not deferred (i.e. not paused and later unpaused). The reasoning for it
   * not being deferred is that while the HTTP request is in scope of a session, the HTTP
   * request's initiator is not allowed to trigger a refresh.
   */
  inScopeRefreshNotAllowed: "Not deferred (Request is in scope of session but initiator isn\u2019t allowed to trigger refresh)",
  /**
   * @description One of the HTTP request deferral decisions. This one notes that the
   * request was not deferred (i.e. not paused and later unpaused). The reasoning for it
   * not being deferred is that while the HTTP request is in scope of a session, the
   * session's cookies are still present, so there is no need to trigger a refresh yet.
   */
  inScopeRefreshNotYetNeeded: "Not deferred (Request is in scope of session but cookies are still present)",
  /**
   * @description One of the HTTP request deferral decisions. This one notes that the
   * request was not deferred (i.e. not paused and later unpaused). The reasoning for it
   * not being deferred is that the HTTP request is not in scope of a session.
   */
  notInScope: "Not deferred (Request isn\u2019t in scope of session)"
};
var str_3 = i18n5.i18n.registerUIStrings("panels/network/RequestDeviceBoundSessionsView.ts", UIStrings3);
var i18nString3 = i18n5.i18n.getLocalizedString.bind(void 0, str_3);
var DEFAULT_VIEW3 = (input, _output, target) => {
  const { deviceBoundSessionUsages } = input;
  render3(
    html3`
      <style>${requestDeviceBoundSessionsView_css_default}</style>
      <div class="request-device-bound-sessions-view">
        ${deviceBoundSessionUsages.length > 0 ? html3`
            <div class="device-bound-session-grid-wrapper">
              <devtools-data-grid striped inline>
                <table>
                  <thead>
                    <tr>
                      <th id="session-id" sortable>${i18nString3(UIStrings3.sessionId)}</th>
                      <th id="deferral-decision" sortable>${i18nString3(UIStrings3.deferralDecision)}</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${deviceBoundSessionUsages.map((session) => html3`
                      <tr>
                        <td>${session.sessionKey.id}</td>
                        <td>${getDeferralDecision(session.usage)}</td>
                      </tr>
                    `)}
                  </tbody>
                </table>
              </devtools-data-grid>
            </div>
          ` : nothing3}
      </div>
    `,
    target,
    { container: { attributes: { jslog: `${VisualLogging3.pane("device-bound-sessions-request")}` } } }
  );
};
var RequestDeviceBoundSessionsView = class extends UI3.Widget.VBox {
  #request;
  #view;
  constructor(request, view = DEFAULT_VIEW3) {
    super(request instanceof HTMLElement ? request : void 0);
    if (request && !(request instanceof HTMLElement)) {
      this.#request = request;
    }
    this.#view = view;
  }
  get request() {
    return this.#request;
  }
  set request(request) {
    if (this.#request === request) {
      return;
    }
    if (this.isShowing()) {
      this.#request?.removeEventListener(SDK2.NetworkRequest.Events.RESPONSE_HEADERS_CHANGED, this.requestUpdate, this);
    }
    this.#request = request;
    if (this.isShowing()) {
      this.#request.addEventListener(SDK2.NetworkRequest.Events.RESPONSE_HEADERS_CHANGED, this.requestUpdate, this);
      this.requestUpdate();
    }
  }
  wasShown() {
    super.wasShown();
    this.#request?.addEventListener(SDK2.NetworkRequest.Events.RESPONSE_HEADERS_CHANGED, this.requestUpdate, this);
    this.requestUpdate();
  }
  willHide() {
    super.willHide();
    this.#request?.removeEventListener(SDK2.NetworkRequest.Events.RESPONSE_HEADERS_CHANGED, this.requestUpdate, this);
  }
  performUpdate() {
    if (this.isHidden() || !this.#request) {
      return;
    }
    this.#view({ deviceBoundSessionUsages: this.#request.getDeviceBoundSessionUsages() }, void 0, this.contentElement);
  }
};
function getDeferralDecision(usage) {
  switch (usage) {
    case Network.DeviceBoundSessionWithUsageUsage.NotInScope:
      return i18nString3(UIStrings3.notInScope);
    case Network.DeviceBoundSessionWithUsageUsage.InScopeRefreshNotYetNeeded:
      return i18nString3(UIStrings3.inScopeRefreshNotYetNeeded);
    case Network.DeviceBoundSessionWithUsageUsage.InScopeRefreshNotAllowed:
      return i18nString3(UIStrings3.inScopeRefreshNotAllowed);
    case Network.DeviceBoundSessionWithUsageUsage.ProactiveRefreshNotPossible:
      return i18nString3(UIStrings3.proactiveRefreshNotPossible);
    case Network.DeviceBoundSessionWithUsageUsage.ProactiveRefreshAttempted:
      return i18nString3(UIStrings3.proactiveRefreshAttempted);
    case Network.DeviceBoundSessionWithUsageUsage.Deferred:
      return i18nString3(UIStrings3.deferred);
    default:
      return usage;
  }
}

// ../../front_end/panels/network/EventSourceMessagesView.ts
var EventSourceMessagesView_exports = {};
__export(EventSourceMessagesView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW4,
  EventSourceMessagesView: () => EventSourceMessagesView
});
import "../../ui/legacy/components/data_grid/data_grid.js";
import * as Common3 from "../../core/common/common.js";
import * as Host2 from "../../core/host/host.js";
import * as i18n7 from "../../core/i18n/i18n.js";
import * as SDK3 from "../../core/sdk/sdk.js";
import * as Buttons3 from "../../ui/components/buttons/buttons.js";
import * as UI4 from "../../ui/legacy/legacy.js";
import { Directives as Directives3, html as html4, render as render4 } from "../../ui/lit/lit.js";
import * as VisualLogging4 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/network/eventSourceMessagesView.css.js
var eventSourceMessagesView_css_default = `/*
 * Copyright 2014 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .event-source-messages-view {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
  }

  .event-source-messages-view devtools-data-grid {
    flex: auto;
    border: none;
  }
}

/*# sourceURL=${import.meta.resolve("./eventSourceMessagesView.css")} */`;

// ../../front_end/panels/network/EventSourceMessagesView.ts
var { repeat } = Directives3;
var UIStrings4 = {
  /**
   * @description Column header for event ID in event source messages view of the Network panel.
   */
  id: "ID",
  /**
   * @description Column header for event type in event source messages view of the Network panel.
   */
  type: "Type",
  /**
   * @description Column header for event data in event source messages view of the Network panel.
   */
  data: "Data",
  /**
   * @description Column header for event time in event source messages view of the Network panel.
   */
  time: "Time",
  /**
   * @description Data grid name for event source data grids.
   */
  eventSource: "Event source",
  /**
   * @description Context menu item in event source messages view of the Network panel.
   */
  copyMessage: "Copy message",
  /**
   * @description Tooltip text for clear button in event source messages view of the Network panel.
   */
  clearAll: "Clear all",
  /**
   * @description Placeholder text for filter input in event source messages view of the Network panel.
   */
  filterByRegex: "Filter using regex (example: `https?`)"
};
var str_4 = i18n7.i18n.registerUIStrings("panels/network/EventSourceMessagesView.ts", UIStrings4);
var i18nString4 = i18n7.i18n.getLocalizedString.bind(void 0, str_4);
var DEFAULT_VIEW4 = (input, _output, target) => {
  render4(html4`
    <style>
      ${eventSourceMessagesView_css_default}
    </style>
    <div class="event-source-messages-view">
      <devtools-toolbar>
        <devtools-button title=${i18nString4(UIStrings4.clearAll)} .iconName=${"clear"}
            @click=${input.onClear}
            .variant=${Buttons3.Button.Variant.TOOLBAR}
            .jslogContext=${"clear"}></devtools-button>
        <devtools-toolbar-input
            type="filter"
            placeholder=${i18nString4(UIStrings4.filterByRegex)}
            @change=${input.onFilterChanged}
            .value=${input.filterSetting.get()}
            style="flex-grow: 0.4"></devtools-toolbar-input>
      </devtools-toolbar>
      <devtools-data-grid name=${i18nString4(UIStrings4.eventSource)} autoscroll striped
        .template=${html4`
          <table>
            <thead>
              <tr>
                <th id="id" weight="8" sortable>${i18nString4(UIStrings4.id)}</th>
                <th id="type" weight="8" sortable>${i18nString4(UIStrings4.type)}</th>
                <th id="data" weight="88">${i18nString4(UIStrings4.data)}</th>
                <th id="time" weight="8" sortable sort="ascending">${i18nString4(UIStrings4.time)}</th>
              </tr>
            </thead>
            <tbody>
              ${repeat(input.messages, (message) => message, (message) => {
    const date = new Date(message.time * 1e3);
    return html4`<tr @contextmenu=${(e) => {
      input.onRowContextMenu(message, e.detail);
    }}>
                                <td>${message.eventId}</td>
                                <td>${message.eventName}</td>
                                <td>${message.data}</td>
                                <td title=${date.toLocaleString()} data-value=${message.time}>${formatTime(date)}</td></tr>`;
  })}
            </tbody>
          </table>
        `}>
      </devtools-data-grid>
    </div>
  `, target, { container: { attributes: { jslog: `${VisualLogging4.pane("event-stream").track({ resize: true })}` } } });
};
var EventSourceMessagesView = class extends UI4.Widget.VBox {
  #request;
  #messageFilterSetting;
  #filterRegex = null;
  #view;
  constructor(request, view = DEFAULT_VIEW4) {
    super(request instanceof HTMLElement ? request : void 0);
    this.#view = view;
    if (request && !(request instanceof HTMLElement)) {
      this.#request = request;
    }
    this.#messageFilterSetting = Common3.Settings.Settings.instance().createSetting("network-event-source-message-filter", "");
    const filter = this.#messageFilterSetting.get();
    this.#setFilter(filter);
  }
  get request() {
    return this.#request;
  }
  set request(request) {
    if (this.#request === request) {
      return;
    }
    if (this.isShowing()) {
      this.#request?.removeEventListener(
        SDK3.NetworkRequest.Events.EVENT_SOURCE_MESSAGE_ADDED,
        this.#messageAdded,
        this
      );
      request.addEventListener(SDK3.NetworkRequest.Events.EVENT_SOURCE_MESSAGE_ADDED, this.#messageAdded, this);
    }
    this.#request = request;
    if (this.isShowing()) {
      this.requestUpdate();
    }
  }
  wasShown() {
    super.wasShown();
    this.#request?.addEventListener(SDK3.NetworkRequest.Events.EVENT_SOURCE_MESSAGE_ADDED, this.#messageAdded, this);
    this.requestUpdate();
  }
  willHide() {
    super.willHide();
    this.#request?.removeEventListener(SDK3.NetworkRequest.Events.EVENT_SOURCE_MESSAGE_ADDED, this.#messageAdded, this);
  }
  #messageAdded(event) {
    const message = event.data;
    if (!this.#messageFilter(message)) {
      return;
    }
    this.requestUpdate();
  }
  #messageFilter(message) {
    return !this.#filterRegex || this.#filterRegex.test(message.eventName) || this.#filterRegex.test(message.eventId) || this.#filterRegex.test(message.data);
  }
  #clearMessages() {
    clearMessageOffsets.set(this.request, this.request.eventSourceMessages().length);
    this.requestUpdate();
  }
  #onFilterChanged(event) {
    const inputElement = event.target;
    const text = inputElement.value;
    this.#messageFilterSetting.set(text);
    this.#setFilter(text);
    this.requestUpdate();
  }
  #setFilter(text) {
    this.#filterRegex = null;
    if (text) {
      try {
        this.#filterRegex = new RegExp(text, "i");
      } catch {
        this.#filterRegex = new RegExp("(?!)", "i");
      }
    }
  }
  #onRowContextMenu(message, contextMenu) {
    contextMenu.clipboardSection().appendItem(
      i18nString4(UIStrings4.copyMessage),
      Host2.InspectorFrontendHost.InspectorFrontendHostInstance.copyText.bind(
        Host2.InspectorFrontendHost.InspectorFrontendHostInstance,
        message.data
      ),
      { jslogContext: "copy" }
    );
  }
  performUpdate() {
    if (!this.request) {
      return;
    }
    let messages = this.request.eventSourceMessages();
    const offset = clearMessageOffsets.get(this.request) || 0;
    messages = messages.slice(offset);
    messages = messages.filter(this.#messageFilter.bind(this));
    const input = {
      messages,
      filterSetting: this.#messageFilterSetting,
      onClear: this.#clearMessages.bind(this),
      onFilterChanged: this.#onFilterChanged.bind(this),
      onRowContextMenu: this.#onRowContextMenu.bind(this)
    };
    this.#view(input, void 0, this.contentElement);
  }
};
function formatTime(d) {
  return ("0" + d.getHours()).substr(-2) + ":" + ("0" + d.getMinutes()).substr(-2) + ":" + ("0" + d.getSeconds()).substr(-2) + "." + ("00" + d.getMilliseconds()).substr(-3);
}
var clearMessageOffsets = /* @__PURE__ */ new WeakMap();

// ../../front_end/panels/network/NetworkConfigView.ts
var NetworkConfigView_exports = {};
__export(NetworkConfigView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW5,
  NetworkConfigView: () => NetworkConfigView,
  UserAgentRevealer: () => UserAgentRevealer
});
import * as Common4 from "../../core/common/common.js";
import * as i18n9 from "../../core/i18n/i18n.js";
import * as Platform2 from "../../core/platform/platform.js";
import * as SDK4 from "../../core/sdk/sdk.js";
import * as EmulationModel from "../../models/emulation/emulation.js";
import * as UI5 from "../../ui/legacy/legacy.js";
import { Directives as Directives4, html as html5, render as render5 } from "../../ui/lit/lit.js";
import * as VisualLogging5 from "../../ui/visual_logging/visual_logging.js";
import * as MobileThrottling2 from "../mobile_throttling/mobile_throttling.js";
import * as EmulationComponents from "../settings/emulation/components/components.js";
import * as PanelUtils3 from "../utils/utils.js";

// gen/front_end/panels/network/networkConfigView.css.js
var networkConfigView_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.network-config {
  padding: var(--sys-size-6);
  display: block;
}

.network-config-group {
  display: flex;
  padding-bottom: var(--sys-size-5);
  flex-wrap: wrap;
  flex: 0 0 auto;
  min-height: var(--sys-size-12);
}

.network-config-title {
  display: flex;
  align-items: center;
  align-self: flex-start;
  min-height: var(--sys-size-11);
  margin-right: var(--sys-size-8);
  width: var(--sys-size-21);
}

.network-config-fields {
  flex: 2 0 var(--sys-size-25);
}

.network-config-fields > span:first-of-type {
  padding: var(--sys-size-2) 0;
}

.panel-section-separator {
  height: var(--sys-size-1);
  margin-bottom: var(--sys-size-6);
  background: var(--sys-color-divider);
}
/* Disable cache */

.network-config-disable-cache {
  border-top: none;
  padding-top: 0;
}

.network-config-input-validation-error {
  color: var(--sys-color-error);
  margin: var(--sys-size-3) 0;
}

.network-config-input-validation-error:empty {
  display: none;
}
/* Network throttling */

.network-config-throttling {
  select {
    width: 100%;
    max-width: var(--sys-size-28);
  }

  .network-config-fields {
    display: flex;
    column-gap: var(--sys-size-5);
  }
}
/* User agent */

.network-config-ua-custom > input {
  display: block;
  width: calc(100% - var(--sys-size-9));
}

.network-config-ua-custom > input[type="text"],
.network-config-ua select {
  margin-top: var(--sys-size-5);
}

.network-config-ua select {
  width: calc(100% - var(--sys-size-9));
  max-width: var(--sys-size-28);
}

.network-config-ua-custom {
  padding-bottom: var(--sys-size-5);

  > input,
  > .user-agent-client-hints-form {
    opacity: 38%;
    pointer-events: none;
  }

  &.checked > input,
  &.checked > .user-agent-client-hints-form {
    opacity: revert;
    pointer-events: revert;
  }
}

.user-agent-client-hints-form {
  display: block;
  margin-top: var(--sys-size-7);
  width: min(100%, var(--sys-size-32));
}

.status-text {
  color: var(--sys-color-tertiary);
}

/*# sourceURL=${import.meta.resolve("./networkConfigView.css")} */`;

// ../../front_end/panels/network/NetworkConfigView.ts
var { ref: ref2 } = Directives4;
var UIStrings5 = {
  /**
   * @description Option in network conditions view of the Network panel shown in user agent dropdown.
   */
  custom: "Custom\u2026",
  /**
   * @description Placeholder text for custom user agent input in network conditions view of the Network panel.
   */
  enterACustomUserAgent: "Enter a custom user agent",
  /**
   * @description Error message in network conditions view of the Network panel when custom user agent is empty.
   */
  customUserAgentFieldIsRequired: "Custom user agent field is required",
  /**
   * @description Section header for caching settings in network conditions view of the Network panel.
   */
  caching: "Caching",
  /**
   * @description Checkbox label to disable cache in network conditions view of the Network panel.
   */
  disableCache: "Disable cache",
  /**
   * @description Section header for network throttling settings in network conditions view of the Network panel.
   */
  networkThrottling: "Network",
  /**
   * @description Section header for user agent settings in network conditions view of the Network panel.
   */
  userAgent: "User agent",
  /**
   * @description Checkbox label in network conditions view of the Network panel to use browser default user agent.
   */
  selectAutomatically: "Use browser default",
  /**
   * @description Status message in network conditions view of the Network panel after updating user agent client hints.
   */
  clientHintsStatusText: "User agent updated",
  /**
   * @description Accessible announcement when network conditions view is shown.
   */
  networkConditionsPanelShown: "Network conditions shown"
};
var str_5 = i18n9.i18n.registerUIStrings("panels/network/NetworkConfigView.ts", UIStrings5);
var i18nString5 = i18n9.i18n.getLocalizedString.bind(void 0, str_5);
function renderUserAgentSelectAndInput(input, output, title) {
  const customOverride = { title: i18nString5(UIStrings5.custom), value: "custom" };
  const { patchUserAgentWithChromeVersion } = SDK4.NetworkManager.MultitargetNetworkManager;
  const { toKebabCase } = Platform2.StringUtilities;
  return html5`
    <select
        jslog=${VisualLogging5.dropDown().track({ change: true }).context("custom-user-agent")}
        aria-label=${title}
        ?disabled=${!input.useCustomUA}
        @change=${(e) => input.onUserAgentSelect(e.target.value)}
        ${ref2((el) => {
    output.focusAndHighlightCustomUserAgentSelect = el instanceof HTMLSelectElement ? () => {
      el.focus();
      PanelUtils3.PanelUtils.highlightElement(el);
    } : void 0;
  })}>
      <option
          value=${customOverride.value}
          .selected=${input.customSelectValue === customOverride.value}
          jslog=${VisualLogging5.item("custom").track({ click: true })}>
        ${customOverride.title}
      </option>
      ${EmulationModel.UserAgentGroups.userAgentGroups.map((group) => html5`
        <optgroup label=${group.title}>
          ${group.values.map((val) => html5`
            <option
                value=${patchUserAgentWithChromeVersion(val.value)}
                .selected=${input.customSelectValue === patchUserAgentWithChromeVersion(val.value)}
                jslog=${VisualLogging5.item(toKebabCase(val.title)).track({ click: true })}>
              ${val.title}
            </option>
          `)}
        </optgroup>
      `)}
    </select>
    <input
        class="harmony-input"
        type="text"
        spellcheck="false"
        jslog=${VisualLogging5.textField().track({ change: true }).context("custom-user-agent")}
        .value=${input.customUserAgent}
        title=${input.customUserAgent}
        placeholder=${i18nString5(UIStrings5.enterACustomUserAgent)}
        required
        aria-label=${i18nString5(UIStrings5.enterACustomUserAgent)}
        ?disabled=${!input.useCustomUA}
        @input=${(e) => input.onCustomUserAgentInput(e.target.value)}
        ${ref2((el) => {
    if (el instanceof HTMLInputElement) {
      output.selectCustomUserAgentInput = () => el.select();
    }
  })}>
    <div
        class="network-config-input-validation-error"
        role="alert"
        aria-live="polite"
        ?hidden=${!input.useCustomUA}>${input.validationError}</div>
  `;
}
function renderSection(title, className, content) {
  return html5`
    <section class="network-config-group ${className}">
      <div class="network-config-title">${title}</div>
      <div class="network-config-fields">${content}</div>
    </section>
  `;
}
function renderCacheSection(input) {
  return renderSection(i18nString5(UIStrings5.caching), "network-config-disable-cache", html5`
    <devtools-checkbox
        name=${i18nString5(UIStrings5.disableCache)}
        .checked=${input.disableCache}
        @change=${(e) => input.onDisableCacheChange(e.target.checked)}
        jslog=${VisualLogging5.toggle().track({ change: true }).context("cache-disabled")}>
      ${i18nString5(UIStrings5.disableCache)}
    </devtools-checkbox>
  `);
}
function renderNetworkThrottlingSection() {
  const title = i18nString5(UIStrings5.networkThrottling);
  return renderSection(title, "network-config-throttling", html5`
    <select
        ${UI5.Widget.widget(MobileThrottling2.NetworkThrottlingSelector.NetworkThrottlingSelect, {
    title,
    bindToGlobalConditions: true
  })}></select>
    <select
        class="chrome-select"
        ${UI5.Widget.widget(MobileThrottling2.ThrottlingManager.SaveDataOverrideSelect)}></select>
  `);
}
function renderUserAgentSection(input, output) {
  const title = i18nString5(UIStrings5.userAgent);
  return renderSection(title, "network-config-ua", html5`
    <devtools-checkbox
        .checked=${!input.useCustomUA}
        @change=${(e) => input.onAutoCheckboxChange(e.target.checked)}
        jslog=${VisualLogging5.toggle().track({ change: true }).context("custom-user-agent")}>
      ${i18nString5(UIStrings5.selectAutomatically)}
    </devtools-checkbox>
    <div class=${Directives4.classMap({ "network-config-ua-custom": true, checked: input.useCustomUA })}>
      ${renderUserAgentSelectAndInput(input, output, title)}
      <devtools-widget
          class="user-agent-client-hints-form"
          @clienthintschange=${(e) => input.onClientHintsChange(e.detail)}
          @clienthintssubmit=${(e) => input.onClientHintsSubmit(e.detail)}
          ${UI5.Widget.widget(EmulationComponents.UserAgentClientHintsForm.UserAgentClientHintsForm, {
    value: input.clientHintsValue,
    disabled: !input.useCustomUA
  })}>
      </devtools-widget>
    </div>
    <span class="status-text">${input.clientHintsStatusText}</span>
  `);
}
var DEFAULT_VIEW5 = (input, output, target) => {
  render5(html5`
    <style>${networkConfigView_css_default}</style>
    ${renderCacheSection(input)}
    <div class="panel-section-separator"></div>
    ${renderNetworkThrottlingSection()}
    <div class="panel-section-separator"></div>
    ${renderUserAgentSection(input, output)}
  `, target, {
    container: {
      classes: ["network-config"],
      attributes: { jslog: `${VisualLogging5.panel("network-conditions").track({ resize: true })}` }
    }
  });
};
var networkConfigViewInstance;
var NetworkConfigView = class _NetworkConfigView extends UI5.Widget.VBox {
  #cacheDisabledSetting = Common4.Settings.Settings.instance().resolve(SDK4.SDKSettings.cacheDisabledSettingDescriptor);
  #customUserAgentSetting = Common4.Settings.Settings.instance().createSetting("custom-user-agent", "");
  #customUserAgentMetadataSetting = Common4.Settings.Settings.instance().createSetting(
    "custom-user-agent-metadata",
    null
  );
  #view;
  #viewOutput = {};
  #customSelectValue = "custom";
  #validationError = "";
  #clientHintsValue;
  #statusText = "";
  constructor(view = DEFAULT_VIEW5) {
    super({
      useShadowDom: true
    });
    this.#view = view;
    this.#cacheDisabledSetting.addChangeListener(() => this.requestUpdate());
    this.#customUserAgentSetting.addChangeListener(() => {
      const networkManager = SDK4.NetworkManager.MultitargetNetworkManager.instance();
      if (!networkManager.customUserAgentEnabled()) {
        return;
      }
      const customUA = this.#customUserAgentSetting.get();
      const userAgentMetadata = EmulationModel.UserAgentGroups.getUserAgentMetadata(customUA);
      networkManager.setCustomUserAgentOverride(customUA, userAgentMetadata);
    });
    this.#updateCustomSelectValue();
    if (!this.#customUserAgentSetting.get()) {
      this.#validationError = i18nString5(UIStrings5.customUserAgentFieldIsRequired);
    }
    const userAgentMetaDataSetting = this.#customUserAgentMetadataSetting.get();
    const initialUserAgentMetaData = EmulationModel.UserAgentGroups.getUserAgentMetadata(this.#customSelectValue);
    this.#clientHintsValue = {
      showMobileCheckbox: true,
      showSubmitButton: true,
      metaData: userAgentMetaDataSetting || initialUserAgentMetaData || void 0
    };
  }
  static instance(opts = { forceNew: null }) {
    const { forceNew } = opts;
    if (!networkConfigViewInstance || forceNew) {
      networkConfigViewInstance = new _NetworkConfigView();
    }
    return networkConfigViewInstance;
  }
  performUpdate() {
    const input = {
      disableCache: this.#cacheDisabledSetting.get(),
      onDisableCacheChange: (checked) => this.#onDisableCacheChange(checked),
      useCustomUA: SDK4.NetworkManager.MultitargetNetworkManager.instance().customUserAgentEnabled(),
      onAutoCheckboxChange: (checked) => this.#onAutoCheckboxChange(checked),
      customSelectValue: this.#customSelectValue,
      onUserAgentSelect: (value) => this.#onUserAgentSelect(value),
      customUserAgent: this.#customUserAgentSetting.get(),
      onCustomUserAgentInput: (value) => this.#onCustomUserAgentInput(value),
      validationError: this.#validationError,
      clientHintsValue: this.#clientHintsValue,
      clientHintsStatusText: this.#statusText,
      onClientHintsChange: (metaData) => this.#onClientHintsChange(metaData),
      onClientHintsSubmit: (metaData) => this.#onClientHintsSubmit(metaData)
    };
    this.#view(input, this.#viewOutput, this.contentElement);
  }
  #onDisableCacheChange(checked) {
    this.#cacheDisabledSetting.set(checked);
    this.requestUpdate();
  }
  #onAutoCheckboxChange(checked) {
    const networkManager = SDK4.NetworkManager.MultitargetNetworkManager.instance();
    const useCustomUA = !checked;
    networkManager.setCustomUserAgentEnabled(useCustomUA);
    if (useCustomUA) {
      const customUA = this.#customUserAgentSetting.get();
      const userAgentMetadata = EmulationModel.UserAgentGroups.getUserAgentMetadata(customUA);
      networkManager.setCustomUserAgentOverride(customUA, userAgentMetadata);
    }
  }
  #onUserAgentSelect(value) {
    this.#customSelectValue = value;
    const customOverride = "custom";
    if (value !== customOverride) {
      this.#customUserAgentSetting.set(value);
      const userAgentMetadata = EmulationModel.UserAgentGroups.getUserAgentMetadata(value);
      this.#customUserAgentMetadataSetting.set(userAgentMetadata);
      SDK4.NetworkManager.MultitargetNetworkManager.instance().setCustomUserAgentOverride(value, userAgentMetadata);
      this.#clientHintsValue = {
        metaData: userAgentMetadata || void 0,
        showMobileCheckbox: true,
        showSubmitButton: true
      };
    } else {
      this.#customUserAgentMetadataSetting.set(null);
      this.#clientHintsValue = {
        showMobileCheckbox: true,
        showSubmitButton: true
      };
      this.#viewOutput.selectCustomUserAgentInput?.();
    }
    this.#validationError = "";
    this.#statusText = "";
    this.requestUpdate();
  }
  #onCustomUserAgentInput(value) {
    if (this.#customUserAgentSetting.get() !== value) {
      if (!value) {
        this.#validationError = i18nString5(UIStrings5.customUserAgentFieldIsRequired);
      } else {
        this.#validationError = "";
      }
      this.#customUserAgentSetting.set(value);
      this.#updateCustomSelectValue();
      this.requestUpdate();
    }
  }
  #updateCustomSelectValue() {
    const value = this.#customUserAgentSetting.get();
    this.#customSelectValue = EmulationModel.UserAgentGroups.findUserAgentPreset(value) ? value : "custom";
  }
  #onClientHintsChange(metaData) {
    this.#clientHintsValue = { ...this.#clientHintsValue, metaData };
    this.#customSelectValue = "custom";
    this.#statusText = "";
    this.requestUpdate();
  }
  #onClientHintsSubmit(metaData) {
    const customUA = this.#customUserAgentSetting.get();
    this.#customUserAgentMetadataSetting.set(metaData);
    SDK4.NetworkManager.MultitargetNetworkManager.instance().setCustomUserAgentOverride(customUA, metaData);
    this.#statusText = i18nString5(UIStrings5.clientHintsStatusText);
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    SDK4.NetworkManager.MultitargetNetworkManager.instance().addEventListener(
      SDK4.NetworkManager.MultitargetNetworkManager.Events.CUSTOM_USER_AGENT_CHANGED,
      this.requestUpdate,
      this
    );
    this.requestUpdate();
    UI5.ARIAUtils.LiveAnnouncer.alert(i18nString5(UIStrings5.networkConditionsPanelShown));
  }
  willHide() {
    super.willHide();
    SDK4.NetworkManager.MultitargetNetworkManager.instance().removeEventListener(
      SDK4.NetworkManager.MultitargetNetworkManager.Events.CUSTOM_USER_AGENT_CHANGED,
      this.requestUpdate,
      this
    );
  }
  revealUserAgent() {
    this.#viewOutput.focusAndHighlightCustomUserAgentSelect?.();
  }
};
var UserAgentRevealer = class {
  async reveal() {
    await UI5.ViewManager.ViewManager.instance().showView("network.config");
    const view = NetworkConfigView.instance();
    await view.updateComplete;
    view.revealUserAgent();
  }
};

// ../../front_end/panels/network/NetworkDataGridNode.ts
var NetworkDataGridNode_exports = {};
__export(NetworkDataGridNode_exports, {
  Events: () => Events,
  NetworkGroupNode: () => NetworkGroupNode,
  NetworkNode: () => NetworkNode,
  NetworkRequestNode: () => NetworkRequestNode,
  RequestPanelBehavior: () => RequestPanelBehavior,
  backgroundColors: () => backgroundColors
});
import "../../ui/components/buttons/buttons.js";
import "../../ui/kit/kit.js";
import * as Common5 from "../../core/common/common.js";
import * as Host3 from "../../core/host/host.js";
import * as i18n11 from "../../core/i18n/i18n.js";
import * as Platform3 from "../../core/platform/platform.js";
import * as SDK5 from "../../core/sdk/sdk.js";
import * as AiAssistance from "../../models/ai_assistance/ai_assistance.js";
import * as Bindings from "../../models/bindings/bindings.js";
import * as Logs2 from "../../models/logs/logs.js";
import * as StackTrace from "../../models/stack_trace/stack_trace.js";
import * as NetworkForward from "./forward/forward.js";
import * as Tooltips from "../../ui/components/tooltips/tooltips.js";
import * as DataGrid from "../../ui/legacy/components/data_grid/data_grid.js";
import * as PerfUI from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as Components from "../../ui/legacy/components/utils/utils.js";
import * as UI6 from "../../ui/legacy/legacy.js";
import { Directives as Directives5, html as html6, nothing as nothing4, render as render6 } from "../../ui/lit/lit.js";
import * as VisualLogging6 from "../../ui/visual_logging/visual_logging.js";
import { PanelUtils as PanelUtils5 } from "../utils/utils.js";
var { classMap: classMap2, ifDefined: ifDefined2 } = Directives5;
var UIStrings6 = {
  /**
   * @description Text in Network Data Grid Node of the Network panel
   */
  redirect: "Redirect",
  /**
   * @description Content of the request method column in the network log view. Some requests require an additional request to check permissions, and this additional request is called 'Preflight Request', see https://developer.mozilla.org/en-US/docs/Glossary/Preflight_request. In the request method column we use, for example, 'POST + Preflight' to indicate that the request method was 'POST' and the request was accompanied by a preflight request. Since the column is short, the translation for Preflight in this context should ideally also be short.
   * @example {GET} PH1
   */
  sPreflight: "{PH1} + Preflight",
  /**
   * @description Name of a network initiator type
   */
  preflight: "Preflight",
  /**
   * @description Title for a link element in the network log view
   */
  selectPreflightRequest: "Select preflight request",
  /**
   * @description Text in Network Data Grid Node of the Network panel
   */
  failed: "(failed)",
  /**
   * @description Text in Network Data Grid Node of the Network panel
   */
  data: "(data)",
  /**
   * @description Text in Network Data Grid Node of the Network panel. Indicates a network request has
   * been canceled.
   */
  canceled: "(canceled)",
  /**
   * @description Reason in Network Data Grid Node of the Network panel
   */
  other: "other",
  /**
   * @description Reason in Network Data Grid Node of the Network panel
   */
  csp: "csp",
  /**
   * @description Reason in Network Data Grid Node of the Network panel
   */
  origin: "origin",
  /**
   * @description Reason why a request was blocked shown in the Network panel
   */
  coepFrameResourceNeedsCoepHeader: "COEP-framed resource needs COEP header",
  /**
   * @description Reason why a request was blocked shown in the Network panel
   */
  coopSandboxedIframeCannotNavigateToCoopPage: "Sandboxed iframe\u2019s popup can\u2019t navigate to COOP page",
  /**
   * @description Reason why a request was blocked shown in the Network panel
   */
  corpNotSameOrigin: 'CORP not "same-origin"',
  /**
   * @description Reason why a request was blocked shown in the Network panel
   */
  corpNotSameSite: 'CORP not "same-site"',
  /**
   * @description Reason why a request was blocked shown in the Network panel
   */
  corpNotSameOriginAfterDefaultedToSameOriginByCoep: 'CORP not "same-origin" after defaulted to "same-origin" by COEP',
  /**
   * @description Noun. Shown in a table cell as the reason why a network request failed. "integrity" here refers to the integrity of the network request itself in a cryptographic sense: signature verification might have failed, for instance.
   */
  integrity: "integrity",
  /**
   * @description Reason in Network Data Grid Node of the Network panel
   */
  devtools: "devtools",
  /**
   * @description Text in Network Data Grid Node of the Network panel
   * @example {mixed-content} PH1
   */
  blockeds: "(blocked:{PH1})",
  /**
   * @description Text in Network Data Grid Node of the Network panel
   */
  blockedTooltip: "This request was blocked due to misconfigured response headers, click to view the headers",
  /**
   * @description Text in Network Data Grid Node of the Network panel
   */
  corsError: "CORS error",
  /**
   * @description Tooltip providing the cors error code
   * @example {PreflightDisallowedRedirect} PH1
   */
  crossoriginResourceSharingErrorS: "Cross-Origin Resource Sharing error: {PH1}",
  /**
   * @description Text in Network Data Grid Node of the Network panel
   */
  finished: "Finished",
  /**
   * @description Status text in the Network panel that indicates a network request is still loading
   * and has not finished yet (is pending).
   */
  pendingq: "(pending)",
  /**
   * @description Status text in the Network panel that indicates a network request state is not known.
   */
  unknown: "(unknown)",
  /**
   * @description Tooltip providing details on why the request has unknown status.
   */
  unknownExplanation: "The request status can\u2019t be shown here because the page that issued it unloaded while the request was in flight. You can use chrome://net-export to capture a network log and see all request details.",
  /**
   * @description Text in Network Data Grid Node of the Network panel. Noun, short for a 'HTTP server
   * push'.
   */
  push: "Push / ",
  /**
   * @description Text in Network Data Grid Node of the Network panel
   */
  parser: "Parser",
  /**
   * @description Label for a group of JavaScript files
   */
  script: "Script",
  /**
   * @description Cell title in Network Data Grid Node of the Network panel
   */
  preload: "Preload",
  /**
   * @description Cell title in Network Data Grid Node of the Network panel
   */
  earlyHints: "Early-hints",
  /**
   * @description Text in Network Data Grid Node of the Network panel
   */
  signedexchange: "signed-exchange",
  /**
   * @description Title for a link element in the network log view
   */
  selectTheRequestThatTriggered: "Select the request that triggered this preflight",
  /**
   * @description Text for other types of items
   */
  otherC: "Other",
  /**
   * @description Text of a DOM element in Network Data Grid Node of the Network panel
   */
  memoryCache: "(memory cache)",
  /**
   * @description Cell title in Network Data Grid Node of the Network panel. Indicates that the response came from memory cache.
   * @example {50 B} PH1
   */
  servedFromMemoryCacheResource: "Served from memory cache, resource size: {PH1}",
  /**
   * @description Text of a DOM element in Network Data Grid Node of the Network panel
   */
  serviceWorker: "(`ServiceWorker`)",
  /**
   * @description Cell title in Network Data Grid Node of the Network panel
   * @example {4 B} PH1
   * @example {10 B} PH2
   */
  servedFromNetwork: "{PH1} transferred over network, resource size: {PH2}",
  /**
   * @description Cell title in Network Data Grid Node of the Network panel
   * @example {Fast 4G} PH1
   */
  wasThrottled: "Request was throttled ({PH1})",
  /**
   * @description Cell title in Network Data Grid Node of the Network panel
   * @example {4 B} PH1
   * @example {10 B} PH2
   */
  servedFromNetworkMissingServiceWorkerRoute: "{PH1} transferred over network, resource size: {PH2}, no matching ServiceWorker routes",
  /**
   * @description Cell title in Network Data Grid Node of the Network panel
   * @example {4 B} PH1
   */
  servedFromServiceWorkerResource: "Served from `ServiceWorker`, resource size: {PH1}",
  /**
   * @description Cell title in Network Data Grid Node of the Network panel
   * @example {4 B} PH1
   */
  servedFromSignedHttpExchange: "Served from Signed HTTP Exchange, resource size: {PH1}",
  /**
   * @description Text of a DOM element in Network Data Grid Node of the Network panel
   */
  prefetchCache: "(prefetch cache)",
  /**
   * @description Cell title in Network Data Grid Node of the Network panel
   * @example {4 B} PH1
   */
  servedFromPrefetchCacheResource: "Served from prefetch cache, resource size: {PH1}",
  /**
   * @description Text of a DOM element in Network Data Grid Node of the Network panel
   */
  diskCache: "(disk cache)",
  /**
   * @description Cell title in Network Data Grid Node of the Network panel
   * @example {10 B} PH1
   */
  servedFromDiskCacheResourceSizeS: "Served from disk cache, resource size: {PH1}",
  /**
   * @description Cell title in Network Data Grid Node of the Network panel
   * @example {1} PH1
   * @example {4 B} PH2
   */
  matchedToServiceWorkerRouter: "Matched to `ServiceWorker router`#{PH1}, resource size: {PH2}",
  /**
   * @description Cell title in Network Data Grid Node of the Network panel
   * @example {1} PH1
   * @example {4 B} PH2
   * @example {12 B} PH3
   */
  matchedToServiceWorkerRouterWithNetworkSource: "Matched to `ServiceWorker router`#{PH1}, {PH2} transferred over network, resource size: {PH3}",
  /**
   * @description Text in Network Data Grid Node of the Network panel
   */
  pending: "Pending",
  /**
   * @description Text describing the depth of a top level node in the network datagrid
   */
  level: "level 1",
  /**
   * @description Tooltip text for subtitles of Time cells in Network request rows. Latency is the time difference
   * between the time a response to a network request is received and the time the request is started.
   */
  timeSubtitleTooltipText: "Latency (response received time - start time)",
  /**
   * @description Tooltip text in the protocol column of the Network log table explaining that Chrome connected over HTTP/3 based on an Alt-Svc header without racing other HTTP versions.
   */
  alternativeJobWonWithoutRace: "`Chrome` used `HTTP/3` (advertised by the '`Alt-Svc`' header) without racing other `HTTP` versions",
  /**
   * @description Tooltip text in the protocol column of the Network log table explaining that Chrome connected over HTTP/3 based on an Alt-Svc header because it won the connection race against other HTTP versions.
   */
  alternativeJobWonRace: "`Chrome` used `HTTP/3` (advertised by the '`Alt-Svc`' header) because it won the connection race against other `HTTP` versions",
  /**
   * @description Tooltip text in the protocol column of the Network log table explaining that Chrome used this protocol because it won the connection race against HTTP/3.
   */
  mainJobWonRace: "`Chrome` used this protocol because it won the connection race against `HTTP/3`",
  /**
   * @description Tooltip text in the protocol column of the Network log table explaining that no alternative protocol was cached when the request was sent, but an Alt-Svc header was received in the response.
   */
  mappingMissing: "`Chrome` didn\u2019t use an alternative `HTTP` version because none was cached when the request was sent, but an '`Alt-Svc`' header was received in the response",
  /**
   * @description Tooltip text in the protocol column of the Network log table explaining that Chrome did not attempt HTTP/3 because HTTP/3 was marked as broken for this host.
   */
  broken: "`Chrome` didn\u2019t attempt an `HTTP/3` connection because `HTTP/3` is marked as broken for this host",
  /**
   * @description Tooltip text in the protocol column of the Network log table explaining that Chrome connected over HTTP/3 based on the DNS record without racing other HTTP versions.
   */
  dnsAlpnH3JobWonWithoutRace: "`Chrome` used `HTTP/3` (advertised by the `DNS record`) without racing other `HTTP` versions",
  /**
   * @description Tooltip text in the protocol column of the Network log table explaining that Chrome connected over HTTP/3 based on the DNS record because it won the connection race against other HTTP versions.
   */
  dnsAlpnH3JobWonRace: "`Chrome` used `HTTP/3` (advertised by the `DNS record`) because it won the connection race against other `HTTP` versions",
  /**
   * @description Tooltip to explain the resource's initial priority
   * @example {High} PH1
   * @example {Low} PH2
   */
  initialPriorityToolTip: "{PH1}, Initial priority: {PH2}",
  /**
   * @description Text in Network Data Grid Node of the Network panel. Noun. Refers to a render-blocking resource.
   */
  blocking: "Blocking",
  /**
   * @description Text in Network Data Grid Node of the Network panel. Noun. Refers to a resource that blocks the parser from starting to parse the document.
   */
  inBodyParserBlocking: "In-body parser blocking",
  /**
   * @description Text in Network Data Grid Node of the Network panel. Noun. Refers to a non-blocking resource.
   */
  nonBlocking: "Non-blocking",
  /**
   * @description Text in Network Data Grid Node of the Network panel. Noun. Refers to a non-blocking resource.
   */
  nonBlockingDynamic: "Non-blocking dynamic",
  /**
   * @description Text in Network Data Grid Node of the Network panel. Noun. Refers to a potentially blocking resource.
   */
  potentiallyBlocking: "Potentially blocking",
  /**
   * @description Text indicating a request originated from the DevTools console. Used as a subtitle in the
   * Initiator column.
   */
  console: "Console",
  /**
   * @description Tooltip for the console icon in the Network panel, indicating a request was initiated
   * from the Console.
   */
  requestOriginatedFromConsole: "Request originated from Console",
  /**
   * @description Title of a section in the ad provenance tooltip in the Network panel. Lists the ad script(s)
   * responsible for initiating this request.
   */
  creatorAdScriptAncestry: "Creator ad script ancestry",
  /**
   * @description Title of a section in the ad provenance tooltip in the Network panel. The filter list rule that
   * flagged the root script in 'Creator ad script ancestry' as an ad.
   */
  rootScriptFilterListRule: "Root script filter list rule",
  /**
   * @description Title of a section in the ad provenance tooltip in the Network panel. The filter list rule that
   * directly matched this request's URL.
   */
  filterListRule: "Filter list rule",
  /**
   * @description Title of a section in the ad provenance tooltip in the Network panel when the request was
   * identified as ad-related, but no provenance data is available.
   */
  noProvenanceAvailable: "No provenance data is available"
};
var str_6 = i18n11.i18n.registerUIStrings("panels/network/NetworkDataGridNode.ts", UIStrings6);
var i18nString6 = i18n11.i18n.getLocalizedString.bind(void 0, str_6);
var Events = /* @__PURE__ */ ((Events3) => {
  Events3["RequestSelected"] = "RequestSelected";
  Events3["RequestActivated"] = "RequestActivated";
  return Events3;
})(Events || {});
var RequestPanelBehavior = /* @__PURE__ */ ((RequestPanelBehavior2) => {
  RequestPanelBehavior2["ShowPanel"] = "ShowPanel";
  RequestPanelBehavior2["HidePanel"] = "HidePanel";
  RequestPanelBehavior2["Unchanged"] = "Unchanged";
  return RequestPanelBehavior2;
})(RequestPanelBehavior || {});
var NetworkNode = class extends DataGrid.SortableDataGrid.SortableDataGridNode {
  #parentViewInternal;
  #isHovered;
  #showingInitiatorChainInternal;
  #requestOrFirstKnownChildRequestInternal;
  constructor(parentView) {
    super({});
    this.#parentViewInternal = parentView;
    this.#isHovered = false;
    this.#showingInitiatorChainInternal = false;
    this.#requestOrFirstKnownChildRequestInternal = null;
  }
  displayName() {
    return "";
  }
  displayType() {
    return "";
  }
  createCell(columnId) {
    const cell = this.createTD(columnId);
    this.renderCell(cell, columnId);
    return cell;
  }
  renderCell(_cell, _columnId) {
  }
  isError() {
    return false;
  }
  isWarning() {
    return false;
  }
  backgroundColor() {
    const bgColors = backgroundColors;
    const hasFocus = document.hasFocus();
    const isSelected = this.dataGrid && this.dataGrid.element === document.activeElement;
    const isWarning = this.isWarning();
    const isError = this.isError();
    if (this.selected && hasFocus && isSelected && isError) {
      return bgColors.FocusSelectedHasError;
    }
    if (this.selected && hasFocus && isSelected && isWarning) {
      return bgColors.FocusSelectedHasWarning;
    }
    if (this.selected && hasFocus && isSelected) {
      return bgColors.FocusSelected;
    }
    if (this.selected) {
      return bgColors.Selected;
    }
    if (this.hovered()) {
      return bgColors.Hovered;
    }
    if (this.isOnInitiatorPath()) {
      return bgColors.InitiatorPath;
    }
    if (this.isOnInitiatedPath()) {
      return bgColors.InitiatedPath;
    }
    if (this.isStriped()) {
      return bgColors.Stripe;
    }
    return bgColors.Default;
  }
  updateBackgroundColor() {
    const element = this.existingElement();
    if (!element) {
      return;
    }
    element.style.backgroundColor = `var(${this.backgroundColor()})`;
    this.#parentViewInternal.stylesChanged();
  }
  setStriped(isStriped) {
    super.setStriped(isStriped);
    this.updateBackgroundColor();
  }
  select(suppressSelectedEvent) {
    super.select(suppressSelectedEvent);
    this.updateBackgroundColor();
    this.#parentViewInternal.updateNodeSelectedClass(
      /* isSelected */
      true
    );
  }
  deselect(suppressSelectedEvent) {
    super.deselect(suppressSelectedEvent);
    this.updateBackgroundColor();
    this.#parentViewInternal.updateNodeSelectedClass(
      /* isSelected */
      false
    );
  }
  parentView() {
    return this.#parentViewInternal;
  }
  hovered() {
    return this.#isHovered;
  }
  showingInitiatorChain() {
    return this.#showingInitiatorChainInternal;
  }
  nodeSelfHeight() {
    return this.#parentViewInternal.rowHeight();
  }
  setHovered(hovered, showInitiatorChain) {
    if (this.#isHovered === hovered && this.#showingInitiatorChainInternal === showInitiatorChain) {
      return;
    }
    if (this.#isHovered !== hovered) {
      this.#isHovered = hovered;
      if (this.attached()) {
        this.element().classList.toggle("hover", hovered);
      }
    }
    if (this.#showingInitiatorChainInternal !== showInitiatorChain) {
      this.#showingInitiatorChainInternal = showInitiatorChain;
      this.showingInitiatorChainChanged();
    }
    this.#parentViewInternal.stylesChanged();
    this.updateBackgroundColor();
  }
  showingInitiatorChainChanged() {
  }
  isOnInitiatorPath() {
    return false;
  }
  isOnInitiatedPath() {
    return false;
  }
  request() {
    return null;
  }
  isNavigationRequest() {
    return false;
  }
  clearFlatNodes() {
    super.clearFlatNodes();
    this.#requestOrFirstKnownChildRequestInternal = null;
  }
  requestOrFirstKnownChildRequest() {
    if (this.#requestOrFirstKnownChildRequestInternal) {
      return this.#requestOrFirstKnownChildRequestInternal;
    }
    let request = this.request();
    if (request || !this.hasChildren()) {
      this.#requestOrFirstKnownChildRequestInternal = request;
      return this.#requestOrFirstKnownChildRequestInternal;
    }
    let firstChildRequest = null;
    const flatChildren = this.flatChildren();
    for (let i = 0; i < flatChildren.length; i++) {
      request = flatChildren[i].request();
      if (!firstChildRequest || request && request.issueTime() < firstChildRequest.issueTime()) {
        firstChildRequest = request;
      }
    }
    this.#requestOrFirstKnownChildRequestInternal = firstChildRequest;
    return this.#requestOrFirstKnownChildRequestInternal;
  }
};
var backgroundColors = {
  Default: "--color-grid-default",
  Stripe: "--color-grid-stripe",
  Navigation: "--network-grid-navigation-color",
  Hovered: "--color-grid-hovered",
  InitiatorPath: "--network-grid-initiator-path-color",
  InitiatedPath: "--network-grid-initiated-path-color",
  Selected: "--color-grid-selected",
  FocusSelected: "--color-grid-focus-selected",
  FocusSelectedHasError: "--network-grid-focus-selected-color-has-error",
  FocusSelectedHasWarning: "--network-grid-focus-selected-color-has-warning",
  FromFrame: "--network-grid-from-frame-color"
};
var PRIMARY_COLUMNS = /* @__PURE__ */ new Set(["name", "path", "url"]);
function firstPrimaryColumn(dataGrid) {
  return dataGrid?.visibleColumnsArray.find((column) => PRIMARY_COLUMNS.has(column.id));
}
function isFirstPrimaryColumn(dataGrid, columnId) {
  const firstPrimary = firstPrimaryColumn(dataGrid);
  if (!firstPrimary) {
    return PRIMARY_COLUMNS.has(columnId);
  }
  return firstPrimary.id === columnId;
}
var stopPropagationInCapture = {
  handleEvent: (event) => event.stopPropagation(),
  capture: true
};
function renderCellLink(link2) {
  switch (link2.kind) {
    case "url":
      return Components.Linkifier.Linkifier.renderLinkifiedUrl(link2.url, link2.options);
    case "reveal": {
      const onClick = (event) => {
        event.consume(true);
        link2.onClick();
      };
      const onKeyDown = (event) => {
        if (Platform3.KeyboardUtilities.isEnterOrSpaceKey(event)) {
          onClick(event);
        }
      };
      const classes = `devtools-link text-button link-style ${link2.className ?? ""}`;
      return html6`
        <button class=${classes} tabindex="-1" role="link" title=${ifDefined2(link2.title)}
                aria-label=${ifDefined2(link2.iconName ? link2.title : void 0)}
                jslog=${VisualLogging6.link(link2.jslogContext).track({ click: true })}
                @click=${onClick} @keydown=${onKeyDown}>${link2.iconName ? html6`<devtools-icon name=${link2.iconName}></devtools-icon>` : link2.text}</button>`;
    }
    case "script-location":
      return html6`${link2.stackTrace ? link2.linkifier.linkifyStackTraceTopFrame(link2.target, link2.stackTrace) : link2.linkifier.linkifyScriptLocation(
        link2.target,
        link2.scriptId,
        link2.url,
        link2.lineNumber,
        { columnNumber: link2.columnNumber }
      )}`;
  }
}
var AD_SCRIPT_LINKIFIER_OPTIONS = {
  jslogContext: "ad-script"
};
var stopEventPropagation = (event) => {
  event.stopPropagation();
};
function renderAdProvenanceTooltip(adProvenance) {
  const { tooltipId, provenance, target } = adProvenance;
  const hasAncestry = Boolean(provenance?.adScriptAncestry?.ancestryChain.length);
  return html6`
    <devtools-tooltip
      id=${tooltipId}
      variant="rich"
      @copy=${stopEventPropagation}
      @mousedown=${stopEventPropagation}
      @contextmenu=${stopEventPropagation}>
      ${Tooltips.Tooltip.ifExpanded(() => html6`
        <div class="ad-provenance-tooltip">
          ${provenance?.filterlistRule ? html6`
            <div class="ad-provenance-tooltip-title">${i18nString6(UIStrings6.filterListRule)}</div>
            <div class="ad-provenance-tooltip-content ad-provenance-tooltip-rule">${provenance.filterlistRule}</div>
          ` : nothing4}
          ${hasAncestry && provenance?.adScriptAncestry ? html6`
            <div class="ad-provenance-tooltip-title">${i18nString6(UIStrings6.creatorAdScriptAncestry)}</div>
            <div class="ad-provenance-tooltip-content">
              ${provenance.adScriptAncestry.ancestryChain.map((script) => html6`
                <div>
                  ${target ? UI6.Widget.widget(Components.Linkifier.ScriptLocationLink, {
    target,
    scriptId: script.scriptId,
    sourceURL: script.name,
    options: AD_SCRIPT_LINKIFIER_OPTIONS
  }) : script.name}
                </div>
              `)}
            </div>
            ${provenance.adScriptAncestry.rootScriptFilterlistRule ? html6`
              <div class="ad-provenance-tooltip-title">${i18nString6(UIStrings6.rootScriptFilterListRule)}</div>
              <div class="ad-provenance-tooltip-content ad-provenance-tooltip-rule">
                ${provenance.adScriptAncestry.rootScriptFilterlistRule}
              </div>
            ` : nothing4}
          ` : nothing4}
          ${!hasAncestry && !provenance?.filterlistRule ? html6`
            <div class="ad-provenance-tooltip-title">${i18nString6(UIStrings6.noProvenanceAvailable)}</div>
          ` : nothing4}
        </div>
      `)}
    </devtools-tooltip>`;
}
var CELL_VIEW = (input, _output, target) => {
  const primary = input.primary;
  const onAiButtonClick = {
    handleEvent: (event) => {
      event.stopPropagation();
      primary?.onAiButtonClick();
    },
    capture: true
  };
  const classes = [];
  if (input.dimmed) {
    classes.push("network-dim-cell");
  }
  if (input.scriptInitiated) {
    classes.push("network-script-initiated");
  }
  if (input.disclosure) {
    classes.push("disclosure");
  }
  const attributes = { title: input.title };
  if (primary) {
    attributes.tabindex = "-1";
  }
  if (input.adProvenance) {
    attributes["aria-details"] = input.adProvenance.tooltipId;
  }
  const leftPadding = (primary ?? input.disclosure)?.leftPadding;
  if (leftPadding !== void 0) {
    attributes.style = leftPadding ? `padding-left: ${leftPadding}px` : void 0;
  }
  render6(
    html6`
    ${primary?.icon ?? nothing4}
    ${primary?.isConsoleOriginated ? html6`
      <devtools-icon name="terminal" class="network-console-icon"
                     title=${i18nString6(UIStrings6.requestOriginatedFromConsole)}></devtools-icon>` : nothing4}
    ${primary?.aiButton ? html6`
      <span class="ai-button-container">
        <devtools-floating-button icon-name=${primary.aiButton.iconName} title=${primary.aiButton.title}
                                  jslogcontext="ask-ai"
                                  @click=${onAiButtonClick}
                                  @dblclick=${stopPropagationInCapture}
                                  @mousedown=${stopPropagationInCapture}></devtools-floating-button>
      </span>` : nothing4}
    ${input.throttling ? html6`
      <devtools-icon name="watch" title=${input.throttling.title}
                     @click=${input.throttling.onClick}></devtools-icon>` : nothing4}
    ${input.onLinkClick ? html6`
      <button class="devtools-link text-button link-style" tabindex="-1"
              jslog=${VisualLogging6.link(input.linkJslogContext).track({ click: true })}
              @click=${input.onLinkClick}>${input.text}</button>` : input.text}
    ${input.link ? renderCellLink(input.link) : nothing4}
    ${input.subtitle !== void 0 ? html6`
      <div class=${classMap2({ "network-cell-subtitle": true, "always-visible": Boolean(input.subtitleAlwaysVisible) })}
           title=${ifDefined2(input.subtitleTitle)}>${input.subtitle}</div>` : nothing4}
    ${input.adProvenance ? renderAdProvenanceTooltip(input.adProvenance) : nothing4}`,
    target,
    {
      container: {
        classes,
        attributes,
        listeners: primary ? {
          dblclick: () => primary.onDoubleClick(),
          mousedown: (event) => primary.onMouseDown(event.button),
          focus: () => primary.onFocus()
        } : void 0
      }
    }
  );
};
var NetworkRequestNode = class _NetworkRequestNode extends NetworkNode {
  #requestInternal;
  #isNavigationRequestInternal;
  selectable;
  #isOnInitiatorPathInternal;
  #isOnInitiatedPathInternal;
  static #requestNumberByRequest = /* @__PURE__ */ new WeakMap();
  static #nextAdTooltipId = 0;
  #adTooltipId = `ad-provenance-tooltip-${++_NetworkRequestNode.#nextAdTooltipId}`;
  constructor(parentView, request) {
    super(parentView);
    this.#requestInternal = request;
    this.#isNavigationRequestInternal = false;
    this.selectable = true;
    this.#isOnInitiatorPathInternal = false;
    this.#isOnInitiatedPathInternal = false;
  }
  static #requestNumber(request) {
    const cachedRequestNumber = _NetworkRequestNode.#requestNumberByRequest.get(request);
    if (cachedRequestNumber !== void 0) {
      return cachedRequestNumber;
    }
    const requestNumber = Logs2.NetworkLog.NetworkLog.instance().requests().indexOf(request) + 1;
    if (requestNumber > 0) {
      _NetworkRequestNode.#requestNumberByRequest.set(request, requestNumber);
      return requestNumber;
    }
    return 0;
  }
  /* eslint-disable @typescript-eslint/naming-convention */
  static NameComparator(a, b) {
    const aName = a.displayName().toLowerCase();
    const bName = b.displayName().toLowerCase();
    if (aName === bName) {
      const aRequest = a.requestOrFirstKnownChildRequest();
      const bRequest = b.requestOrFirstKnownChildRequest();
      if (aRequest && bRequest) {
        return aRequest.identityCompare(bRequest);
      }
      return aRequest ? -1 : 1;
    }
    return aName < bName ? -1 : 1;
  }
  static RemoteAddressComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const aRemoteAddress = aRequest.remoteAddress();
    const bRemoteAddress = bRequest.remoteAddress();
    if (aRemoteAddress > bRemoteAddress) {
      return 1;
    }
    if (bRemoteAddress > aRemoteAddress) {
      return -1;
    }
    return aRequest.identityCompare(bRequest);
  }
  static SizeComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    if (bRequest.cached() && !aRequest.cached()) {
      return 1;
    }
    if (aRequest.cached() && !bRequest.cached()) {
      return -1;
    }
    return aRequest.transferSize - bRequest.transferSize || aRequest.resourceSize - bRequest.resourceSize || aRequest.identityCompare(bRequest);
  }
  static RequestNumberComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const aRequestNumber = _NetworkRequestNode.#requestNumber(aRequest);
    const bRequestNumber = _NetworkRequestNode.#requestNumber(bRequest);
    return aRequestNumber - bRequestNumber || aRequest.identityCompare(bRequest);
  }
  static TypeComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const aSimpleType = a.displayType();
    const bSimpleType = b.displayType();
    if (aSimpleType > bSimpleType) {
      return 1;
    }
    if (bSimpleType > aSimpleType) {
      return -1;
    }
    return aRequest.identityCompare(bRequest);
  }
  static InitiatorComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    return _NetworkRequestNode.#initiatorSortKey(aRequest).localeCompare(_NetworkRequestNode.#initiatorSortKey(bRequest));
  }
  /**
   * Returns the text that the initiator column sorts by. The text comes from
   * the initiator data, so that the sort order does not depend on rendered cells.
   */
  static #initiatorSortKey(request) {
    const initiator = Logs2.NetworkLog.NetworkLog.instance().initiatorInfoForRequest(request);
    switch (initiator.type) {
      case SDK5.NetworkRequest.InitiatorType.SCRIPT: {
        const name = Bindings.ResourceUtils.displayNameForURL(initiator.url);
        return initiator.lineNumber === void 0 ? name : `${name}:${initiator.lineNumber + 1}`;
      }
      case SDK5.NetworkRequest.InitiatorType.REDIRECT:
        return initiator.url;
      case SDK5.NetworkRequest.InitiatorType.PRELOAD:
        return i18nString6(UIStrings6.preload);
      case SDK5.NetworkRequest.InitiatorType.PARSER:
      case SDK5.NetworkRequest.InitiatorType.SIGNED_EXCHANGE:
      case SDK5.NetworkRequest.InitiatorType.PREFLIGHT:
        return "";
      default:
        return request.fromEarlyHints() ? i18nString6(UIStrings6.earlyHints) : i18nString6(UIStrings6.otherC);
    }
  }
  static InitiatorAddressSpaceComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const aClientSecurityState = aRequest.clientSecurityState();
    const bClientSecurityState = bRequest.clientSecurityState();
    if (!aClientSecurityState || !bClientSecurityState) {
      return !aClientSecurityState ? -1 : 1;
    }
    return aClientSecurityState.initiatorIPAddressSpace.localeCompare(bClientSecurityState.initiatorIPAddressSpace);
  }
  static RemoteAddressSpaceComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    return aRequest.remoteAddressSpace().localeCompare(bRequest.remoteAddressSpace());
  }
  static RequestCookiesCountComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const aScore = aRequest.includedRequestCookies().length;
    const bScore = bRequest.includedRequestCookies().length;
    return aScore - bScore || aRequest.identityCompare(bRequest);
  }
  // TODO(allada) This function deserves to be in a network-common of some sort.
  static ResponseCookiesCountComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const aScore = aRequest.responseCookies ? aRequest.responseCookies.length : 0;
    const bScore = bRequest.responseCookies ? bRequest.responseCookies.length : 0;
    return aScore - bScore || aRequest.identityCompare(bRequest);
  }
  static PriorityComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const aPriority = aRequest.priority();
    let aScore = aPriority ? PerfUI.NetworkPriorities.networkPriorityWeight(aPriority) : 0;
    aScore = aScore || 0;
    const bPriority = bRequest.priority();
    let bScore = bPriority ? PerfUI.NetworkPriorities.networkPriorityWeight(bPriority) : 0;
    bScore = bScore || 0;
    return aScore - bScore || aRequest.identityCompare(bRequest);
  }
  static IsAdRelatedComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const aIsAdRelated = aRequest.isAdRelated();
    const bIsAdRelated = bRequest.isAdRelated();
    if (aIsAdRelated > bIsAdRelated) {
      return 1;
    }
    if (bIsAdRelated > aIsAdRelated) {
      return -1;
    }
    return aRequest.identityCompare(bRequest);
  }
  static IsPreloadedComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest && !bRequest) {
      return 0;
    }
    if (!aRequest || !bRequest) {
      return !aRequest ? -1 : 1;
    }
    const aIsPreloaded = aRequest.isLinkPreload();
    const bIsPreloaded = bRequest.isLinkPreload();
    if (aIsPreloaded === bIsPreloaded) {
      return aRequest.identityCompare(bRequest);
    }
    return aIsPreloaded ? 1 : -1;
  }
  static RenderBlockingComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const order = [
      Network.RenderBlockingBehavior.InBodyParserBlocking,
      Network.RenderBlockingBehavior.Blocking,
      Network.RenderBlockingBehavior.PotentiallyBlocking,
      Network.RenderBlockingBehavior.NonBlocking,
      Network.RenderBlockingBehavior.NonBlockingDynamic,
      void 0
    ];
    const aOrder = order.indexOf(aRequest.renderBlockingBehavior());
    const bOrder = order.indexOf(bRequest.renderBlockingBehavior());
    return aOrder - bOrder;
  }
  static ExecutionContextComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const aContext = _NetworkRequestNode.getExecutionContextDescription(aRequest);
    const bContext = _NetworkRequestNode.getExecutionContextDescription(bRequest);
    return aContext.localeCompare(bContext);
  }
  static getExecutionContextDescription(request) {
    const requestTarget = SDK5.NetworkManager.NetworkManager.forRequest(request)?.target();
    if (requestTarget) {
      const targetType = requestTarget.type();
      if (targetType === SDK5.Target.Type.ServiceWorker || targetType === SDK5.Target.Type.Worker || targetType === SDK5.Target.Type.SHARED_WORKER) {
        const runtimeModel = requestTarget.model(SDK5.RuntimeModel.RuntimeModel);
        if (runtimeModel) {
          const defaultContextLabel = runtimeModel.executionContexts().find((c) => c.isDefault)?.label();
          if (defaultContextLabel) {
            return defaultContextLabel;
          }
        }
        return requestTarget.name() || "";
      }
    }
    const frame = SDK5.ResourceTreeModel.ResourceTreeModel.frameForRequest(request);
    if (!frame) {
      return "";
    }
    if (requestTarget) {
      const runtimeModel = requestTarget.model(SDK5.RuntimeModel.RuntimeModel);
      if (runtimeModel) {
        const frameContextLabel = runtimeModel.executionContexts().find((context) => context.frameId === request.frameId && context.isDefault)?.label();
        if (frameContextLabel) {
          return frameContextLabel;
        }
      }
    }
    return frame.displayName();
  }
  static RequestPropertyComparator(propertyName, a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const aValue = aRequest[propertyName];
    const bValue = bRequest[propertyName];
    if (aValue === bValue) {
      return aRequest.identityCompare(bRequest);
    }
    return aValue > bValue ? 1 : -1;
  }
  static RequestURLComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const aURL = aRequest.url();
    const bURL = bRequest.url();
    if (aURL === bURL) {
      return aRequest.identityCompare(bRequest);
    }
    return aURL > bURL ? 1 : -1;
  }
  static HeaderStringComparator(getHeaderValue, propertyName, a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const aValue = String(getHeaderValue(aRequest, propertyName) || "");
    const bValue = String(getHeaderValue(bRequest, propertyName) || "");
    return aValue.localeCompare(bValue) || aRequest.identityCompare(bRequest);
  }
  static ResponseHeaderStringComparator = _NetworkRequestNode.HeaderStringComparator.bind(
    null,
    (req, name) => req.responseHeaderValue(name)
  );
  static RequestHeaderStringComparator = _NetworkRequestNode.HeaderStringComparator.bind(
    null,
    (req, name) => req.requestHeaderValue(name)
  );
  static ResponseHeaderNumberComparator(propertyName, a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const aRawValue = aRequest.responseHeaderValue(propertyName);
    const aValue = aRawValue !== void 0 ? parseFloat(aRawValue) : -Infinity;
    const bRawValue = bRequest.responseHeaderValue(propertyName);
    const bValue = bRawValue !== void 0 ? parseFloat(bRawValue) : -Infinity;
    if (aValue === bValue) {
      return aRequest.identityCompare(bRequest);
    }
    return aValue > bValue ? 1 : -1;
  }
  static ResponseHeaderDateComparator(propertyName, a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const aHeader = aRequest.responseHeaderValue(propertyName);
    const bHeader = bRequest.responseHeaderValue(propertyName);
    const aValue = aHeader ? new Date(aHeader).getTime() : -Infinity;
    const bValue = bHeader ? new Date(bHeader).getTime() : -Infinity;
    if (aValue === bValue) {
      return aRequest.identityCompare(bRequest);
    }
    return aValue > bValue ? 1 : -1;
  }
  static OverrideTypesComparator(a, b) {
    const aRequest = a.requestOrFirstKnownChildRequest();
    const bRequest = b.requestOrFirstKnownChildRequest();
    if (!aRequest || !bRequest) {
      return !aRequest ? !bRequest ? 0 : -1 : 1;
    }
    const aValue = aRequest.overrideTypes.join(", ");
    const bValue = bRequest.overrideTypes.join(", ");
    return aValue.localeCompare(bValue) || aRequest.identityCompare(bRequest);
  }
  /* eslint-enable @typescript-eslint/naming-convention */
  static isConsoleOriginated(request) {
    const resourceType = request.resourceType();
    if (resourceType !== Common5.ResourceType.resourceTypes.Fetch && resourceType !== Common5.ResourceType.resourceTypes.XHR) {
      return false;
    }
    const initiator = request.initiator();
    if (!initiator || initiator.type !== Network.InitiatorType.Script) {
      return false;
    }
    if (initiator.url) {
      return false;
    }
    if (!initiator.stack) {
      return false;
    }
    return StackTrace.StackTrace.isConsoleOriginated(initiator.stack);
  }
  #isConsoleOriginated() {
    return _NetworkRequestNode.isConsoleOriginated(this.#requestInternal);
  }
  showingInitiatorChainChanged() {
    const showInitiatorChain = this.showingInitiatorChain();
    const initiatorGraph = Logs2.NetworkLog.NetworkLog.instance().initiatorGraphForRequest(this.#requestInternal);
    for (const request of initiatorGraph.initiators) {
      if (request === this.#requestInternal) {
        continue;
      }
      const node = this.parentView().nodeForRequest(request);
      if (!node) {
        continue;
      }
      node.#setIsOnInitiatorPath(showInitiatorChain);
    }
    for (const request of initiatorGraph.initiated.keys()) {
      if (request === this.#requestInternal) {
        continue;
      }
      const node = this.parentView().nodeForRequest(request);
      if (!node) {
        continue;
      }
      node.#setIsOnInitiatedPath(showInitiatorChain);
    }
  }
  #setIsOnInitiatorPath(isOnInitiatorPath) {
    if (this.#isOnInitiatorPathInternal === isOnInitiatorPath || !this.attached()) {
      return;
    }
    this.#isOnInitiatorPathInternal = isOnInitiatorPath;
    this.updateBackgroundColor();
  }
  isOnInitiatorPath() {
    return this.#isOnInitiatorPathInternal;
  }
  #setIsOnInitiatedPath(isOnInitiatedPath) {
    if (this.#isOnInitiatedPathInternal === isOnInitiatedPath || !this.attached()) {
      return;
    }
    this.#isOnInitiatedPathInternal = isOnInitiatedPath;
    this.updateBackgroundColor();
  }
  isOnInitiatedPath() {
    return this.#isOnInitiatedPathInternal;
  }
  displayType() {
    const mimeType = this.#requestInternal.mimeType || this.#requestInternal.requestContentType() || "";
    const resourceType = this.#requestInternal.resourceType();
    let simpleType = resourceType.name();
    if (resourceType === Common5.ResourceType.resourceTypes.Other || resourceType === Common5.ResourceType.resourceTypes.Image) {
      simpleType = mimeType.replace(/^(application|image)\//, "");
    }
    if (this.#requestInternal.isRedirect()) {
      simpleType += " / " + i18nString6(UIStrings6.redirect);
    }
    return simpleType;
  }
  displayName() {
    return this.#requestInternal.name();
  }
  request() {
    return this.#requestInternal;
  }
  isNavigationRequest() {
    const pageLoad = SDK5.PageLoad.PageLoad.forRequest(this.#requestInternal);
    return pageLoad ? pageLoad.mainRequest === this.#requestInternal : false;
  }
  nodeSelfHeight() {
    return this.parentView().rowHeight();
  }
  #isPrefetch() {
    return this.#requestInternal.resourceType() === Common5.ResourceType.resourceTypes.Prefetch;
  }
  #isPreload() {
    return this.#requestInternal.isPreloadRequest();
  }
  throttlingConditions() {
    return SDK5.NetworkManager.MultitargetNetworkManager.instance().appliedRequestConditions(this.#requestInternal);
  }
  isWarning() {
    return this.#isFailed() && (this.#isPrefetch() || this.#isPreload());
  }
  isError() {
    return this.#isFailed() && !this.#isPrefetch() && !this.#isPreload();
  }
  createCells(trElement) {
    trElement.setAttribute("data-network-request-id", this.#requestInternal.requestId());
    trElement.classList.toggle("network-throttled-row", Boolean(this.throttlingConditions()?.urlPattern));
    trElement.classList.toggle("network-warning-row", this.isWarning());
    trElement.classList.toggle("network-error-row", this.isError());
    trElement.classList.toggle("network-navigation-row", this.#isNavigationRequestInternal);
    super.createCells(trElement);
    this.updateBackgroundColor();
  }
  #renderTextCell(cell, text, title) {
    CELL_VIEW({ text, title: title || text }, void 0, cell);
  }
  #renderIsAdRelatedCell(cell) {
    const isAdRelated = this.#requestInternal.isAdRelated();
    const text = isAdRelated.toLocaleString();
    if (!isAdRelated) {
      this.#renderTextCell(cell, text);
      return;
    }
    const target = SDK5.NetworkManager.NetworkManager.forRequest(this.#requestInternal)?.target() || null;
    CELL_VIEW(
      {
        text,
        adProvenance: {
          tooltipId: this.#adTooltipId,
          provenance: this.#requestInternal.adProvenance(),
          target
        }
      },
      void 0,
      cell
    );
  }
  renderCell(c, columnId) {
    const cell = c;
    switch (columnId) {
      case "name": {
        this.#renderPrimaryCell(cell, columnId);
        break;
      }
      case "path": {
        this.#renderPrimaryCell(cell, columnId, this.#requestInternal.pathname);
        break;
      }
      case "url": {
        this.#renderPrimaryCell(cell, columnId, this.#requestInternal.url());
        break;
      }
      case "request-number": {
        const requestNumber = _NetworkRequestNode.#requestNumber(this.#requestInternal);
        this.#renderTextCell(cell, requestNumber ? String(requestNumber) : "");
        break;
      }
      case "method": {
        const preflightRequest = this.#requestInternal.preflightRequest();
        if (preflightRequest) {
          CELL_VIEW(
            {
              text: `${this.#requestInternal.requestMethod} + `,
              title: i18nString6(UIStrings6.sPreflight, { PH1: this.#requestInternal.requestMethod }),
              link: {
                kind: "reveal",
                text: i18nString6(UIStrings6.preflight),
                title: i18nString6(UIStrings6.selectPreflightRequest),
                jslogContext: "preflight-request",
                onClick: () => void Common5.Revealer.reveal(preflightRequest)
              }
            },
            void 0,
            cell
          );
        } else {
          this.#renderTextCell(cell, this.#requestInternal.requestMethod);
        }
        break;
      }
      case "status": {
        this.#renderStatusCell(cell);
        break;
      }
      case "protocol": {
        this.#renderProtocolCell(cell);
        break;
      }
      case "scheme": {
        this.#renderTextCell(cell, this.#requestInternal.scheme);
        break;
      }
      case "domain": {
        this.#renderTextCell(cell, this.#requestInternal.domain);
        break;
      }
      case "remote-address": {
        this.#renderTextCell(cell, this.#requestInternal.remoteAddress());
        break;
      }
      case "remote-address-space": {
        this.#renderAddressSpaceCell(cell, this.#requestInternal.remoteAddressSpace());
        break;
      }
      case "is-ad-related": {
        this.#renderIsAdRelatedCell(cell);
        break;
      }
      case "is-preloaded": {
        this.#renderTextCell(cell, this.#requestInternal.isLinkPreload().toLocaleString());
        break;
      }
      case "render-blocking": {
        this.#renderRenderBlockingCell(cell);
        break;
      }
      case "cookies": {
        this.#renderTextCell(cell, this.#arrayLength(this.#requestInternal.includedRequestCookies()));
        break;
      }
      case "set-cookies": {
        this.#renderTextCell(cell, this.#arrayLength(this.#requestInternal.nonBlockedResponseCookies()));
        break;
      }
      case "priority": {
        const priority = this.#requestInternal.priority();
        const initialPriority = this.#requestInternal.initialPriority();
        const text = priority ? PerfUI.NetworkPriorities.uiLabelForNetworkPriority(priority) : "";
        const subtitle = initialPriority ? PerfUI.NetworkPriorities.uiLabelForNetworkPriority(initialPriority) : "";
        const title = priority && initialPriority ? i18nString6(UIStrings6.initialPriorityToolTip, { PH1: text, PH2: subtitle }) : text;
        CELL_VIEW({ text, title, subtitle }, void 0, cell);
        break;
      }
      case "connection-id": {
        this.#renderTextCell(
          cell,
          this.#requestInternal.connectionId === "0" ? "" : this.#requestInternal.connectionId
        );
        break;
      }
      case "type": {
        this.#renderTextCell(cell, this.displayType());
        break;
      }
      case "initiator": {
        this.#renderInitiatorCell(cell);
        break;
      }
      case "initiator-address-space": {
        const clientSecurityState = this.#requestInternal.clientSecurityState();
        this.#renderAddressSpaceCell(
          cell,
          clientSecurityState ? clientSecurityState.initiatorIPAddressSpace : Network.IPAddressSpace.Unknown
        );
        break;
      }
      case "size": {
        this.#renderSizeCell(cell);
        break;
      }
      case "time": {
        this.#renderTimeCell(cell);
        break;
      }
      case "timeline": {
        this.#renderTextCell(cell, "");
        break;
      }
      case "has-overrides": {
        this.#renderTextCell(cell, this.#requestInternal.overrideTypes.join(", "));
        break;
      }
      case "execution-context": {
        this.#renderExecutionContextCell(cell);
        break;
      }
      default: {
        const columnConfig = this.dataGrid?.columns[columnId];
        if (columnConfig) {
          let headerName = "";
          let headerValue = "";
          if (columnConfig.id.startsWith("request-header-")) {
            headerName = columnId.substring("request-header-".length);
            headerValue = this.#requestInternal.requestHeaderValue(headerName) || "";
          } else {
            headerName = columnId.substring("response-header-".length);
            headerValue = this.#requestInternal.responseHeaderValue(headerName) || "";
          }
          this.#renderTextCell(cell, headerValue);
        } else {
          this.#renderTextCell(cell, "");
        }
        break;
      }
    }
  }
  #arrayLength(array) {
    return array ? String(array.length) : "";
  }
  select(suppressSelectedEvent) {
    super.select(suppressSelectedEvent);
    this.parentView().dispatchEventToListeners("RequestSelected" /* RequestSelected */, this.#requestInternal);
  }
  #openInNewTab() {
    if (!Common5.ParsedURL.hasWebSafeScheme(this.#requestInternal.url())) {
      return;
    }
    Host3.InspectorFrontendHost.InspectorFrontendHostInstance.openInNewTab(
      this.#requestInternal.url(),
      Components.Linkifier.openInNewTabInitiatorId(this.#requestInternal)
    );
  }
  #isFailed() {
    return PanelUtils5.isFailedNetworkRequest(this.#requestInternal);
  }
  #renderPrimaryCell(cell, columnId, text = "") {
    const input = { text };
    const dataGrid = this.dataGrid;
    if (isFirstPrimaryColumn(dataGrid, columnId)) {
      const actionRegistry = UI6.ActionRegistry.ActionRegistry.instance();
      const aiAction = actionRegistry.hasAction("drjones.network-floating-button") ? actionRegistry.getAction("drjones.network-floating-button") : void 0;
      input.primary = {
        icon: PanelUtils5.getIconForNetworkRequest(this.#requestInternal),
        leftPadding: this.leftPadding,
        isConsoleOriginated: this.#isConsoleOriginated(),
        aiButton: aiAction ? { iconName: AiAssistance.AiUtils.getIconName(), title: aiAction.title() } : void 0,
        onAiButtonClick: () => {
          this.select();
          void aiAction?.execute();
        },
        onDoubleClick: () => this.#openInNewTab(),
        onMouseDown: (button) => {
          this.select();
          const showPanel = button ? "Unchanged" /* Unchanged */ : "ShowPanel" /* ShowPanel */;
          this.parentView().dispatchEventToListeners("RequestActivated" /* RequestActivated */, { showPanel });
        },
        onFocus: () => this.parentView().resetFocus()
      };
    }
    if (columnId === "name") {
      const name = Platform3.StringUtilities.trimMiddle(this.#requestInternal.name(), 100);
      const networkManager = SDK5.NetworkManager.NetworkManager.forRequest(this.#requestInternal);
      input.text = networkManager ? networkManager.target().decorateLabel(name) : name;
      input.subtitle = this.#requestInternal.path();
      if (!this.#requestInternal.url().startsWith("data")) {
        input.title = this.#requestInternal.url();
      }
    }
    CELL_VIEW(input, void 0, cell);
  }
  #renderStatusCell(cell) {
    const request = this.#requestInternal;
    const input = {
      text: "",
      dimmed: !this.#isFailed() && (request.cached() || !request.statusCode)
    };
    const setTextAndTitle = (text, title) => {
      input.text = text;
      input.title = title || text;
    };
    const corsErrorStatus = request.corsErrorStatus();
    if (request.failed && !request.canceled && !request.wasBlocked() && !corsErrorStatus) {
      const failText = i18nString6(UIStrings6.failed);
      if (request.localizedFailDescription) {
        setTextAndTitle(failText, failText + " " + request.localizedFailDescription);
        input.subtitle = request.localizedFailDescription;
        input.subtitleAlwaysVisible = true;
      } else {
        setTextAndTitle(failText);
      }
    } else if (request.statusCode && request.statusCode >= 400) {
      const statusText = request.getInferredStatusText();
      setTextAndTitle(String(request.statusCode), request.statusCode + " " + statusText);
      input.subtitle = statusText;
    } else if (!request.statusCode && request.parsedURL.isDataURL()) {
      setTextAndTitle(i18nString6(UIStrings6.data));
    } else if (!request.statusCode && request.canceled) {
      setTextAndTitle(i18nString6(UIStrings6.canceled));
    } else if (request.wasBlocked()) {
      let reason = i18nString6(UIStrings6.other);
      let displayShowHeadersLink = false;
      switch (request.blockedReason()) {
        case Network.BlockedReason.Other:
          reason = i18nString6(UIStrings6.other);
          break;
        case Network.BlockedReason.Csp:
          reason = i18nString6(UIStrings6.csp);
          break;
        case Network.BlockedReason.MixedContent:
          reason = i18n11.i18n.lockedString("mixed-content");
          break;
        case Network.BlockedReason.Origin:
          reason = i18nString6(UIStrings6.origin);
          break;
        case Network.BlockedReason.Inspector:
          reason = i18nString6(UIStrings6.devtools);
          break;
        case Network.BlockedReason.SubresourceFilter:
          reason = i18n11.i18n.lockedString("subresource-filter");
          break;
        case Network.BlockedReason.ContentType:
          reason = i18n11.i18n.lockedString("content-type");
          break;
        case Network.BlockedReason.CoepFrameResourceNeedsCoepHeader:
          displayShowHeadersLink = true;
          reason = i18nString6(UIStrings6.coepFrameResourceNeedsCoepHeader);
          break;
        case Network.BlockedReason.CoopSandboxedIframeCannotNavigateToCoopPage:
          displayShowHeadersLink = true;
          reason = i18nString6(UIStrings6.coopSandboxedIframeCannotNavigateToCoopPage);
          break;
        case Network.BlockedReason.CorpNotSameOrigin:
          displayShowHeadersLink = true;
          reason = i18nString6(UIStrings6.corpNotSameOrigin);
          break;
        case Network.BlockedReason.CorpNotSameSite:
          displayShowHeadersLink = true;
          reason = i18nString6(UIStrings6.corpNotSameSite);
          break;
        case Network.BlockedReason.CorpNotSameOriginAfterDefaultedToSameOriginByCoep:
          displayShowHeadersLink = true;
          reason = i18nString6(UIStrings6.corpNotSameOriginAfterDefaultedToSameOriginByCoep);
          break;
        case Network.BlockedReason.SriMessageSignatureMismatch:
          displayShowHeadersLink = true;
          reason = i18nString6(UIStrings6.integrity);
          break;
      }
      if (displayShowHeadersLink) {
        setTextAndTitle(i18nString6(UIStrings6.blockeds, { PH1: reason }), i18nString6(UIStrings6.blockedTooltip));
        input.linkJslogContext = "headers-component";
        input.onLinkClick = () => {
          this.parentView().dispatchEventToListeners("RequestActivated" /* RequestActivated */, {
            showPanel: "ShowPanel" /* ShowPanel */,
            tab: NetworkForward.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT
          });
        };
      } else {
        setTextAndTitle(i18nString6(UIStrings6.blockeds, { PH1: reason }));
      }
    } else if (corsErrorStatus) {
      setTextAndTitle(
        i18nString6(UIStrings6.corsError),
        i18nString6(UIStrings6.crossoriginResourceSharingErrorS, { PH1: corsErrorStatus.corsError })
      );
    } else if (request.statusCode) {
      const statusText = request.getInferredStatusText();
      setTextAndTitle(String(request.statusCode), request.statusCode + " " + statusText);
      input.subtitle = statusText;
    } else if (request.statusText) {
      setTextAndTitle(request.statusText);
    } else if (request.finished) {
      setTextAndTitle(i18nString6(UIStrings6.finished));
    } else if (request.preserved) {
      setTextAndTitle(i18nString6(UIStrings6.unknown), i18nString6(UIStrings6.unknownExplanation));
    } else {
      setTextAndTitle(i18nString6(UIStrings6.pendingq));
    }
    CELL_VIEW(input, void 0, cell);
  }
  #renderProtocolCell(cell) {
    let title = this.#requestInternal.protocol;
    switch (this.#requestInternal.alternateProtocolUsage) {
      case Network.AlternateProtocolUsage.AlternativeJobWonWithoutRace: {
        title = UIStrings6.alternativeJobWonWithoutRace;
        break;
      }
      case Network.AlternateProtocolUsage.AlternativeJobWonRace: {
        title = UIStrings6.alternativeJobWonRace;
        break;
      }
      case Network.AlternateProtocolUsage.MainJobWonRace: {
        title = UIStrings6.mainJobWonRace;
        break;
      }
      case Network.AlternateProtocolUsage.MappingMissing: {
        title = UIStrings6.mappingMissing;
        break;
      }
      case Network.AlternateProtocolUsage.Broken: {
        title = UIStrings6.broken;
        break;
      }
      case Network.AlternateProtocolUsage.DnsAlpnH3JobWonWithoutRace: {
        title = UIStrings6.dnsAlpnH3JobWonWithoutRace;
        break;
      }
      case Network.AlternateProtocolUsage.DnsAlpnH3JobWonRace: {
        title = UIStrings6.dnsAlpnH3JobWonRace;
        break;
      }
    }
    CELL_VIEW({ text: this.#requestInternal.protocol, title }, void 0, cell);
  }
  #renderRenderBlockingCell(cell) {
    let text = "";
    switch (this.#requestInternal.renderBlockingBehavior()) {
      case Network.RenderBlockingBehavior.Blocking:
        text = i18nString6(UIStrings6.blocking);
        break;
      case Network.RenderBlockingBehavior.InBodyParserBlocking:
        text = i18nString6(UIStrings6.inBodyParserBlocking);
        break;
      case Network.RenderBlockingBehavior.NonBlocking:
        text = i18nString6(UIStrings6.nonBlocking);
        break;
      case Network.RenderBlockingBehavior.NonBlockingDynamic:
        text = i18nString6(UIStrings6.nonBlockingDynamic);
        break;
      case Network.RenderBlockingBehavior.PotentiallyBlocking:
        text = i18nString6(UIStrings6.potentiallyBlocking);
        break;
    }
    CELL_VIEW({ text }, void 0, cell);
  }
  #getLinkifierMetric() {
    if (this.#requestInternal.resourceType().isStyleSheet()) {
      return Host3.UserMetrics.Action.StyleSheetInitiatorLinkClicked;
    }
    return void 0;
  }
  #renderInitiatorCell(cell) {
    const request = this.#requestInternal;
    const initiator = Logs2.NetworkLog.NetworkLog.instance().initiatorInfoForRequest(request);
    const input = { text: request.timing?.pushStart ? i18nString6(UIStrings6.push) : "" };
    switch (initiator.type) {
      case SDK5.NetworkRequest.InitiatorType.PARSER: {
        input.link = {
          kind: "url",
          url: initiator.url,
          options: {
            lineNumber: initiator.lineNumber,
            columnNumber: initiator.columnNumber,
            userMetric: this.#getLinkifierMetric()
          }
        };
        input.subtitle = i18nString6(UIStrings6.parser);
        break;
      }
      case SDK5.NetworkRequest.InitiatorType.REDIRECT: {
        input.title = initiator.url;
        const redirectSource = request.redirectSource();
        console.assert(redirectSource !== null);
        if (this.parentView().nodeForRequest(redirectSource)) {
          input.link = {
            kind: "reveal",
            text: Platform3.StringUtilities.trimMiddle(
              Bindings.ResourceUtils.displayNameForURL(redirectSource.url()),
              UI6.UIUtils.MaxLengthForDisplayedURLs
            ),
            jslogContext: "redirect-source-request",
            onClick: () => void Common5.Revealer.reveal(redirectSource)
          };
        } else {
          input.link = { kind: "url", url: redirectSource.url(), options: { jslogContext: "redirect-source-request-url" } };
        }
        input.subtitle = i18nString6(UIStrings6.redirect);
        break;
      }
      case SDK5.NetworkRequest.InitiatorType.SCRIPT: {
        input.link = {
          kind: "script-location",
          linkifier: this.parentView().linkifier(),
          target: SDK5.NetworkManager.NetworkManager.forRequest(request)?.target() || null,
          stackTrace: initiator.stack?.callFrames.length ? initiator.stack : null,
          scriptId: initiator.scriptId,
          url: initiator.url,
          lineNumber: initiator.lineNumber,
          columnNumber: initiator.columnNumber
        };
        input.subtitle = this.#isConsoleOriginated() ? i18nString6(UIStrings6.console) : i18nString6(UIStrings6.script);
        input.scriptInitiated = true;
        break;
      }
      case SDK5.NetworkRequest.InitiatorType.PRELOAD: {
        input.title = i18nString6(UIStrings6.preload);
        input.dimmed = true;
        input.text += i18nString6(UIStrings6.preload);
        break;
      }
      case SDK5.NetworkRequest.InitiatorType.SIGNED_EXCHANGE: {
        input.link = { kind: "url", url: initiator.url };
        input.subtitle = i18nString6(UIStrings6.signedexchange);
        break;
      }
      case SDK5.NetworkRequest.InitiatorType.PREFLIGHT: {
        input.text += i18nString6(UIStrings6.preflight);
        const initiatorRequest = initiator.initiatorRequest;
        if (initiatorRequest) {
          input.link = {
            kind: "reveal",
            iconName: "arrow-up-down-circle",
            title: i18nString6(UIStrings6.selectTheRequestThatTriggered),
            className: "trailing-link-icon",
            jslogContext: "initator-request",
            onClick: () => void Common5.Revealer.reveal(initiatorRequest)
          };
        }
        break;
      }
      default: {
        const initiatorText = request.fromEarlyHints() ? i18nString6(UIStrings6.earlyHints) : i18nString6(UIStrings6.otherC);
        input.title = initiatorText;
        input.dimmed = true;
        input.text += initiatorText;
      }
    }
    CELL_VIEW(input, void 0, cell);
  }
  #renderAddressSpaceCell(cell, ipAddressSpace) {
    const text = ipAddressSpace !== Network.IPAddressSpace.Unknown ? ipAddressSpace : "";
    CELL_VIEW({ text }, void 0, cell);
  }
  #renderSizeCell(cell) {
    const resourceSize = i18n11.ByteUtilities.formatBytesToKb(this.#requestInternal.resourceSize);
    const input = { text: "", subtitle: resourceSize };
    if (this.#requestInternal.cachedInMemory()) {
      input.text = i18nString6(UIStrings6.memoryCache);
      input.title = i18nString6(UIStrings6.servedFromMemoryCacheResource, { PH1: resourceSize });
      input.dimmed = true;
    } else if (this.#requestInternal.hasMatchingServiceWorkerRouter()) {
      const ruleIdMatched = this.#requestInternal.serviceWorkerRouterInfo?.ruleIdMatched;
      const matchedSourceType = this.#requestInternal.serviceWorkerRouterInfo?.matchedSourceType;
      input.text = i18n11.i18n.lockedString("(ServiceWorker router)");
      if (matchedSourceType === Network.ServiceWorkerRouterSource.Network) {
        const transferSize = i18n11.ByteUtilities.formatBytesToKb(this.#requestInternal.transferSize);
        input.title = i18nString6(
          UIStrings6.matchedToServiceWorkerRouterWithNetworkSource,
          { PH1: ruleIdMatched, PH2: transferSize, PH3: resourceSize }
        );
      } else {
        input.title = i18nString6(UIStrings6.matchedToServiceWorkerRouter, { PH1: ruleIdMatched, PH2: resourceSize });
      }
      input.dimmed = true;
    } else if (this.#requestInternal.fetchedViaServiceWorker) {
      input.text = i18nString6(UIStrings6.serviceWorker);
      input.title = i18nString6(UIStrings6.servedFromServiceWorkerResource, { PH1: resourceSize });
      input.dimmed = true;
    } else if (this.#requestInternal.serviceWorkerRouterInfo) {
      const transferSize = i18n11.ByteUtilities.formatBytesToKb(this.#requestInternal.transferSize);
      input.text = transferSize;
      input.title = i18nString6(UIStrings6.servedFromNetworkMissingServiceWorkerRoute, { PH1: transferSize, PH2: resourceSize });
    } else if (this.#requestInternal.redirectSourceSignedExchangeInfoHasNoErrors()) {
      input.text = i18n11.i18n.lockedString("(signed-exchange)");
      input.title = i18nString6(UIStrings6.servedFromSignedHttpExchange, { PH1: resourceSize });
      input.dimmed = true;
    } else if (this.#requestInternal.fromPrefetchCache()) {
      input.text = i18nString6(UIStrings6.prefetchCache);
      input.title = i18nString6(UIStrings6.servedFromPrefetchCacheResource, { PH1: resourceSize });
      input.dimmed = true;
    } else if (this.#requestInternal.cached()) {
      input.text = i18nString6(UIStrings6.diskCache);
      input.title = i18nString6(UIStrings6.servedFromDiskCacheResourceSizeS, { PH1: resourceSize });
      input.dimmed = true;
    } else {
      const transferSize = i18n11.ByteUtilities.formatBytesToKb(this.#requestInternal.transferSize);
      input.text = transferSize;
      input.title = i18nString6(UIStrings6.servedFromNetwork, { PH1: transferSize, PH2: resourceSize });
    }
    CELL_VIEW(input, void 0, cell);
  }
  #renderTimeCell(cell) {
    const input = { text: "" };
    const throttlingConditions = this.throttlingConditions();
    if (throttlingConditions?.urlPattern) {
      const throttlingConditionsTitle = typeof throttlingConditions.conditions.title === "string" ? throttlingConditions.conditions.title : throttlingConditions.conditions.title();
      input.throttling = {
        title: i18nString6(UIStrings6.wasThrottled, { PH1: throttlingConditionsTitle }),
        onClick: () => void Common5.Revealer.reveal(throttlingConditions)
      };
    }
    if (this.#requestInternal.duration > 0) {
      input.text = i18n11.TimeUtilities.secondsToString(this.#requestInternal.duration);
      input.title = input.text;
      input.subtitle = i18n11.TimeUtilities.secondsToString(this.#requestInternal.latency);
      input.subtitleTitle = i18nString6(UIStrings6.timeSubtitleTooltipText);
    } else if (this.#requestInternal.preserved) {
      input.text = i18nString6(UIStrings6.unknown);
      input.title = i18nString6(UIStrings6.unknownExplanation);
    } else {
      input.text = i18nString6(UIStrings6.pending);
      input.title = input.text;
      input.dimmed = true;
    }
    CELL_VIEW(input, void 0, cell);
  }
  #renderExecutionContextCell(cell) {
    const contextDescription = _NetworkRequestNode.getExecutionContextDescription(this.#requestInternal);
    this.#renderTextCell(cell, contextDescription);
  }
};
var NetworkGroupNode = class extends NetworkNode {
  createCells(element) {
    super.createCells(element);
    const dataGrid = this.dataGrid;
    const primaryColumn = firstPrimaryColumn(dataGrid) ?? dataGrid.visibleColumnsArray[0];
    const localizedTitle = `${primaryColumn.title}`;
    const localizedLevel = i18nString6(UIStrings6.level);
    this.nodeAccessibleText = `${localizedLevel} ${localizedTitle}: ${this.cellAccessibleTextMap.get(primaryColumn.id)}`;
  }
  renderCell(c, columnId) {
    const dataGrid = this.dataGrid;
    const primaryColumn = firstPrimaryColumn(dataGrid) ?? dataGrid.visibleColumnsArray[0];
    if (primaryColumn.id === columnId) {
      const cell = c;
      CELL_VIEW({ text: "", disclosure: { leftPadding: this.leftPadding } }, void 0, cell);
      this.setCellAccessibleName(cell.textContent || "", cell, columnId);
    }
  }
  select(suppressSelectedEvent) {
    super.select(suppressSelectedEvent);
    const firstChildNode = this.traverseNextNode(false, void 0, true);
    const request = firstChildNode?.request();
    if (request) {
      this.parentView().dispatchEventToListeners("RequestSelected" /* RequestSelected */, request);
    }
  }
};

// ../../front_end/panels/network/NetworkItemView.ts
var NetworkItemView_exports = {};
__export(NetworkItemView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW21,
  NetworkItemView: () => NetworkItemView
});
import "../../ui/kit/kit.js";
import "../../ui/legacy/legacy.js";
import * as Common22 from "../../core/common/common.js";
import * as i18n49 from "../../core/i18n/i18n.js";
import * as Platform14 from "../../core/platform/platform.js";
import * as SDK17 from "../../core/sdk/sdk.js";
import * as NetworkForward6 from "./forward/forward.js";
import * as Buttons11 from "../../ui/components/buttons/buttons.js";
import * as UI24 from "../../ui/legacy/legacy.js";
import { Directives as Directives16, html as html23, nothing as nothing15, render as render22 } from "../../ui/lit/lit.js";
import * as VisualLogging20 from "../../ui/visual_logging/visual_logging.js";
import * as NetworkComponents2 from "./components/components.js";

// gen/front_end/panels/network/networkItemView.css.js
var networkItemView_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .network-item-view {
    display: flex;
    background: var(--sys-color-cdt-base-container);
  }

  .network-item-split-pane {
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }

  .network-item-split-pane-header {
    flex: none;
    height: var(--sys-size-11);
    line-height: var(--sys-size-11);
    padding: 0 var(--sys-size-5);
    font-size: var(--sys-typescale-body4-size);
    font-weight: var(--ref-typeface-weight-medium);
    color: var(--sys-color-on-surface-subtle);
    background-color: var(--app-color-toolbar-background);
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .network-item-split-pane-body {
    min-width: 0;
    min-height: 0;
    position: relative;
    overflow: hidden;
  }
}

/*# sourceURL=${import.meta.resolve("./networkItemView.css")} */`;

// ../../front_end/panels/network/RequestCookiesView.ts
var RequestCookiesView_exports = {};
__export(RequestCookiesView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW6,
  RequestCookiesView: () => RequestCookiesView
});
import * as Common6 from "../../core/common/common.js";
import * as i18n13 from "../../core/i18n/i18n.js";
import * as SDK6 from "../../core/sdk/sdk.js";
import * as uiI18n2 from "../../ui/i18n/i18n.js";
import * as CookieTable from "../../ui/legacy/components/cookie_table/cookie_table.js";
import * as UI7 from "../../ui/legacy/legacy.js";
import * as Lit from "../../ui/lit/lit.js";
import * as VisualLogging7 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/network/requestCookiesView.css.js
var requestCookiesView_css_default = `/*
 * Copyright 2014 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .request-cookies-view {
    overflow: auto;
    padding: var(--sys-size-6);
    height: 100%;
    background-color: var(--sys-color-cdt-base-container);
  }

  .request-cookies-view .request-cookies-title {
    font-size: var(--sys-typescale-body4-size);
    font-weight: bold;
    margin-right: var(--sys-size-12);
    color: var(--sys-color-on-surface);
    vertical-align: middle;
  }

  .request-cookies-view devtools-checkbox {
    font-size: var(--sys-typescale-body4-size);
    vertical-align: middle;
  }

  .request-cookies-view .cookie-line {
    margin-top: var(--sys-size-4);
    display: flex;
  }

  .request-cookies-view .cookies-panel-item {
    margin-top: var(--sys-size-4);
    margin-bottom: var(--sys-size-8);
    flex: none;
  }
}

/*# sourceURL=${import.meta.resolve("./requestCookiesView.css")} */`;

// ../../front_end/panels/network/RequestCookiesView.ts
var { render: render7, html: html7 } = Lit;
var { widget: widget3 } = UI7.Widget;
var UIStrings7 = {
  /**
   * @description Text in Request Cookies View of the Network panel
   */
  thisRequestHasNoCookies: "This request has no cookies",
  /**
   * @description Title for a table which shows all of the cookies associated with a selected network
   * request, in the Network panel. Noun phrase.
   */
  requestCookies: "Request cookies",
  /**
   * @description Tooltip to explain what request cookies are
   */
  cookiesThatWereSentToTheServerIn: "Cookies that were sent to the server in the 'cookie' header of the request",
  /**
   * @description Label for showing request cookies that were not actually sent
   */
  showFilteredOutRequestCookies: "Show filtered-out request cookies",
  /**
   * @description Text in Request Headers View of the Network Panel
   */
  noRequestCookiesWereSent: "No request cookies were sent",
  /**
   * @description Text in Request Cookies View of the Network panel
   */
  responseCookies: "Response cookies",
  /**
   * @description Tooltip to explain what response cookies are
   */
  cookiesThatWereReceivedFromThe: "Cookies that were received from the server in the '`set-cookie`' header of the response",
  /**
   * @description Label for response cookies with invalid syntax
   */
  malformedResponseCookies: "Malformed response cookies",
  /**
   * @description Tooltip to explain what malformed response cookies are. Malformed cookies are
   * cookies that did not match the expected format and could not be interpreted, and are invalid.
   */
  cookiesThatWereReceivedFromTheServer: "Cookies that were received from the server in the '`set-cookie`' header of the response but were malformed",
  /**
   * @description Informational text to explain that there were other cookies
   * that were not used and not shown in the list.
   * @example {Learn more} PH1
   *
   */
  siteHasCookieInOtherPartition: "This site has cookies in another partition, that weren\u2019t sent with this request. {PH1}",
  /**
   * @description Title of a link to the developer documentation.
   */
  learnMore: "Learn more"
};
var str_7 = i18n13.i18n.registerUIStrings("panels/network/RequestCookiesView.ts", UIStrings7);
var i18nString7 = i18n13.i18n.getLocalizedString.bind(void 0, str_7);
var DEFAULT_VIEW6 = (input, _output, target) => {
  render7(
    html7`
    <style>${requestCookiesView_css_default}</style>
    <div class="request-cookies-view">
      ${input.gotCookies ? Lit.nothing : widget3(UI7.EmptyWidget.EmptyWidget, {
      header: i18nString7(UIStrings7.thisRequestHasNoCookies)
    })}

      <div class=${input.requestCookies.cookies.length || input.hasBlockedCookies ? "" : "hidden"}>
        <span class="request-cookies-title" title=${i18nString7(UIStrings7.cookiesThatWereSentToTheServerIn)}>
          ${i18nString7(UIStrings7.requestCookies)}
        </span>
        <devtools-checkbox
          @change=${(e) => input.onShowFilteredOutCookiesChange(e.target.checked)}
          .checked=${input.showFilteredOutCookies}>
          ${i18nString7(UIStrings7.showFilteredOutRequestCookies)}
        </devtools-checkbox>
      </div>

      <div class="cookies-panel-item ${!input.requestCookies.cookies.length && input.hasBlockedCookies ? "" : "hidden"}">
        ${i18nString7(UIStrings7.noRequestCookiesWereSent)}
      </div>

      ${input.requestCookies.cookies.length > 0 ? html7`
        <devtools-widget ${widget3(CookieTable.CookiesTable.CookiesTable, {
      cookiesData: input.requestCookies,
      inline: true
    })} class="cookie-table cookies-panel-item"></devtools-widget>
      ` : Lit.nothing}

      <div class="cookies-panel-item site-has-cookies-in-other-partition ${input.siteHasCookieInOtherPartition ? "" : "hidden"}">
        ${uiI18n2.getFormatLocalizedStringTemplate(str_7, UIStrings7.siteHasCookieInOtherPartition, {
      PH1: html7`<devtools-link href="https://developer.chrome.com/en/docs/privacy-sandbox/chips/" .jslogContext=${"learn-more"}>${i18nString7(UIStrings7.learnMore)}</devtools-link>`
    })}
      </div>

      <div class="request-cookies-title ${input.responseCookies.cookies.length ? "" : "hidden"}"
        title=${i18nString7(UIStrings7.cookiesThatWereReceivedFromThe)}>
          ${i18nString7(UIStrings7.responseCookies)}
      </div>

      ${input.responseCookies.cookies.length ? html7`
        <devtools-widget ${widget3(CookieTable.CookiesTable.CookiesTable, {
      cookiesData: input.responseCookies,
      inline: true
    })} class="cookie-table cookies-panel-item"></devtools-widget>
      ` : Lit.nothing}

      <div class="request-cookies-title ${input.malformedResponseCookies.length ? "" : "hidden"}" title=${i18nString7(UIStrings7.cookiesThatWereReceivedFromTheServer)}>
        ${i18nString7(UIStrings7.malformedResponseCookies)}
      </div>

      <div class=${input.malformedResponseCookies.length ? "" : "hidden"}>
        ${input.malformedResponseCookies.map((malformedCookie) => html7`
          <span class="cookie-line source-code" title=${getMalformedCookieTooltip(malformedCookie)}>
            <devtools-icon class="cookie-warning-icon small" .name=${"cross-circle-filled"}></devtools-icon>
            ${malformedCookie.cookieLine}
          </span>
        `)}
      </div>
    </div>
  `,
    target,
    { container: { attributes: { jslog: `${VisualLogging7.pane("cookies").track({ resize: true })}` } } }
  );
};
function getMalformedCookieTooltip(malformedCookie) {
  if (malformedCookie.blockedReasons.includes(Network.SetCookieBlockedReason.NameValuePairExceedsMaxSize)) {
    return SDK6.NetworkRequest.setCookieBlockedReasonToUiString(
      Network.SetCookieBlockedReason.NameValuePairExceedsMaxSize
    );
  }
  return SDK6.NetworkRequest.setCookieBlockedReasonToUiString(Network.SetCookieBlockedReason.SyntaxError);
}
var RequestCookiesView = class extends UI7.Widget.Widget {
  #request;
  #showFilteredOutCookiesSetting;
  #view;
  constructor(request, view = DEFAULT_VIEW6) {
    super(request instanceof HTMLElement ? request : void 0);
    if (request && !(request instanceof HTMLElement)) {
      this.#request = request;
    }
    this.#showFilteredOutCookiesSetting = Common6.Settings.Settings.instance().createSetting(
      "show-filtered-out-request-cookies",
      /* defaultValue */
      false
    );
    this.#view = view;
  }
  get request() {
    return this.#request;
  }
  set request(request) {
    if (this.#request === request) {
      return;
    }
    if (this.isShowing()) {
      this.#request?.removeEventListener(SDK6.NetworkRequest.Events.REQUEST_HEADERS_CHANGED, this.requestUpdate, this);
      this.#request?.removeEventListener(SDK6.NetworkRequest.Events.RESPONSE_HEADERS_CHANGED, this.requestUpdate, this);
      request.addEventListener(SDK6.NetworkRequest.Events.REQUEST_HEADERS_CHANGED, this.requestUpdate, this);
      request.addEventListener(SDK6.NetworkRequest.Events.RESPONSE_HEADERS_CHANGED, this.requestUpdate, this);
    }
    this.#request = request;
    if (this.isShowing()) {
      this.requestUpdate();
    }
  }
  #getRequestCookies() {
    const requestCookieToBlockedReasons = /* @__PURE__ */ new Map();
    const requestCookieToExemptionReason = /* @__PURE__ */ new Map();
    const requestCookies = this.request.includedRequestCookies().map((includedRequestCookie) => includedRequestCookie.cookie);
    if (this.#showFilteredOutCookiesSetting.get()) {
      for (const blockedCookie of this.request.blockedRequestCookies()) {
        requestCookieToBlockedReasons.set(blockedCookie.cookie, blockedCookie.blockedReasons.map((blockedReason) => {
          return {
            attribute: SDK6.NetworkRequest.cookieBlockedReasonToAttribute(blockedReason),
            uiString: SDK6.NetworkRequest.cookieBlockedReasonToUiString(blockedReason)
          };
        }));
        requestCookies.push(blockedCookie.cookie);
      }
    }
    for (const includedCookie of this.request.includedRequestCookies()) {
      if (includedCookie.exemptionReason) {
        requestCookieToExemptionReason.set(includedCookie.cookie, {
          uiString: SDK6.NetworkRequest.cookieExemptionReasonToUiString(includedCookie.exemptionReason)
        });
      }
    }
    return { requestCookies, requestCookieToBlockedReasons, requestCookieToExemptionReason };
  }
  #getResponseCookies() {
    let responseCookies = [];
    const responseCookieToBlockedReasons = /* @__PURE__ */ new Map();
    const responseCookieToExemptionReason = /* @__PURE__ */ new Map();
    const malformedResponseCookies = [];
    if (this.request.responseCookies.length) {
      responseCookies = this.request.nonBlockedResponseCookies();
      for (const blockedCookie of this.request.blockedResponseCookies()) {
        const parsedCookies = SDK6.CookieParser.CookieParser.parseSetCookie(blockedCookie.cookieLine);
        if (parsedCookies && !parsedCookies.length || blockedCookie.blockedReasons.includes(Network.SetCookieBlockedReason.SyntaxError) || blockedCookie.blockedReasons.includes(
          Network.SetCookieBlockedReason.NameValuePairExceedsMaxSize
        )) {
          malformedResponseCookies.push(blockedCookie);
          continue;
        }
        let cookie = blockedCookie.cookie;
        if (!cookie && parsedCookies) {
          cookie = parsedCookies[0];
        }
        if (cookie) {
          responseCookieToBlockedReasons.set(cookie, blockedCookie.blockedReasons.map((blockedReason) => {
            return {
              attribute: SDK6.NetworkRequest.setCookieBlockedReasonToAttribute(blockedReason),
              uiString: SDK6.NetworkRequest.setCookieBlockedReasonToUiString(blockedReason)
            };
          }));
          responseCookies.push(cookie);
        }
      }
      for (const exemptedCookie of this.request.exemptedResponseCookies()) {
        const matchedResponseCookie = responseCookies.find((responseCookie) => exemptedCookie.cookieLine === responseCookie.getCookieLine());
        if (matchedResponseCookie) {
          responseCookieToExemptionReason.set(matchedResponseCookie, {
            uiString: SDK6.NetworkRequest.cookieExemptionReasonToUiString(exemptedCookie.exemptionReason)
          });
        }
      }
    }
    return { responseCookies, responseCookieToBlockedReasons, responseCookieToExemptionReason, malformedResponseCookies };
  }
  performUpdate() {
    if (this.isHidden() || !this.#request) {
      return;
    }
    const { requestCookies, requestCookieToBlockedReasons, requestCookieToExemptionReason } = this.#getRequestCookies();
    const { responseCookies, responseCookieToBlockedReasons, responseCookieToExemptionReason, malformedResponseCookies } = this.#getResponseCookies();
    const input = {
      gotCookies: this.request.hasRequestCookies() || this.request.responseCookies.length > 0,
      requestCookies: {
        cookies: requestCookies,
        cookieToBlockedReasons: requestCookieToBlockedReasons,
        cookieToExemptionReason: requestCookieToExemptionReason
      },
      responseCookies: {
        cookies: responseCookies,
        cookieToBlockedReasons: responseCookieToBlockedReasons,
        cookieToExemptionReason: responseCookieToExemptionReason
      },
      malformedResponseCookies,
      showFilteredOutCookies: this.#showFilteredOutCookiesSetting.get(),
      onShowFilteredOutCookiesChange: (checked) => {
        this.#showFilteredOutCookiesSetting.set(checked);
        this.requestUpdate();
      },
      siteHasCookieInOtherPartition: this.request.siteHasCookieInOtherPartition(),
      hasBlockedCookies: this.request.blockedRequestCookies().length > 0
    };
    this.#view(input, void 0, this.contentElement);
  }
  wasShown() {
    super.wasShown();
    this.#request?.addEventListener(SDK6.NetworkRequest.Events.REQUEST_HEADERS_CHANGED, this.requestUpdate, this);
    this.#request?.addEventListener(SDK6.NetworkRequest.Events.RESPONSE_HEADERS_CHANGED, this.requestUpdate, this);
    this.requestUpdate();
  }
  willHide() {
    super.willHide();
    this.#request?.removeEventListener(SDK6.NetworkRequest.Events.REQUEST_HEADERS_CHANGED, this.requestUpdate, this);
    this.#request?.removeEventListener(SDK6.NetworkRequest.Events.RESPONSE_HEADERS_CHANGED, this.requestUpdate, this);
  }
};

// ../../front_end/panels/network/RequestHeadersView.ts
var RequestHeadersView_exports = {};
__export(RequestHeadersView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW14,
  GENERAL_HEADERS_ONLY_VIEW: () => GENERAL_HEADERS_ONLY_VIEW,
  RequestHeadersView: () => RequestHeadersView,
  renderCategory: () => renderCategory,
  renderGeneralRows: () => renderGeneralRows,
  renderGeneralSection: () => renderGeneralSection
});
import "../../ui/kit/kit.js";
import * as Common14 from "../../core/common/common.js";
import * as Host7 from "../../core/host/host.js";
import * as i18n33 from "../../core/i18n/i18n.js";
import * as Platform9 from "../../core/platform/platform.js";
import * as Root2 from "../../core/root/root.js";
import * as SDK13 from "../../core/sdk/sdk.js";
import * as Persistence2 from "../../models/persistence/persistence.js";
import * as Workspace3 from "../../models/workspace/workspace.js";
import * as NetworkForward5 from "./forward/forward.js";
import * as Buttons8 from "../../ui/components/buttons/buttons.js";
import * as UI17 from "../../ui/legacy/legacy.js";
import * as Lit3 from "../../ui/lit/lit.js";
import * as VisualLogging13 from "../../ui/visual_logging/visual_logging.js";
import * as Sources2 from "../sources/sources.js";
import * as NetworkComponents from "./components/components.js";

// gen/front_end/panels/network/components/RequestHeadersView.css.js
var RequestHeadersView_css_default = `/*
 * Copyright 2022 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .header {
    background-color: var(--sys-color-surface1);
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
    border-top: var(--sys-size-1) solid var(--sys-color-divider);
    line-height: var(--sys-typescale-body1-line-height);
    padding: 0 var(--sys-size-3);
  }

  .header::marker {
    font-size: var(--sys-typescale-body5-size);
    line-height: 1;
  }

  .header:focus {
    background-color: var(--sys-color-state-header-hover);
  }

  .header:focus-visible {
    outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
    outline-offset: calc(-1 * var(--sys-size-2));
  }

  details[open] .header-count {
    display: none;
  }

  details .hide-when-closed {
    display: none;
  }

  details[open] .hide-when-closed {
    display: revert;
  }

  details[open] .header-grid-container > .hide-when-closed {
    display: flex;
    align-items: center;
  }

  details summary input {
    vertical-align: middle;
  }

  .row {
    display: flex;
    align-items: baseline;
    line-height: var(--sys-typescale-body3-line-height);
    padding-left: var(--sys-size-5);
    gap: var(--sys-size-6);
    user-select: text;
    margin: var(--sys-size-3) 0;
  }

  div.raw-headers-row {
    display: block;
  }

  .row:first-of-type {
    margin-top: var(--sys-size-5);
  }

  .row:last-child {
    margin-bottom: var(--sys-size-5);
  }

  .header-name {
    color: var(--sys-color-on-surface-subtle);
    font: var(--sys-typescale-body5-medium);
    line-height: inherit;
    width: 30%;
    min-width: var(--sys-size-23);
    max-width: var(--sys-size-28);
    flex-shrink: 0;
    text-transform: capitalize;
  }

  .header-value {
    word-break: break-all;
    display: flex;
    align-items: center;
    gap: var(--sys-size-2);
    font-family: var(--monospace-font-family);
    font-size: var(--monospace-font-size);
  }

  .header-name,
  .header-value {
    &::selection {
      color: var(--sys-color-on-tonal-container);
      background-color: var(--sys-color-tonal-container);
    }
  }

  .green-circle::before,
  .red-circle::before,
  .yellow-circle::before {
    content: '';
    display: inline-block;
    width: var(--sys-size-6);
    height: var(--sys-size-6);
    border-radius: var(--sys-size-4);
    vertical-align: text-top;
    margin-right: var(--sys-size-2);
  }

  .green-circle::before {
    background-color: var(--sys-color-green-bright);
  }

  .red-circle::before {
    background-color: var(--sys-color-error-bright);
  }

  .yellow-circle::before {
    background-color: var(--issue-color-yellow);
  }

  .status-with-comment {
    color: var(--sys-color-token-subtle);
  }

  .early-hints-warning {
    display: flex;
    align-items: center;
    gap: var(--sys-size-4);
    margin: var(--sys-size-3);
    padding: var(--sys-size-5);
    border-radius: var(--sys-shape-corner-medium-small);
    color: var(--sys-color-on-yellow-container);
    background-color: var(--sys-color-yellow-container);
    font: var(--sys-typescale-body4-regular);
  }

  .raw-headers {
    font-family: var(--source-code-font-family);
    font-size: var(--source-code-font-size);
    white-space: pre-wrap;
    word-break: break-all;
  }

  .link,
  .devtools-link {
    color: var(--sys-color-primary);
    text-decoration: underline;
    cursor: pointer;
    outline-offset: var(--sys-size-2);
  }

  .inline-icon {
    vertical-align: sub;
  }

  .header-grid-container {
    display: inline-grid;
    grid-template-columns: var(--sys-size-23) var(--sys-size-17) 1fr;
    gap: var(--sys-size-3);
    align-items: center;
    /* Make this fit into the same line as the summary marker */
    width: calc(100% - var(--sys-size-8));
  }

  .header-grid-container div:last-child {
    text-align: right;
    white-space: nowrap;
  }

  .header .devtools-link {
    color: var(--sys-color-on-surface);
  }

  devtools-link {
    position: relative;
  }

  devtools-link .inline-icon {
    padding-right: var(--sys-size-3);
    vertical-align: middle;
  }

  .purple.dot::before {
    background-color: var(--sys-color-purple-bright);
    content: var(--image-file-empty);
    width: var(--sys-size-4);
    height: var(--sys-size-4);
    border-radius: var(--sys-shape-corner-full);
    outline: var(--sys-size-1) solid var(--icon-gap-toolbar);
    left: var(--sys-size-5);
    position: absolute;
    top: var(--sys-size-6);
    z-index: 1;
  }

  summary label {
    display: inline-flex;
    align-items: center;
    vertical-align: middle;
    gap: var(--sys-size-3);
  }

  .backend-link-button {
    margin-left: var(--sys-size-4);
    vertical-align: middle;
  }
}

/*# sourceURL=${import.meta.resolve("./RequestHeadersView.css")} */`;

// ../../front_end/panels/network/NetworkPanel.ts
var NetworkPanel_exports = {};
__export(NetworkPanel_exports, {
  ActionDelegate: () => ActionDelegate2,
  BackendLinking: () => BackendLinking2,
  DEFAULT_VIEW: () => DEFAULT_VIEW12,
  FilmStripRecorder: () => FilmStripRecorder,
  NetworkLogWithFilterRevealer: () => NetworkLogWithFilterRevealer,
  NetworkPanel: () => NetworkPanel,
  NetworkThrottlingRevealer: () => NetworkThrottlingRevealer,
  RequestIdRevealer: () => RequestIdRevealer,
  RequestLocationRevealer: () => RequestLocationRevealer,
  RequestRevealer: () => RequestRevealer,
  SearchNetworkView: () => SearchNetworkView
});
import "../../ui/legacy/legacy.js";
import * as Common13 from "../../core/common/common.js";
import * as Host6 from "../../core/host/host.js";
import * as i18n29 from "../../core/i18n/i18n.js";
import * as Platform8 from "../../core/platform/platform.js";
import * as Root from "../../core/root/root.js";
import * as SDK12 from "../../core/sdk/sdk.js";
import * as Logs6 from "../../models/logs/logs.js";
import * as NetworkTimeCalculator5 from "../../models/network_time_calculator/network_time_calculator.js";
import * as Trace2 from "../../models/trace/trace.js";
import * as Workspace2 from "../../models/workspace/workspace.js";
import * as NetworkForward4 from "./forward/forward.js";
import * as Tracing2 from "../../services/tracing/tracing.js";
import * as Buttons6 from "../../ui/components/buttons/buttons.js";
import * as PerfUI5 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as UI15 from "../../ui/legacy/legacy.js";
import { Directives as Directives11, html as html13, nothing as nothing9, render as render13 } from "../../ui/lit/lit.js";
import * as Settings12 from "../../ui/settings/settings.js";
import * as VisualLogging12 from "../../ui/visual_logging/visual_logging.js";
import * as MobileThrottling3 from "../mobile_throttling/mobile_throttling.js";
import * as Search from "../search/search.js";

// ../../front_end/panels/network/NetworkLogView.ts
var NetworkLogView_exports = {};
__export(NetworkLogView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW11,
  HTTPSchemas: () => HTTPSchemas,
  MORE_FILTERS_DEFAULT_VIEW: () => MORE_FILTERS_DEFAULT_VIEW,
  MoreFiltersDropDownUI: () => MoreFiltersDropDownUI,
  NetworkLogView: () => NetworkLogView,
  computeStackTraceText: () => computeStackTraceText,
  isRequestFilteredOut: () => isRequestFilteredOut,
  overrideFilter: () => overrideFilter
});
import "../../ui/components/adorners/adorners.js";
import "../../ui/kit/kit.js";
import "../../ui/legacy/legacy.js";
import * as Common12 from "../../core/common/common.js";
import * as Host5 from "../../core/host/host.js";
import * as i18n25 from "../../core/i18n/i18n.js";
import * as Platform6 from "../../core/platform/platform.js";
import * as SDK11 from "../../core/sdk/sdk.js";
import * as TextUtils2 from "../../core/text_utils/text_utils.js";
import * as Bindings3 from "../../models/bindings/bindings.js";
import * as HAR from "../../models/har/har.js";
import * as Logs5 from "../../models/logs/logs.js";
import * as NetworkTimeCalculator4 from "../../models/network_time_calculator/network_time_calculator.js";
import * as Persistence from "../../models/persistence/persistence.js";
import * as Workspace from "../../models/workspace/workspace.js";
import * as NetworkForward2 from "./forward/forward.js";
import * as Sources from "../sources/sources.js";
import * as Buttons5 from "../../ui/components/buttons/buttons.js";
import * as DataGrid4 from "../../ui/legacy/components/data_grid/data_grid.js";

// gen/front_end/ui/legacy/components/data_grid/dataGridAiButton.css.js
var dataGridAiButton_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.data-grid-data-grid-node .ai-button-container {
  display: none;
  float: right;

  devtools-floating-button {
    position: absolute;
    z-index: 999;
    /* Matches devtools-floating-button width (--sys-size-8) in floatingButton.css. */
    margin-left: calc(-1 * var(--sys-size-8));
  }
}

.data-grid-data-grid-node:hover .ai-button-container {
  display: inline-flex;
}

/*# sourceURL=${import.meta.resolve("./dataGridAiButton.css")} */`;

// ../../front_end/panels/network/NetworkLogView.ts
import * as PerfUI4 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as Components4 from "../../ui/legacy/components/utils/utils.js";
import * as UI14 from "../../ui/legacy/legacy.js";
import { Directives as Directives10, html as html12, nothing as nothing8, render as render12 } from "../../ui/lit/lit.js";
import * as Settings10 from "../../ui/settings/settings.js";
import * as VisualLogging11 from "../../ui/visual_logging/visual_logging.js";

// ../../front_end/panels/network/FetchHeaderCommenting.ts
var FetchHeaderCommenting_exports = {};
__export(FetchHeaderCommenting_exports, {
  FORBIDDEN_HEADER_RULES: () => FORBIDDEN_HEADER_RULES,
  commentForbiddenHeaders: () => commentForbiddenHeaders,
  isForbiddenHeader: () => isForbiddenHeader
});
import * as i18n15 from "../../core/i18n/i18n.js";
var UIStrings8 = {
  /**
   * @description Comment in a generated fetch command explaining why sec-* request headers are commented out.
   */
  secHeadersSetByBrowser: "All sec-* headers are set by the browser",
  /**
   * @description Comment in a generated fetch command explaining why proxy-* request headers are commented out.
   */
  proxyHeadersSetByBrowser: "All proxy-* headers are set by the browser",
  /**
   * @description Comment in a generated fetch command explaining why the Accept-Charset header is commented out.
   */
  deprecatedBrowserDoesNotSend: "Deprecated; browser doesn\u2019t send this",
  /**
   * @description Comment in a generated fetch command explaining why the Accept-Encoding header is commented out.
   */
  browserNegotiatesCompression: "Browser negotiates compression",
  /**
   * @description Comment in a generated fetch command explaining why an Access-Control-Request header is commented out.
   */
  browserSetsDuringCorsPreflight: "Browser sets during CORS preflight",
  /**
   * @description Comment in a generated fetch command explaining why a connection-related header is commented out.
   */
  browserManagesConnections: "Browser manages connections",
  /**
   * @description Comment in a generated fetch command explaining why the Content-Length header is commented out.
   */
  browserCalculatesFromBody: "Browser calculates from body",
  /**
   * @description Comment in a generated fetch command explaining why the Cookie header is commented out.
   */
  browserManagesCookieJar: "Browser manages this from the cookie jar",
  /**
   * @description Comment in a generated fetch command explaining why the Cookie2 header is commented out.
   */
  deprecatedCookieHeader: "Deprecated cookie header; browser blocks this",
  /**
   * @description Comment in a generated fetch command explaining why the Date header is commented out.
   */
  browserControlsRequestDate: "Browser controls the request date",
  /**
   * @description Comment in a generated fetch command explaining why the DNT header is commented out.
   */
  browserSetsPrivacyPreferences: "Browser sets from user privacy preferences",
  /**
   * @description Comment in a generated fetch command explaining why the Expect header is commented out.
   */
  browserManagesRequestExpectations: "Browser manages request expectations",
  /**
   * @description Comment in a generated fetch command explaining why the Host header is commented out.
   */
  browserDerivesFromUrl: "Browser will derive from URL",
  /**
   * @description Comment in a generated fetch command explaining why the Origin header is commented out.
   */
  browserSetsRequestContext: "Browser will set based on request context",
  /**
   * @description Comment in a generated fetch command explaining why the Referer header is commented out.
   */
  browserSetsReferrer: "Browser will set this from referrer option + policy",
  /**
   * @description Comment in a generated fetch command explaining why the Set-Cookie request header is commented out.
   */
  responseHeaderBlockedOnRequests: "Response header; browser blocks it on requests",
  /**
   * @description Comment in a generated fetch command explaining why the TE header is commented out.
   */
  browserManagesTransferCodings: "Browser manages transfer codings",
  /**
   * @description Comment in a generated fetch command explaining why the Trailer header is commented out.
   */
  browserManagesRequestTrailers: "Browser manages request trailers",
  /**
   * @description Comment in a generated fetch command explaining why the Transfer-Encoding header is commented out.
   */
  browserManagesTransferEncoding: "Browser manages transfer encoding",
  /**
   * @description Comment in a generated fetch command explaining why the Upgrade header is commented out.
   */
  browserManagesProtocolUpgrades: "Browser manages protocol upgrades",
  /**
   * @description Comment in a generated fetch command explaining why the Via header is commented out.
   */
  browserAndProxiesManageMetadata: "Browser and proxies manage forwarding metadata",
  /**
   * @description Comment in a generated fetch command explaining why a method override header is commented out.
   */
  browserBlocksForbiddenMethods: "Browser blocks overrides to forbidden methods"
};
var str_8 = i18n15.i18n.registerUIStrings("panels/network/FetchHeaderCommenting.ts", UIStrings8);
var i18nLazyString = i18n15.i18n.getLazilyComputedLocalizedString.bind(void 0, str_8);
var FORBIDDEN_METHOD_PATTERN = /^(?:CONNECT|TRACE|TRACK)$/i;
function containsForbiddenMethod(value) {
  return value.split(",").some((method) => FORBIDDEN_METHOD_PATTERN.test(method.trim()));
}
var FORBIDDEN_HEADER_RULES = [
  { pattern: /^sec-/i, comment: i18nLazyString(UIStrings8.secHeadersSetByBrowser), style: "prefix" },
  { pattern: /^proxy-/i, comment: i18nLazyString(UIStrings8.proxyHeadersSetByBrowser), style: "prefix" },
  { pattern: /^accept-charset$/i, comment: i18nLazyString(UIStrings8.deprecatedBrowserDoesNotSend), style: "append" },
  { pattern: /^accept-encoding$/i, comment: i18nLazyString(UIStrings8.browserNegotiatesCompression), style: "append" },
  {
    pattern: /^access-control-request-headers$/i,
    comment: i18nLazyString(UIStrings8.browserSetsDuringCorsPreflight),
    style: "append"
  },
  {
    pattern: /^access-control-request-method$/i,
    comment: i18nLazyString(UIStrings8.browserSetsDuringCorsPreflight),
    style: "append"
  },
  { pattern: /^connection$/i, comment: i18nLazyString(UIStrings8.browserManagesConnections), style: "append" },
  { pattern: /^content-length$/i, comment: i18nLazyString(UIStrings8.browserCalculatesFromBody), style: "append" },
  { pattern: /^cookie$/i, comment: i18nLazyString(UIStrings8.browserManagesCookieJar), style: "append" },
  { pattern: /^cookie2$/i, comment: i18nLazyString(UIStrings8.deprecatedCookieHeader), style: "append" },
  { pattern: /^date$/i, comment: i18nLazyString(UIStrings8.browserControlsRequestDate), style: "append" },
  { pattern: /^dnt$/i, comment: i18nLazyString(UIStrings8.browserSetsPrivacyPreferences), style: "append" },
  { pattern: /^expect$/i, comment: i18nLazyString(UIStrings8.browserManagesRequestExpectations), style: "append" },
  { pattern: /^host$/i, comment: i18nLazyString(UIStrings8.browserDerivesFromUrl), style: "append" },
  { pattern: /^keep-alive$/i, comment: i18nLazyString(UIStrings8.browserManagesConnections), style: "append" },
  { pattern: /^origin$/i, comment: i18nLazyString(UIStrings8.browserSetsRequestContext), style: "append" },
  { pattern: /^referer$/i, comment: i18nLazyString(UIStrings8.browserSetsReferrer), style: "append" },
  { pattern: /^set-cookie$/i, comment: i18nLazyString(UIStrings8.responseHeaderBlockedOnRequests), style: "append" },
  { pattern: /^te$/i, comment: i18nLazyString(UIStrings8.browserManagesTransferCodings), style: "append" },
  { pattern: /^trailer$/i, comment: i18nLazyString(UIStrings8.browserManagesRequestTrailers), style: "append" },
  {
    pattern: /^transfer-encoding$/i,
    comment: i18nLazyString(UIStrings8.browserManagesTransferEncoding),
    style: "append"
  },
  { pattern: /^upgrade$/i, comment: i18nLazyString(UIStrings8.browserManagesProtocolUpgrades), style: "append" },
  { pattern: /^via$/i, comment: i18nLazyString(UIStrings8.browserAndProxiesManageMetadata), style: "append" },
  {
    pattern: /^x-(?:http-method(?:-override)?|method-override)$/i,
    comment: i18nLazyString(UIStrings8.browserBlocksForbiddenMethods),
    style: "append",
    isForbidden: containsForbiddenMethod
  }
];
function findForbiddenHeaderRule(name, value, rules) {
  return rules.find((rule) => rule.pattern.test(name) && (rule.isForbidden?.(value) ?? true));
}
function isForbiddenHeader(name, value, rules = FORBIDDEN_HEADER_RULES) {
  return Boolean(findForbiddenHeaderRule(name, value, rules));
}
var HEADER_LINE_RE = /^(\s*)"([^"]+)"\s*:\s*("(?:\\.|[^"\\])*")(?:,)?\s*$/;
var HEADERS_START_RE = /^\s*"headers"\s*:\s*\{\s*$/;
var BLOCK_CLOSE_RE = /^\s*\},?\s*$/;
function commentForbiddenHeaders(serializedOptions, rules = FORBIDDEN_HEADER_RULES) {
  const lines = serializedOptions.split("\n");
  const result = [];
  let Mode;
  ((Mode2) => {
    Mode2[Mode2["BEFORE_HEADERS"] = 1] = "BEFORE_HEADERS";
    Mode2[Mode2["INSIDE_HEADERS"] = 2] = "INSIDE_HEADERS";
    Mode2[Mode2["AFTER_HEADERS"] = 3] = "AFTER_HEADERS";
  })(Mode || (Mode = {}));
  let mode = 1 /* BEFORE_HEADERS */;
  let pendingPrefixRule = null;
  function resetPrefixState() {
    pendingPrefixRule = null;
  }
  for (const line of lines) {
    switch (mode) {
      case 1 /* BEFORE_HEADERS */: {
        result.push(line);
        if (HEADERS_START_RE.test(line)) {
          mode = 2 /* INSIDE_HEADERS */;
        }
        break;
      }
      case 2 /* INSIDE_HEADERS */: {
        if (BLOCK_CLOSE_RE.test(line)) {
          resetPrefixState();
          result.push(line);
          mode = 3 /* AFTER_HEADERS */;
          break;
        }
        const match = HEADER_LINE_RE.exec(line);
        if (!match) {
          resetPrefixState();
          result.push(line);
          mode = 3 /* AFTER_HEADERS */;
          break;
        }
        const indent = match[1];
        const headerName = match[2];
        const headerValue = JSON.parse(match[3]);
        const matchedRule = findForbiddenHeaderRule(headerName, headerValue, rules);
        if (!matchedRule) {
          resetPrefixState();
          result.push(line);
        } else if (matchedRule.style === "append") {
          resetPrefixState();
          result.push(`${indent}// ${line.trimStart()} // ${matchedRule.comment()}`);
        } else {
          if (pendingPrefixRule !== matchedRule) {
            pendingPrefixRule = matchedRule;
            result.push(`${indent}// ${matchedRule.comment()}`);
          }
          result.push(`${indent}// ${line.trimStart()}`);
        }
        break;
      }
      case 3 /* AFTER_HEADERS */: {
        result.push(line);
        break;
      }
    }
  }
  return result.join("\n");
}

// ../../front_end/panels/network/LinkPreloadGenerator.ts
var LinkPreloadGenerator_exports = {};
__export(LinkPreloadGenerator_exports, {
  canPreloadRequest: () => canPreloadRequest,
  generatePreloadLink: () => generatePreloadLink
});
import * as Common7 from "../../core/common/common.js";
var resourceTypeToAsAttribute = /* @__PURE__ */ new Map([
  [Common7.ResourceType.resourceTypes.Document, "document"],
  [Common7.ResourceType.resourceTypes.Stylesheet, "style"],
  [Common7.ResourceType.resourceTypes.Image, "image"],
  [Common7.ResourceType.resourceTypes.Font, "font"],
  [Common7.ResourceType.resourceTypes.Script, "script"],
  [Common7.ResourceType.resourceTypes.TextTrack, "track"],
  [Common7.ResourceType.resourceTypes.Manifest, "manifest"],
  [Common7.ResourceType.resourceTypes.Fetch, "fetch"],
  [Common7.ResourceType.resourceTypes.XHR, "fetch"],
  [Common7.ResourceType.resourceTypes.Wasm, "fetch"]
]);
function escapeHTML(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
function parsePreloadLinkOrigins(request) {
  const requestOrigin = request.parsedURL.securityOrigin();
  const documentURL = request.documentURL;
  const documentOrigin = documentURL ? Common7.ParsedURL.ParsedURL.fromString(documentURL)?.securityOrigin() ?? null : null;
  return { requestOrigin, documentOrigin };
}
function determinePreloadLinkHref(request, isSameOrigin) {
  if (isSameOrigin && request.parsedURL.isValid) {
    return request.parsedURL.path + (request.parsedURL.queryParams ? "?" + request.parsedURL.queryParams : "");
  }
  return request.url();
}
function determinePreloadLinkCrossOrigin(request, isCrossOrigin) {
  const resourceType = request.resourceType();
  const asValue = resourceTypeToAsAttribute.get(resourceType);
  const isFont = resourceType === Common7.ResourceType.resourceTypes.Font;
  const isFetch = asValue === "fetch";
  const secFetchMode = request.requestHeaderValue("sec-fetch-mode")?.toLowerCase();
  const needsCrossOrigin = isFont || isFetch || secFetchMode === "cors";
  if (!needsCrossOrigin) {
    return "";
  }
  const hasCredentials = request.includedRequestCookies().length > 0 || Boolean(request.requestHeaderValue("cookie") || request.requestHeaderValue("authorization"));
  const useCredentials = isCrossOrigin && hasCredentials;
  return useCredentials ? ' crossorigin="use-credentials"' : " crossorigin";
}
function canPreloadRequest(request) {
  return resourceTypeToAsAttribute.has(request.resourceType());
}
function generatePreloadLink(request) {
  const { requestOrigin, documentOrigin } = parsePreloadLinkOrigins(request);
  const isSameOrigin = Boolean(requestOrigin && documentOrigin && requestOrigin === documentOrigin);
  const isCrossOrigin = Boolean(requestOrigin && documentOrigin && requestOrigin !== documentOrigin);
  const url = determinePreloadLinkHref(request, isSameOrigin);
  const escapedUrl = escapeHTML(url);
  const resourceType = request.resourceType();
  const escapedMimeType = request.mimeType ? escapeHTML(request.mimeType) : "";
  const asValue = resourceTypeToAsAttribute.get(resourceType);
  const asAttr = `as="${asValue ?? "fetch"}"`;
  const crossoriginAttr = determinePreloadLinkCrossOrigin(request, isCrossOrigin);
  const typeAttr = escapedMimeType ? ` type="${escapedMimeType}"` : "";
  return `<link rel="preload" href="${escapedUrl}" ${asAttr}${typeAttr}${crossoriginAttr}>`;
}

// ../../front_end/panels/network/NetworkFrameGrouper.ts
var NetworkFrameGrouper_exports = {};
__export(NetworkFrameGrouper_exports, {
  FrameGroupNode: () => FrameGroupNode,
  NetworkFrameGrouper: () => NetworkFrameGrouper
});
import * as Common8 from "../../core/common/common.js";
import * as SDK7 from "../../core/sdk/sdk.js";
import { createIcon } from "../../ui/kit/kit.js";
import * as UI8 from "../../ui/legacy/legacy.js";
var NetworkFrameGrouper = class {
  #parentView;
  #activeGroups;
  constructor(parentView) {
    this.#parentView = parentView;
    this.#activeGroups = /* @__PURE__ */ new Map();
  }
  groupNodeForRequest(request) {
    const frame = SDK7.ResourceTreeModel.ResourceTreeModel.frameForRequest(request);
    if (!frame || frame.isOutermostFrame()) {
      return null;
    }
    let groupNode = this.#activeGroups.get(frame);
    if (groupNode) {
      return groupNode;
    }
    groupNode = new FrameGroupNode(this.#parentView, frame);
    this.#activeGroups.set(frame, groupNode);
    return groupNode;
  }
  reset() {
    this.#activeGroups.clear();
  }
};
var FrameGroupNode = class extends NetworkGroupNode {
  #frame;
  constructor(parentView, frame) {
    super(parentView);
    this.#frame = frame;
  }
  displayName() {
    return new Common8.ParsedURL.ParsedURL(this.#frame.url).domain() || this.#frame.name || "<iframe>";
  }
  renderCell(cell, columnId) {
    super.renderCell(cell, columnId);
    const columnIndex = this.dataGrid.indexOfVisibleColumn(columnId);
    if (columnIndex === 0) {
      const name = this.displayName();
      cell.appendChild(createIcon("frame", "network-frame-group-icon"));
      UI8.UIUtils.createTextChild(cell, name);
      UI8.Tooltip.Tooltip.install(cell, name);
      this.setCellAccessibleName(cell.textContent || "", cell, columnId);
    }
  }
};

// gen/front_end/panels/network/networkLogView.css.js
var networkLogView_css_default = `/*
 * Copyright 2013 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .network-log-grid.data-grid {
    border: none !important; /* stylelint-disable-line declaration-no-important */
    flex: auto;
  }

  .network-log-grid.data-grid.no-selection:focus-visible {
    border: none !important; /* stylelint-disable-line declaration-no-important */
  }

  :scope {
    overflow: hidden;
  }

  :scope.grid-focused.no-node-selected:focus-within {
    border: var(--sys-size-1) solid var(--sys-color-state-focus-ring);
  }

  .network-summary-bar {
    flex: 0 0 calc(var(--sys-size-12) - var(--sys-size-1)); /* 28px toolbar minus 1px top border */
    align-items: center;
    padding-left: var(--sys-size-4);
    background-color: var(--sys-color-cdt-base-container);
    border-top: var(--sys-size-1) solid var(--sys-color-divider);
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
    user-select: text;
  }

  devtools-toolbar.network-summary-bar {
    border-bottom: 0;
  }

  .network-summary-bar dt-icon-label {
    margin-right: var(--sys-size-4);
  }

  .network-summary-bar > * {
    flex: none;
  }

  .network-log-grid.data-grid tbody {
    background: transparent;
  }

  .network-log-grid.data-grid td {
    /* 2 * 20px (--sys-size-9) two-line base row + 1px (--sys-size-1) .icon top margin. */
    height: calc(2 * var(--sys-size-9) + var(--sys-size-1));
    border-left: var(--sys-size-1) solid var(--sys-color-divider);
    vertical-align: middle;
  }

  /* Scoped rules outrank the equally specific \\'.data-grid td:first-child\\'
     rule in dataGrid.css, so repeat it here to keep the first column flush. */
  .network-log-grid.data-grid td:first-child {
    border-left-width: 0;
  }

  .network-log-grid.data-grid .corner {
    display: none;
  }

  .network-log-grid.data-grid.small td {
    /* 20px (--sys-size-9) base row + 1px (--sys-size-1) .icon top margin. */
    height: calc(var(--sys-size-9) + var(--sys-size-1));
  }

  .network-log-grid.data-grid th {
    border-bottom: none;
  }

  .network-waterfall-header,
  .network-log-grid.data-grid thead th {
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
    border-left: var(--sys-size-1) solid var(--sys-color-divider);
  }

  .network-waterfall-header,
  .network-log-grid.data-grid thead {
    /* 32px (--sys-size-13) header height minus 1px (--sys-size-1) bottom border offset. */
    height: calc(var(--sys-size-13) - var(--sys-size-1));
    background-color: var(--sys-color-surface1);
  }

  .network-waterfall-header.small,
  .network-log-grid.data-grid.small thead {
    height: var(--sys-size-11);
  }

  .network-log-grid.data-grid select {
    appearance: none;
    border: none;
    width: 100%;
    color: inherit;
  }

  .network-log-grid.data-grid .waterfall-column {
    padding: var(--sys-size-1) 0;
  }

  .network-log-grid.data-grid .waterfall-column .sort-order-icon-container {
    right: var(--sys-size-7);
    pointer-events: none;
  }

  .network-log-grid.data-grid th.sortable:active {
    background-image: none !important; /* stylelint-disable-line declaration-no-important */
  }

  .network-cell-subtitle {
    font-weight: normal;
    color: var(--sys-color-token-subtle);
  }

  .status-column .devtools-link {
    color: inherit;
  }

  .initiator-column .text-button.devtools-link,
  .initiator-column .text-button.devtools-link:focus-visible {
    color: inherit;
    background-color: transparent;
    outline-offset: 0;
    max-height: var(--sys-size-8);
  }

  .network-error-row,
  .network-error-row .network-cell-subtitle {
    /* stylelint-disable-next-line declaration-no-important */
    color: var(--sys-color-error) !important;
  }

  .network-throttled-row,
  .network-warning-row,
  .network-warning-row .network-cell-subtitle {
    color: var(--sys-color-yellow);
  }

  .network-log-grid.data-grid tr.selected.network-error-row,
  .network-log-grid.data-grid tr.selected.network-error-row .network-cell-subtitle,
  .network-log-grid.data-grid tr.selected.network-error-row .network-dim-cell {
    color: var(--sys-color-error);
  }

  .network-log-grid.data-grid tr.selected.network-warning-row,
  .network-log-grid.data-grid tr.selected.network-warning-row .network-cell-subtitle,
  .network-log-grid.data-grid tr.selected.network-warning-row .network-dim-cell {
    color: var(--sys-color-yellow);
  }

  .network-log-grid.data-grid:focus-within tr.selected.network-error-row,
  .network-log-grid.data-grid:focus-within tr.selected.network-error-row .devtools-link,
  .network-log-grid.data-grid:focus-within tr.selected.network-error-row .network-cell-subtitle,
  .network-log-grid.data-grid:focus-within tr.selected.network-error-row .network-dim-cell {
    color: var(--sys-color-error);
  }

  .network-log-grid.data-grid:focus-within tr.selected.network-warning-row,
  .network-log-grid.data-grid:focus-within tr.selected.network-warning-row .devtools-link,
  .network-log-grid.data-grid:focus-within tr.selected.network-warning-row .network-cell-subtitle,
  .network-log-grid.data-grid:focus-within tr.selected.network-warning-row .network-dim-cell {
    color: var(--sys-color-yellow);
  }

  .network-log-grid.data-grid tr.selected,
  .network-log-grid.data-grid tr.selected .network-cell-subtitle,
  .network-log-grid.data-grid tr.selected .network-dim-cell {
    color: inherit;
  }

  .network-log-grid.data-grid:focus tr.selected,
  .network-log-grid.data-grid:focus tr.selected .network-cell-subtitle,
  .network-log-grid.data-grid:focus tr.selected .network-dim-cell {
    color: var(--sys-color-on-tonal-container);
  }

  .network-log-grid.data-grid tr.selected.network-throttled-row,
  .network-log-grid.data-grid tr.selected.network-throttled-row .devtools-link,
  .network-log-grid.data-grid tr.selected.network-throttled-row .network-cell-subtitle,
  .network-log-grid.data-grid tr.selected.network-throttled-row .network-dim-cell {
    color: var(--sys-color-yellow);
  }

  .network-header-subtitle {
    color: var(--sys-color-token-subtle);
  }

  .network-log-grid.data-grid.small .network-cell-subtitle,
  .network-log-grid.data-grid.small .network-header-subtitle {
    display: none;
  }

  .network-log-grid.data-grid.small .network-cell-subtitle.always-visible {
    display: inline;
    margin-left: var(--sys-size-3);
  }

  .network-log-grid tr.highlighted-row {
    animation: network-row-highlight-fadeout 2s 0s;
  }

  /* Resource preview icons */
  /* These rules are grouped by type */
  .network-log-grid.data-grid .icon.image {
    position: relative;
  }

  .network-log-grid.data-grid .icon {
    float: left;
    width: var(--sys-size-13);
    height: var(--sys-size-13);
    margin-top: var(--sys-size-1);
    margin-right: var(--sys-size-3);
  }

  .network-throttled-row {
    devtools-icon {
      color: var(--sys-color-yellow);
      vertical-align: middle;
      width: var(--sys-size-8);
      height: var(--sys-size-8);
    }

    .image.icon::before,
    devtools-icon.icon::before {
      background-color: var(--sys-color-yellow);
      content: var(--image-file-empty);
      width: 35%;
      height: 35%;
      border-radius: var(--sys-shape-corner-full);
      outline: var(--sys-size-1) solid var(--icon-gap-focus-selected);
      top: 60%;
      left: 55%;
      position: absolute;
      z-index: 1;
    }
  }

  td.time-column {
    vertical-align: middle;
  }

  .data-grid-data-grid-node devtools-icon[name="arrow-up-down-circle"],
  .data-grid-data-grid-node devtools-icon.network-console-icon,
  .network-log-grid.data-grid.small .icon {
    width: var(--sys-size-8);
    height: var(--sys-size-8);
    vertical-align: sub;
  }

  .data-grid-data-grid-node devtools-icon.network-console-icon {
    margin-right: var(--sys-size-3);
  }

  .image-network-icon-preview {
    inset: 0;
    margin: auto;
    overflow: hidden;
  }

  .network-log-grid.data-grid .image-network-icon-preview {
    position: absolute;
    max-width: var(--sys-size-8);
    max-height: var(--sys-size-9);
    min-width: var(--sys-size-1);
    min-height: var(--sys-size-1);
  }

  .network-log-grid.data-grid.small .image-network-icon-preview {
    left: var(--sys-size-2);
    right: var(--sys-size-2);
    max-width: var(--sys-size-6);
    max-height: var(--sys-size-6);
  }

  .network-log-grid.data-grid .trailing-link-icon {
    padding-left: 0.5ex;
  }

  /* This is part of the large color block declared above, but should not be
     extracted out. */
  .network-dim-cell {
    color: var(--sys-color-token-subtle);
  }

  .network-frame-divider {
    width: var(--sys-size-2);
    background-color: var(--network-frame-divider-color);
    z-index: 10;
    visibility: hidden;
  }

  :scope.has-waterfall .data-container {
    overflow: hidden;
  }

  .network-log-grid.data-grid .resources-dividers {
    z-index: 0;
  }

  .network-status-pane {
    position: absolute;
    inset: 0;
    background-color: var(--sys-color-cdt-base-container);
    z-index: 500;
    overflow: auto;
  }

  .network-waterfall-header {
    position: absolute;
    border-left: 0;
    width: 100%;
    display: table;
    z-index: 200;

    & > div.hover-layer {
      display: none;
      background-color: var(--sys-color-state-hover-on-subtle);
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
    }

    &:hover > div.hover-layer {
      display: block;
    }
  }

  .network-waterfall-header div {
    display: table-cell;
    line-height: var(--sys-size-7);
    margin: auto 0;
    vertical-align: middle;
    text-align: left;
    font-weight: normal;
    padding: 0 var(--sys-size-3);
  }

  /* All network-waterfall-header rules are defined here instead of above */
  .network-waterfall-header .sort-order-icon-container {
    position: absolute;
    top: var(--sys-size-1);
    right: 0;
    bottom: var(--sys-size-1);
    display: flex;
    align-items: center;
  }

  .network-waterfall-header .sort-order-icon {
    align-items: center;
    margin-right: var(--sys-size-3);
    margin-bottom: calc(-1 * var(--sys-size-2));
  }

  .network-frame-group-icon {
    display: inline-block;
    margin: calc(-1 * var(--sys-size-4)) var(--sys-size-1);
    vertical-align: baseline;
  }

  .network-override-marker {
    position: relative;
    float: left;
  }

  .network-override-marker::before {
    background-color: var(--sys-color-purple-bright);
    content: var(--image-file-empty);
    width: var(--sys-size-4);
    height: var(--sys-size-4);
    border-radius: var(--sys-shape-corner-full);
    outline: var(--sys-size-1) solid var(--icon-gap-toolbar);
    left: var(--sys-size-5);
    position: absolute;
    /* 16px (.network-log-grid.data-grid.small .icon height) minus 6px (dot height). */
    top: calc(var(--sys-size-8) - var(--sys-size-4));
    z-index: 1;
  }

  @media (forced-colors: active) {
    .initiator-column .devtools-link {
      color: linktext;
    }

    .network-log-grid.data-grid tbody tr.revealed.selected,
    .network-log-grid.data-grid:focus-within tbody tr.revealed.selected,
    .network-log-grid.data-grid:focus-within tr.selected .network-dim-cell,
    .network-log-grid.data-grid tr.selected .network-dim-cell,
    .network-log-grid.data-grid:focus-within tr.selected .initiator-column .devtools-link,
    .network-log-grid.data-grid tr.selected .initiator-column .devtools-link,
    .network-waterfall-header:hover * {
      color: HighlightText;
    }

    .network-log-grid {
      --color-grid-default: canvas;
      --color-grid-stripe: canvas;
      --color-grid-hovered: Highlight;
      --color-grid-selected: ButtonText;
      --color-grid-focus-selected: Highlight;
    }

    :scope.no-node-selected:focus-within
    {
      forced-color-adjust: none;
      border-color: Highlight;
      background-color: canvas !important; /* stylelint-disable-line declaration-no-important */
    }

    .network-waterfall-header:hover {
      forced-color-adjust: none;
      background-color: Highlight !important; /* stylelint-disable-line declaration-no-important */

      & > div.hover-layer {
        display: none;
      }
    }

    .network-waterfall-header.small,
    .network-log-grid.data-grid.small thead .network-waterfall-header,
    .network-log-grid.data-grid thead {
      background-color: canvas;
    }

    .network-waterfall-header .sort-order-icon-container devtools-icon {
      background-color: inherit;
    }

    .network-waterfall-header:hover .sort-order-icon-container devtools-icon {
      color: HighlightText;
    }
  }

  .ad-provenance-tooltip {
    user-select: text;
    white-space: normal;
    max-width: var(--sys-size-32);
    max-height: var(--sys-size-30);
    overflow-y: auto;
    overflow-wrap: anywhere;
  }

  .ad-provenance-tooltip-title {
    color: var(--sys-color-on-surface-subtle);
    margin-top: var(--sys-size-3);
  }

  .ad-provenance-tooltip-title:first-child {
    margin-top: 0;
  }

  .ad-provenance-tooltip-content {
    padding-left: var(--sys-size-8);
  }

  .ad-provenance-tooltip-rule {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }
}

@keyframes network-row-highlight-fadeout {
  from {
    background-color: var(--sys-color-yellow-container);
  }

  to {
    background-color: transparent;
  }
}

/*# sourceURL=${import.meta.resolve("./networkLogView.css")} */`;

// ../../front_end/panels/network/NetworkLogViewColumns.ts
var NetworkLogViewColumns_exports = {};
__export(NetworkLogViewColumns_exports, {
  NetworkLogViewColumns: () => NetworkLogViewColumns
});
import * as Common11 from "../../core/common/common.js";
import * as i18n23 from "../../core/i18n/i18n.js";
import * as StackTrace3 from "../../models/stack_trace/stack_trace.js";
import { Icon } from "../../ui/kit/kit.js";
import * as DataGrid2 from "../../ui/legacy/components/data_grid/data_grid.js";
import * as Components3 from "../../ui/legacy/components/utils/utils.js";
import * as UI13 from "../../ui/legacy/legacy.js";
import * as ThemeSupport5 from "../../ui/legacy/theme_support/theme_support.js";
import * as VisualLogging10 from "../../ui/visual_logging/visual_logging.js";

// ../../front_end/panels/network/NetworkManageCustomHeadersView.ts
var NetworkManageCustomHeadersView_exports = {};
__export(NetworkManageCustomHeadersView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW7,
  NetworkManageCustomHeadersView: () => NetworkManageCustomHeadersView
});
import "../../ui/components/lists/lists.js";
import "../../ui/legacy/legacy.js";
import * as i18n17 from "../../core/i18n/i18n.js";
import * as Buttons4 from "../../ui/components/buttons/buttons.js";
import * as UI9 from "../../ui/legacy/legacy.js";
import { Directives as Directives6, html as html8, render as render8 } from "../../ui/lit/lit.js";

// gen/front_end/panels/network/networkManageCustomHeadersView.css.js
var networkManageCustomHeadersView_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.custom-headers-list {
  display: flex;
  height: var(--sys-size-30);
  width: var(--sys-size-29);
  margin: 0 var(--sys-size-8);
  border: var(--sys-size-1) solid var(--sys-color-divider);
}

.custom-headers-list-list-empty {
  align-items: center;
  justify-content: center;
  color: var(--sys-color-token-subtle);
}

.header {
  margin: var(--sys-size-5) var(--sys-size-5) var(--sys-size-5) var(--sys-size-8);
  padding-top: var(--sys-size-3);
  font: var(--sys-typescale-body2-medium);
  flex: none;
}

.custom-headers-list-item {
  display: flex;
  align-items: center;
  flex: auto;
  padding: 0 var(--sys-size-4);
  overflow: hidden;
}

.custom-header-name {
  flex: auto;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;

  --devtools-text-prompt-min-width: 6em;
}

devtools-prompt.custom-header-name {
  cursor: text;
}

devtools-prompt.custom-header-name[editing] {
  overflow: visible;
}

.add-button {
  margin: var(--sys-size-6) auto var(--sys-size-8) var(--sys-size-8);
  align-items: flex-start;
}

/*# sourceURL=${import.meta.resolve("./networkManageCustomHeadersView.css")} */`;

// ../../front_end/panels/network/NetworkManageCustomHeadersView.ts
var { ifDefined: ifDefined3, repeat: repeat2 } = Directives6;
var UIStrings9 = {
  /**
   * @description Text in Network Manage Custom Headers View of the Network panel
   */
  manageHeaderColumns: "Manage Header Columns",
  /**
   * @description Placeholder text content in Network Manage Custom Headers View of the Network panel
   */
  noCustomHeaders: "No custom headers",
  /**
   * @description Text of add button in Network Manage Custom Headers View of the Network panel
   */
  addCustomHeader: "Add custom header\u2026",
  /**
   * @description Accessible label for custom header name input in Network Manage Custom Headers View
   * of the Network panel
   */
  headerName: "Header name",
  /**
   * @description Error message shown when custom header name input is empty
   */
  headerCannotBeEmpty: "Header name can\u2019t be empty",
  /**
   * @description Error message shown when custom header name already exists
   */
  headerAlreadyExists: "Header already exists"
};
var str_9 = i18n17.i18n.registerUIStrings("panels/network/NetworkManageCustomHeadersView.ts", UIStrings9);
var i18nString8 = i18n17.i18n.getLocalizedString.bind(void 0, str_9);
var NEW_ITEM_KEY = /* @__PURE__ */ Symbol("new-header");
function renderCustomHeaderItem(item4, input) {
  const editing = item4.editable && (Boolean(item4.isNew) && input.editingHeader === "" || !item4.isNew && input.editingHeader !== null && input.editingHeader.toLowerCase() === item4.header.toLowerCase());
  const onPromptActivate = (event) => {
    if (!item4.editable || editing) {
      return;
    }
    input.onBeginEdit(item4.header);
    event.consume(true);
  };
  return html8`
    <div
      class="custom-headers-list-item"
      ?editable=${item4.editable && !editing}
      ?deletable=${item4.editable && !editing}>
      ${item4.editable ? html8`
        <devtools-prompt
          class="custom-header-name"
          render-as-block
          title=${ifDefined3(item4.header || void 0)}
          aria-label=${ifDefined3(editing ? i18nString8(UIStrings9.headerName) : void 0)}
          value=${item4.header}
          ?editing=${editing}
          .validator=${(value) => input.validateHeader(item4.header, value)}
          @click=${onPromptActivate}
          @commit=${(event) => input.onCommitEdit(event.detail)}
          @cancel=${input.onCancelEdit}>
          ${item4.header}
        </devtools-prompt>
      ` : html8`
        <div class="custom-header-name" title=${item4.header}>${item4.header}</div>
      `}
    </div>
  `;
}
var DEFAULT_VIEW7 = (input, _output, target) => {
  render8(html8`
    <style>${networkManageCustomHeadersView_css_default}</style>
    <div class="header">${i18nString8(UIStrings9.manageHeaderColumns)}</div>
    ${input.items.length === 0 ? html8`
      <div class="custom-headers-list custom-headers-list-list-empty">
        ${i18nString8(UIStrings9.noCustomHeaders)}
      </div>
    ` : html8`
      <devtools-list
        class="custom-headers-list square-corners"
        ?disable-li-focus=${input.editingHeader !== null}
        @edit=${(event) => {
    const item4 = input.items[event.detail.index];
    if (item4) {
      input.onBeginEdit(item4.header);
    }
  }}
        @delete=${(event) => {
    const item4 = input.items[event.detail.index];
    if (item4) {
      input.onRemove(item4.header);
    }
  }}>
        ${repeat2(
    input.items,
    (item4) => item4.isNew ? NEW_ITEM_KEY : item4.header.toLowerCase(),
    (item4) => renderCustomHeaderItem(item4, input)
  )}
      </devtools-list>
    `}
    <devtools-button
      class="add-button"
      .variant=${Buttons4.Button.Variant.OUTLINED}
      .jslogContext=${"network.add-custom-header"}
      @click=${input.onAddClick}>
      ${i18nString8(UIStrings9.addCustomHeader)}
    </devtools-button>
  `, target, {
    container: {
      attributes: {
        tabindex: "0"
      }
    }
  });
};
var NetworkManageCustomHeadersView = class extends UI9.Widget.VBox {
  #columnConfigs = /* @__PURE__ */ new Map();
  #addHeaderColumnCallback;
  #changeHeaderColumnCallback;
  #removeHeaderColumnCallback;
  #view;
  #editingHeader = null;
  #onAddClickBound = this.#addButtonClicked.bind(this);
  #onBeginEditBound = this.#beginEdit.bind(this);
  #onRemoveBound = this.#removeItem.bind(this);
  #onCommitEditBound = this.#commitEdit.bind(this);
  #onCancelEditBound = this.#cancelEdit.bind(this);
  #validateHeaderBound = this.#validateHeader.bind(this);
  constructor(columnData, addHeaderColumnCallback, changeHeaderColumnCallback, removeHeaderColumnCallback, view = DEFAULT_VIEW7) {
    super({ useShadowDom: true });
    this.#view = view;
    for (const column of columnData) {
      this.#columnConfigs.set(column.title.toLowerCase(), column);
    }
    this.#addHeaderColumnCallback = addHeaderColumnCallback;
    this.#changeHeaderColumnCallback = changeHeaderColumnCallback;
    this.#removeHeaderColumnCallback = removeHeaderColumnCallback;
    this.requestUpdate();
  }
  performUpdate() {
    const items = [];
    for (const headerData of this.#columnConfigs.values()) {
      items.push({ header: headerData.title, editable: headerData.editable });
    }
    if (this.#editingHeader === "") {
      items.push({ header: "", editable: true, isNew: true });
    }
    this.#view(
      {
        items,
        editingHeader: this.#editingHeader,
        onAddClick: this.#onAddClickBound,
        onBeginEdit: this.#onBeginEditBound,
        onRemove: this.#onRemoveBound,
        onCommitEdit: this.#onCommitEditBound,
        onCancelEdit: this.#onCancelEditBound,
        validateHeader: this.#validateHeaderBound
      },
      void 0,
      this.contentElement
    );
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  #addButtonClicked() {
    if (this.#editingHeader === "") {
      return;
    }
    this.#editingHeader = "";
    this.requestUpdate();
  }
  #beginEdit(header) {
    const config = this.#columnConfigs.get(header.toLowerCase());
    if (!config?.editable) {
      return;
    }
    this.#editingHeader = config.title;
    this.requestUpdate();
  }
  #removeItem(header) {
    const key = header.toLowerCase();
    const config = this.#columnConfigs.get(key);
    if (!config?.editable) {
      return;
    }
    if (this.#removeHeaderColumnCallback(config.title)) {
      this.#columnConfigs.delete(key);
    }
    if (this.#editingHeader?.toLowerCase() === key) {
      this.#editingHeader = null;
    }
    this.requestUpdate();
  }
  #commitEdit(newHeader) {
    if (this.#editingHeader === null) {
      return;
    }
    const oldHeader = this.#editingHeader;
    const isNew = oldHeader === "";
    const trimmedHeader = newHeader.trim();
    if (this.#validateHeader(oldHeader, trimmedHeader) !== null) {
      return;
    }
    if (!isNew && oldHeader === trimmedHeader) {
      this.#editingHeader = null;
      this.requestUpdate();
      return;
    }
    const success = isNew ? this.#addHeaderColumnCallback(trimmedHeader) : this.#changeHeaderColumnCallback(oldHeader, trimmedHeader);
    if (success && !isNew) {
      this.#columnConfigs.delete(oldHeader.toLowerCase());
    }
    if (success) {
      this.#columnConfigs.set(trimmedHeader.toLowerCase(), { title: trimmedHeader, editable: true });
    }
    this.#editingHeader = null;
    this.requestUpdate();
  }
  #cancelEdit() {
    if (this.#editingHeader === null) {
      return;
    }
    this.#editingHeader = null;
    this.requestUpdate();
  }
  #validateHeader(itemHeader, newHeader) {
    const trimmed = newHeader.trim();
    if (!trimmed) {
      return i18nString8(UIStrings9.headerCannotBeEmpty);
    }
    const headerId = trimmed.toLowerCase();
    if (this.#columnConfigs.has(headerId) && itemHeader.toLowerCase() !== headerId) {
      return i18nString8(UIStrings9.headerAlreadyExists);
    }
    return null;
  }
};

// ../../front_end/panels/network/NetworkWaterfallColumn.ts
var NetworkWaterfallColumn_exports = {};
__export(NetworkWaterfallColumn_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW9,
  NetworkWaterfallColumn: () => NetworkWaterfallColumn
});
import * as Common10 from "../../core/common/common.js";
import * as NetworkTimeCalculator3 from "../../models/network_time_calculator/network_time_calculator.js";
import * as PerfUI3 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as UI11 from "../../ui/legacy/legacy.js";
import * as ThemeSupport3 from "../../ui/legacy/theme_support/theme_support.js";
import { Directives as Directives8, html as html10, render as render10 } from "../../ui/lit/lit.js";
import * as Settings7 from "../../ui/settings/settings.js";

// ../../front_end/panels/network/NetworkOverview.ts
var NetworkOverview_exports = {};
__export(NetworkOverview_exports, {
  NetworkOverview: () => NetworkOverview,
  RequestTimeRangeNameToColor: () => RequestTimeRangeNameToColor
});
import * as SDK8 from "../../core/sdk/sdk.js";
import * as NetworkTimeCalculator from "../../models/network_time_calculator/network_time_calculator.js";
import * as Trace from "../../models/trace/trace.js";
import * as PerfUI2 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as ThemeSupport from "../../ui/legacy/theme_support/theme_support.js";
var NetworkOverview = class extends PerfUI2.TimelineOverviewPane.TimelineOverviewBase {
  #selectedFilmStripTime;
  #numBands;
  #highlightedRequest;
  #loadEvents;
  #domContentLoadedEvents;
  #nextBand;
  #bandMap;
  #requestsList;
  #requestsSet;
  #span;
  #lastBoundary;
  #needsResize = true;
  #hasRenderedContent = false;
  constructor(element) {
    super(element, { classes: ["network-overview"] });
    this.#selectedFilmStripTime = -1;
    this.#numBands = 1;
    this.#highlightedRequest = null;
    SDK8.TargetManager.TargetManager.instance().addModelListener(
      SDK8.ResourceTreeModel.ResourceTreeModel,
      SDK8.ResourceTreeModel.Events.Load,
      this.#loadEventFired,
      this,
      { scoped: true }
    );
    SDK8.TargetManager.TargetManager.instance().addModelListener(
      SDK8.ResourceTreeModel.ResourceTreeModel,
      SDK8.ResourceTreeModel.Events.DOMContentLoaded,
      this.#domContentLoadedEventFired,
      this,
      { scoped: true }
    );
    this.reset();
  }
  setHighlightedRequest(request) {
    if (this.#highlightedRequest === request) {
      return;
    }
    this.#highlightedRequest = request;
    this.scheduleUpdate();
  }
  selectFilmStripFrame(time) {
    this.#selectedFilmStripTime = time;
    this.scheduleUpdate();
  }
  clearFilmStripFrame() {
    if (this.#selectedFilmStripTime === -1) {
      return;
    }
    this.#selectedFilmStripTime = -1;
    this.scheduleUpdate();
  }
  #loadEventFired(event) {
    const time = event.data.loadTime;
    if (!time) {
      return;
    }
    this.#loadEvents.push(time * 1e3);
    this.scheduleUpdate();
  }
  #domContentLoadedEventFired(event) {
    const { data } = event;
    if (!data) {
      return;
    }
    this.#domContentLoadedEvents.push(data * 1e3);
    this.scheduleUpdate();
  }
  #bandId(connectionId) {
    if (!connectionId || connectionId === "0") {
      return -1;
    }
    if (this.#bandMap.has(connectionId)) {
      return this.#bandMap.get(connectionId);
    }
    const result = this.#nextBand++;
    this.#bandMap.set(connectionId, result);
    return result;
  }
  updateRequest(request) {
    if (!this.#requestsSet.has(request)) {
      this.#requestsSet.add(request);
      this.#requestsList.push(request);
    }
    this.scheduleUpdate();
  }
  #hasData() {
    return this.#requestsList.length > 0 || this.#loadEvents.length > 0 || this.#domContentLoadedEvents.length > 0 || this.#selectedFilmStripTime !== -1 || this.#highlightedRequest !== null;
  }
  #syncSize() {
    this.#needsResize = false;
    const width = this.element.offsetWidth;
    const height = this.element.offsetHeight;
    this.calculator().setDisplayWidth(width);
    this.resetCanvas();
    const numBands = (height - PADDING - 1) / BAND_HEIGHT - 1 | 0;
    this.#numBands = numBands > 0 ? numBands : 1;
  }
  #clearCanvas() {
    if (this.#hasRenderedContent) {
      this.context().clearRect(0, 0, this.width(), this.height());
      this.#hasRenderedContent = false;
    }
  }
  wasShown() {
    super.wasShown();
    this.#needsResize = true;
    if (this.#hasData() || this.#hasRenderedContent) {
      this.scheduleUpdate();
    }
  }
  calculator() {
    return super.calculator();
  }
  onResize() {
    this.#needsResize = true;
    if (this.#hasData()) {
      this.scheduleUpdate();
    }
  }
  reset() {
    this.#span = 1;
    this.#lastBoundary = null;
    this.#nextBand = 0;
    this.#bandMap = /* @__PURE__ */ new Map();
    this.#requestsList = [];
    this.#requestsSet = /* @__PURE__ */ new Set();
    this.#loadEvents = [];
    this.#domContentLoadedEvents = [];
    this.#needsResize = true;
    this.#clearCanvas();
  }
  scheduleUpdate() {
    if (this.isHidden()) {
      return;
    }
    this.requestUpdate();
  }
  performUpdate() {
    this.update();
  }
  update() {
    if (!this.#hasData()) {
      this.#clearCanvas();
      return;
    }
    if (this.#needsResize) {
      this.#syncSize();
    }
    const calculator = this.calculator();
    const newBoundary = new NetworkTimeCalculator.NetworkTimeBoundary(calculator.minimumBoundary(), calculator.maximumBoundary());
    if (!this.#lastBoundary || !newBoundary.equals(this.#lastBoundary)) {
      const span = calculator.boundarySpan();
      while (this.#span < span) {
        this.#span *= 1.25;
      }
      calculator.setBounds(
        calculator.minimumBoundary(),
        Trace.Types.Timing.Milli(calculator.minimumBoundary() + this.#span)
      );
      this.#lastBoundary = new NetworkTimeCalculator.NetworkTimeBoundary(calculator.minimumBoundary(), calculator.maximumBoundary());
    }
    const context = this.context();
    const linesByType = /* @__PURE__ */ new Map();
    const paddingTop = PADDING;
    function drawLines(type) {
      const lines = linesByType.get(type);
      if (!lines) {
        return;
      }
      const n2 = lines.length;
      context.beginPath();
      context.strokeStyle = ThemeSupport.ThemeSupport.instance().getComputedValue("--color-background-opacity-80");
      context.lineWidth = BORDER_WIDTH;
      context.fillStyle = ThemeSupport.ThemeSupport.instance().getComputedValue(RequestTimeRangeNameToColor[type]);
      for (let i = 0; i < n2; ) {
        const y = lines[i++] * BAND_HEIGHT + paddingTop;
        const startTime = lines[i++];
        let endTime = lines[i++];
        if (endTime === Number.MAX_VALUE) {
          endTime = calculator.maximumBoundary();
        }
        const startX = calculator.computePosition(Trace.Types.Timing.Milli(startTime));
        const endX = calculator.computePosition(Trace.Types.Timing.Milli(endTime)) + 1;
        context.fillRect(startX, y, Math.max(endX - startX, MIN_BAND_WIDTH), BAND_HEIGHT);
        context.strokeRect(startX, y, Math.max(endX - startX, MIN_BAND_WIDTH), BAND_HEIGHT);
      }
    }
    function addLine(type, y, start, end) {
      let lines = linesByType.get(type);
      if (!lines) {
        lines = [];
        linesByType.set(type, lines);
      }
      lines.push(y, start, end);
    }
    const requests = this.#requestsList;
    const n = requests.length;
    for (let i = 0; i < n; ++i) {
      const request = requests[i];
      const band = this.#bandId(request.connectionId);
      const y = band === -1 ? 0 : band % this.#numBands + 1;
      const timeRanges = NetworkTimeCalculator.calculateRequestTimeRanges(request, this.calculator().minimumBoundary());
      for (let j = 0; j < timeRanges.length; ++j) {
        const type = timeRanges[j].name;
        if (band !== -1 || type === NetworkTimeCalculator.RequestTimeRangeNames.TOTAL) {
          addLine(type, y, timeRanges[j].start * 1e3, timeRanges[j].end * 1e3);
        }
      }
    }
    context.clearRect(0, 0, this.width(), this.height());
    context.save();
    context.scale(window.devicePixelRatio, window.devicePixelRatio);
    context.lineWidth = 2;
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.TOTAL);
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.BLOCKING);
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.CONNECTING);
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.SERVICE_WORKER);
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.SERVICE_WORKER_PREPARATION);
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.SERVICE_WORKER_RESPOND_WITH);
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.SERVICE_WORKER_ROUTER_EVALUATION);
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.SERVICE_WORKER_CACHE_LOOKUP);
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.PUSH);
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.PROXY);
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.DNS);
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.SSL);
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.SENDING);
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.WAITING);
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.RECEIVING);
    drawLines(NetworkTimeCalculator.RequestTimeRangeNames.RECEIVING_PUSH);
    if (this.#highlightedRequest) {
      const size = 5;
      const borderSize = 2;
      const request = this.#highlightedRequest;
      const band = this.#bandId(request.connectionId);
      const y = (band === -1 ? 0 : band % this.#numBands + 1) * BAND_HEIGHT + paddingTop;
      const timeRanges = NetworkTimeCalculator.calculateRequestTimeRanges(request, this.calculator().minimumBoundary());
      context.fillStyle = ThemeSupport.ThemeSupport.instance().getComputedValue("--sys-color-tonal-container");
      const start = Trace.Types.Timing.Milli(timeRanges[0].start * 1e3);
      const end = Trace.Types.Timing.Milli(timeRanges[0].end * 1e3);
      context.fillRect(
        calculator.computePosition(start) - borderSize,
        y - size / 2 - borderSize,
        calculator.computePosition(end) - calculator.computePosition(start) + 1 + 2 * borderSize,
        size * borderSize
      );
      for (let j = 0; j < timeRanges.length; ++j) {
        const type = timeRanges[j].name;
        if (band !== -1 || type === NetworkTimeCalculator.RequestTimeRangeNames.TOTAL) {
          context.beginPath();
          context.strokeStyle = ThemeSupport.ThemeSupport.instance().getComputedValue(RequestTimeRangeNameToColor[type]);
          context.lineWidth = size;
          const start2 = Trace.Types.Timing.Milli(timeRanges[j].start * 1e3);
          const end2 = Trace.Types.Timing.Milli(timeRanges[j].end * 1e3);
          context.moveTo(Number(calculator.computePosition(start2)) - 0, y);
          context.lineTo(Number(calculator.computePosition(end2)) + 1, y);
          context.stroke();
        }
      }
    }
    const height = this.element.offsetHeight;
    context.lineWidth = 1;
    context.beginPath();
    context.strokeStyle = ThemeSupport.ThemeSupport.instance().getComputedValue(NetworkLogView.getDCLEventColor());
    for (let i = this.#domContentLoadedEvents.length - 1; i >= 0; --i) {
      const position = calculator.computePosition(Trace.Types.Timing.Milli(this.#domContentLoadedEvents[i]));
      const x = Math.round(position) + 0.5;
      context.moveTo(x, 0);
      context.lineTo(x, height);
    }
    context.stroke();
    context.beginPath();
    context.strokeStyle = ThemeSupport.ThemeSupport.instance().getComputedValue(NetworkLogView.getLoadEventColor());
    for (let i = this.#loadEvents.length - 1; i >= 0; --i) {
      const position = calculator.computePosition(Trace.Types.Timing.Milli(this.#loadEvents[i]));
      const x = Math.round(position) + 0.5;
      context.moveTo(x, 0);
      context.lineTo(x, height);
    }
    context.stroke();
    if (this.#selectedFilmStripTime !== -1) {
      context.lineWidth = 2;
      context.beginPath();
      context.strokeStyle = ThemeSupport.ThemeSupport.instance().getComputedValue("--network-frame-divider-color");
      const timeInMilliseconds = Trace.Types.Timing.Milli(this.#selectedFilmStripTime);
      const x = Math.round(calculator.computePosition(timeInMilliseconds));
      context.moveTo(x, 0);
      context.lineTo(x, height);
      context.stroke();
    }
    context.restore();
    this.#hasRenderedContent = true;
  }
};
var RequestTimeRangeNameToColor = {
  [NetworkTimeCalculator.RequestTimeRangeNames.TOTAL]: "--network-overview-total",
  [NetworkTimeCalculator.RequestTimeRangeNames.BLOCKING]: "--network-overview-blocking",
  [NetworkTimeCalculator.RequestTimeRangeNames.CONNECTING]: "--network-overview-connecting",
  [NetworkTimeCalculator.RequestTimeRangeNames.SERVICE_WORKER]: "--network-overview-service-worker",
  [NetworkTimeCalculator.RequestTimeRangeNames.SERVICE_WORKER_PREPARATION]: "--network-overview-service-worker",
  [NetworkTimeCalculator.RequestTimeRangeNames.SERVICE_WORKER_RESPOND_WITH]: "--network-overview-service-worker-respond-with",
  [NetworkTimeCalculator.RequestTimeRangeNames.SERVICE_WORKER_ROUTER_EVALUATION]: "--network-overview-service-worker",
  [NetworkTimeCalculator.RequestTimeRangeNames.SERVICE_WORKER_CACHE_LOOKUP]: "--network-overview-service-worker",
  [NetworkTimeCalculator.RequestTimeRangeNames.PUSH]: "--network-overview-push",
  [NetworkTimeCalculator.RequestTimeRangeNames.PROXY]: "--override-network-overview-proxy",
  [NetworkTimeCalculator.RequestTimeRangeNames.DNS]: "--network-overview-dns",
  [NetworkTimeCalculator.RequestTimeRangeNames.SSL]: "--network-overview-ssl",
  [NetworkTimeCalculator.RequestTimeRangeNames.SENDING]: "--override-network-overview-sending",
  [NetworkTimeCalculator.RequestTimeRangeNames.WAITING]: "--network-overview-waiting",
  [NetworkTimeCalculator.RequestTimeRangeNames.RECEIVING]: "--network-overview-receiving",
  [NetworkTimeCalculator.RequestTimeRangeNames.RECEIVING_PUSH]: "--network-overview-receiving",
  [NetworkTimeCalculator.RequestTimeRangeNames.QUEUEING]: "--network-overview-queueing"
};
var BAND_HEIGHT = 3;
var PADDING = 5;
var MIN_BAND_WIDTH = 10;
var BORDER_WIDTH = 1;

// gen/front_end/panels/network/networkWaterfallColumn.css.js
var networkWaterfallColumn_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .network-waterfall-v-scroll {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    overflow-x: hidden;
    /* Matches .network-waterfall-header height (32px --sys-size-13 minus 1px --sys-size-1 border). */
    margin-top: calc(var(--sys-size-13) - var(--sys-size-1));
    z-index: 200;

    .theme-with-dark-background & {
      /**
      * Waterfall scrollbars are implemented as overflowing elements on top of the
      * scrollable content. The actual content is a viewport without scrollbars.
      * When using a dark theme, we should inform Blink that the content is dark,
      * so that the native scrollbars are colored accordingly.
      */
      /* stylelint-disable-next-line plugin/use_theme_colors */
      background: rgb(0 0 0 / 1%);
    }
  }

  .network-waterfall-v-scroll.small {
    margin-top: var(--sys-size-11);
  }

  .network-waterfall-v-scroll-content {
    width: var(--sys-size-8);
    pointer-events: none;
  }
}

/*# sourceURL=${import.meta.resolve("./networkWaterfallColumn.css")} */`;

// ../../front_end/panels/network/RequestTimingView.ts
var RequestTimingView_exports = {};
__export(RequestTimingView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW8,
  RequestTimingView: () => RequestTimingView
});
import "../../ui/kit/kit.js";
import * as Common9 from "../../core/common/common.js";
import * as Host4 from "../../core/host/host.js";
import * as i18n19 from "../../core/i18n/i18n.js";
import * as Platform4 from "../../core/platform/platform.js";
import * as SDK9 from "../../core/sdk/sdk.js";
import * as Logs3 from "../../models/logs/logs.js";
import * as NetworkTimeCalculator2 from "../../models/network_time_calculator/network_time_calculator.js";
import * as uiI18n3 from "../../ui/i18n/i18n.js";
import * as ObjectUI from "../../ui/legacy/components/object_ui/object_ui.js";
import * as UI10 from "../../ui/legacy/legacy.js";
import { Directives as Directives7, html as html9, nothing as nothing6, render as render9 } from "../../ui/lit/lit.js";
import * as VisualLogging8 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/network/networkTimingTable.css.js
var networkTimingTable_css_default = `/*
 * Copyright 2017 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope.resource-timing-view {
    display: block;
    margin: var(--sys-size-4);
    color: var(--sys-color-on-surface);
    overflow: auto;
    background-color: var(--sys-color-cdt-base-container);
  }

  .resource-timing-table {
    /* stylelint-disable-next-line declaration-no-important */
    width: 100% !important;
  }

  .network-timing-table {
    width: var(--sys-size-32);
    border-spacing: 0;
    padding-left: var(--sys-size-6);
    padding-right: var(--sys-size-6);
    line-height: initial;
    table-layout: fixed;
  }

  .network-timing-start th span.network-timing-hidden-header {
    height: var(--sys-size-1);
    width: var(--sys-size-1);
    position: absolute;
    overflow: hidden;
  }

  .network-timing-table-header td,
  .network-timing-footer td {
    border-top: var(--sys-size-5) solid transparent;
  }

  .network-timing-table-header td {
    color: var(--sys-color-token-subtle);
  }

  .network-timing-table td {
    padding: var(--sys-size-3) 0;
  }

  .network-timing-table-header td:last-child {
    text-align: right;
  }

  .network-timing-footer td:last-child {
    font-weight: bold;
    text-align: right;
  }

  table.network-timing-table > tr:not(.network-timing-table-header, .network-timing-footer) > td:first-child {
    padding-left: var(--sys-size-6);
  }

  .network-timing-table col.labels {
    width: var(--sys-size-23);
  }

  .network-timing-table col.duration {
    width: var(--sys-size-19);
  }

  .network-timing-table td.caution {
    font-weight: bold;
    color: var(--issue-color-yellow);
    padding: var(--sys-size-2) 0;
  }

  .network-timing-table hr.break {
    background-color: var(--sys-color-divider);
    border: none;
    height: var(--sys-size-1);
  }

  .network-timing-row {
    position: relative;
    height: var(--sys-size-7);
  }

  .network-timing-bar {
    position: absolute;
    min-width: var(--sys-size-1);
    inset: 0 attr(data-right %) 0 attr(data-left %);
  }

  .network-timing-bar-title {
    color: var(--sys-color-on-surface);
    white-space: nowrap;
    text-align: right;
  }

  .network-timing-bar.queueing,
  .network-timing-bar.total {
    border: var(--sys-size-1) solid var(--sys-color-token-subtle);
  }

  .network-timing-bar.blocking {
    background-color: var(--network-waterfall-blocking);
  }

  .network-timing-bar.proxy {
    background-color: var(--override-network-overview-proxy);
  }

  .network-timing-bar.dns {
    background-color: var(--sys-color-cyan);
  }

  .network-timing-bar.connecting,
  .network-timing-bar.serviceworker,
  .network-timing-bar.serviceworker-preparation,
  .network-timing-bar.serviceworker-routerevaluation,
  .network-timing-bar.serviceworker-cachelookup {
    background-color: var(--network-overview-service-worker);
  }

  .network-timing-bar.ssl {
    background-color: var(--network-overview-ssl);
  }

  .network-timing-bar.serviceworker-respondwith {
    background-color: var(--network-overview-service-worker-respond-with);
  }

  .network-fetch-timing-bar-clickable::before {
    user-select: none;
    mask-image: var(--image-file-triangle-right);
    float: left;
    width: var(--sys-size-7);
    height: var(--sys-size-7);
    margin-right: var(--sys-size-2);
    content: "";
    position: relative;
    background-color: var(--icon-default);
    transition: transform 200ms;
  }

  .network-fetch-timing-bar-clickable {
    position: relative;
    left: calc(-1 * var(--sys-size-6));
  }

  tr:has([aria-expanded="false"].network-fetch-timing-bar-clickable) ~ .router-evaluation-timing-bar-details,
  tr:has([aria-expanded="false"].network-fetch-timing-bar-clickable) ~ .network-fetch-timing-bar-details {
    display: none;
  }

  tr:has([aria-expanded="true"].network-fetch-timing-bar-clickable) ~ .router-evaluation-timing-bar-details,
  tr:has([aria-expanded="true"].network-fetch-timing-bar-clickable) ~ .network-fetch-timing-bar-details {
    display: block;
  }

  .network-fetch-timing-bar-clickable:focus-visible {
    background-color: var(--sys-color-state-focus-highlight);
  }

  .network-fetch-timing-bar-clickable[aria-expanded="true"]::before {
    transform: rotate(90deg);
  }

  .network-fetch-timing-bar-details-collapsed {
    display: none;
  }

  .network-fetch-timing-bar-details,
  .router-evaluation-timing-bar-details {
    padding-left: var(--sys-size-5);
    width: fit-content;
  }

  .network-fetch-details-treeitem {
    width: max-content;
  }

  .network-timing-bar.sending {
    background-color: var(--override-network-overview-sending);
  }

  .network-timing-bar.waiting {
    background-color: var(--network-overview-waiting);
  }

  td.throttled {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--sys-size-3);
    color: var(--sys-color-yellow);

    devtools-icon {
      color: var(--sys-color-yellow);
    }
  }

  .network-timing-bar.receiving,
  .network-timing-bar.receiving-push {
    background-color: var(--network-overview-receiving);
  }

  .network-timing-bar.push {
    background-color: var(--network-overview-push);
  }

  .server-timing-row:nth-child(even) {
    background: var(--sys-color-surface1);
  }

  .network-timing-bar.server-timing {
    background-color: attr(data-background type(<color>), var(--sys-color-neutral-container));
  }

  tr.synthetic {
    font-style: italic;
  }

  .network-timing-table td.network-timing-metric {
    white-space: nowrap;
    max-width: var(--sys-size-22);
    overflow-x: hidden;
    text-overflow: ellipsis;
  }

  .network-timing-bar.proxy,
  .network-timing-bar.dns,
  .network-timing-bar.ssl,
  .network-timing-bar.connecting,
  .network-timing-bar.blocking {
    height: var(--sys-size-5);
    margin: auto;
  }

  @media (forced-colors: active) {
    .network-timing-bar.blocking,
    .network-timing-bar.proxy,
    .network-timing-bar.dns,
    .network-timing-bar.connecting,
    .network-timing-bar.serviceworker,
    .network-timing-bar.serviceworker-preparation,
    .network-timing-bar.ssl,
    .network-timing-bar.sending,
    .network-timing-bar.waiting,
    .network-timing-bar.receiving,
    .network-timing-bar.receiving-push,
    .network-timing-bar.push,
    .network-timing-bar.server-timing {
      forced-color-adjust: none;
    }

    .network-timing-table-header td,
    .network-timing-footer td {
      forced-color-adjust: none;
      color: ButtonText;
    }
  }
}

/*# sourceURL=${import.meta.resolve("./networkTimingTable.css")} */`;

// ../../front_end/panels/network/RequestTimingView.ts
var { repeat: repeat3, classMap: classMap3, ifDefined: ifDefined4 } = Directives7;
var UIStrings10 = {
  /**
   * @description Text used to label the time taken to receive an HTTP/2 Push message.
   */
  receivingPush: "Receiving `Push`",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  queueing: "Queueing",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  stalled: "Stalled",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  initialConnection: "Initial connection",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  dnsLookup: "DNS lookup",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  proxyNegotiation: "Proxy negotiation",
  /**
   * @description Text used to label the time taken to read an HTTP/2 Push message.
   */
  readingPush: "Reading `Push`",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  contentDownload: "Content download",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  requestSent: "Request sent",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  requestToServiceworker: "Request to `ServiceWorker`",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  startup: "Startup",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  respondwith: "respondWith",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  ssl: "SSL",
  /**
   * @description Text for sum
   */
  total: "Total",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  waitingTtfb: "Waiting for server response",
  /**
   * @description Text in Signed Exchange Info View of the Network panel
   */
  label: "Label",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  routerEvaluation: "Router evaluation",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  routerCacheLookup: "Cache lookup",
  /**
   * @description Inner element text content in Network Log View Columns of the Network panel
   */
  waterfall: "Waterfall",
  /**
   * @description Text for the duration of something
   */
  duration: "Duration",
  /**
   * @description Text of a DOM element in Request Timing View of the Network panel
   * @example {120.39ms} PH1
   */
  queuedAtS: "Queued at {PH1}",
  /**
   * @description Text of a DOM element in Request Timing View of the Network panel
   * @example {120.39ms} PH1
   */
  startedAtS: "Started at {PH1}",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  serverPush: "Server push",
  /**
   * @description Text of a DOM element in Request Timing View of the Network panel
   */
  resourceScheduling: "Resource scheduling",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  connectionStart: "Connection start",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  requestResponse: "Request/Response",
  /**
   * @description Text of a DOM element in Request Timing View of the Network panel
   */
  cautionRequestIsNotFinishedYet: "Caution: Request isn\u2019t finished yet",
  /**
   * @description Text in Request Timing View of the Network panel
   */
  explanation: "Explanation",
  /**
   * @description Text of a DOM element in Request Timing View of the Network panel
   */
  serverTiming: "Server Timing",
  /**
   * @description Text of a DOM element in Request Timing View of the Network panel
   */
  time: "TIME",
  /**
   * @description Label for the Server Timing API
   */
  theServerTimingApi: "the Server Timing API",
  /**
   * @description Text to inform about the ServerTiming API, which can be used to report timing information to DevTools about the substeps that the server performed to answer the requests. Timing information is, e.g., the duration of the substep.
   * @example {https://web.dev/custom-metrics/#server-timing-api} PH1
   */
  duringDevelopmentYouCanUseSToAdd: "During development, you can use {PH1} to add insights into the server-side timing of this request",
  /**
   * @description Header for last column of network timing tab.
   */
  durationC: "DURATION",
  /**
   * @description Description for treeitem in ServiceWorker Fetch Details
   */
  originalRequest: "Original Request",
  /**
   * @description Description for treeitem in ServiceWorker Fetch Details
   */
  responseReceived: "Response Received",
  /**
   * @description Text for an unspecified service worker response source
   */
  unknown: "Unknown",
  /**
   * @description Displays how a particular response was fetched
   * @example {Network fetch} PH1
   */
  sourceOfResponseS: "Source of response: {PH1}",
  /**
   * @description Name of storage cache from which a response was fetched
   * @example {v1} PH1
   */
  cacheStorageCacheNameS: "Cache storage cache name: {PH1}",
  /**
   * @description Text for unknown cache storage name
   */
  cacheStorageCacheNameUnknown: "Cache storage cache name: Unknown",
  /**
   * @description Time at which a response was retrieved
   * @example {Fri Apr 10 2020 17:20:27 GMT-0700 (Pacific Daylight Time)} PH1
   */
  retrievalTimeS: "Retrieval Time: {PH1}",
  /**
   * @description Text used to show that serviceworker fetch response source is ServiceWorker Cache Storage
   */
  serviceworkerCacheStorage: "`ServiceWorker` cache storage",
  /**
   * @description Text used to show that serviceworker fetch response source is HTTP cache
   */
  fromHttpCache: "From HTTP cache",
  /**
   * @description Text used to show that data was retrieved via a Network fetch
   */
  networkFetch: "Network fetch",
  /**
   * @description Text used to show that data was retrieved using ServiceWorker fallback code
   */
  fallbackCode: "Fallback code",
  /**
   * @description Name of the specified source for SW static routing API.
   * @example {network} PH1
   */
  routerMatchedSource: "Matched source: {PH1}",
  /**
   * @description Name of the actually used source for SW static routing API.
   * @example {network} PH1
   */
  routerActualSource: "Actual source: {PH1}",
  /**
   * @description Cell title in Network Data Grid Node of the Network panel
   * @example {Fast 4G} PH1
   */
  wasThrottled: "Request was throttled ({PH1})"
};
var str_10 = i18n19.i18n.registerUIStrings("panels/network/RequestTimingView.ts", UIStrings10);
var i18nString9 = i18n19.i18n.getLocalizedString.bind(void 0, str_10);
function timeRangeTitle(name) {
  switch (name) {
    case NetworkTimeCalculator2.RequestTimeRangeNames.PUSH:
      return i18nString9(UIStrings10.receivingPush);
    case NetworkTimeCalculator2.RequestTimeRangeNames.QUEUEING:
      return i18nString9(UIStrings10.queueing);
    case NetworkTimeCalculator2.RequestTimeRangeNames.BLOCKING:
      return i18nString9(UIStrings10.stalled);
    case NetworkTimeCalculator2.RequestTimeRangeNames.CONNECTING:
      return i18nString9(UIStrings10.initialConnection);
    case NetworkTimeCalculator2.RequestTimeRangeNames.DNS:
      return i18nString9(UIStrings10.dnsLookup);
    case NetworkTimeCalculator2.RequestTimeRangeNames.PROXY:
      return i18nString9(UIStrings10.proxyNegotiation);
    case NetworkTimeCalculator2.RequestTimeRangeNames.RECEIVING_PUSH:
      return i18nString9(UIStrings10.readingPush);
    case NetworkTimeCalculator2.RequestTimeRangeNames.RECEIVING:
      return i18nString9(UIStrings10.contentDownload);
    case NetworkTimeCalculator2.RequestTimeRangeNames.SENDING:
      return i18nString9(UIStrings10.requestSent);
    case NetworkTimeCalculator2.RequestTimeRangeNames.SERVICE_WORKER:
      return i18nString9(UIStrings10.requestToServiceworker);
    case NetworkTimeCalculator2.RequestTimeRangeNames.SERVICE_WORKER_PREPARATION:
      return i18nString9(UIStrings10.startup);
    case NetworkTimeCalculator2.RequestTimeRangeNames.SERVICE_WORKER_ROUTER_EVALUATION:
      return i18nString9(UIStrings10.routerEvaluation);
    case NetworkTimeCalculator2.RequestTimeRangeNames.SERVICE_WORKER_CACHE_LOOKUP:
      return i18nString9(UIStrings10.routerCacheLookup);
    case NetworkTimeCalculator2.RequestTimeRangeNames.SERVICE_WORKER_RESPOND_WITH:
      return i18nString9(UIStrings10.respondwith);
    case NetworkTimeCalculator2.RequestTimeRangeNames.SSL:
      return i18nString9(UIStrings10.ssl);
    case NetworkTimeCalculator2.RequestTimeRangeNames.TOTAL:
      return i18nString9(UIStrings10.total);
    case NetworkTimeCalculator2.RequestTimeRangeNames.WAITING:
      return i18nString9(UIStrings10.waitingTtfb);
    default:
      return name;
  }
}
function groupHeader(name) {
  if (name === NetworkTimeCalculator2.RequestTimeRangeNames.PUSH) {
    return i18nString9(UIStrings10.serverPush);
  }
  if (name === NetworkTimeCalculator2.RequestTimeRangeNames.QUEUEING) {
    return i18nString9(UIStrings10.resourceScheduling);
  }
  if (NetworkTimeCalculator2.ConnectionSetupRangeNames.has(name)) {
    return i18nString9(UIStrings10.connectionStart);
  }
  if (NetworkTimeCalculator2.ServiceWorkerRangeNames.has(name)) {
    return "Service Worker";
  }
  return i18nString9(UIStrings10.requestResponse);
}
function getLocalizedResponseSourceForCode(swResponseSource) {
  switch (swResponseSource) {
    case Network.ServiceWorkerResponseSource.CacheStorage:
      return i18nString9(UIStrings10.serviceworkerCacheStorage);
    case Network.ServiceWorkerResponseSource.HttpCache:
      return i18nString9(UIStrings10.fromHttpCache);
    case Network.ServiceWorkerResponseSource.Network:
      return i18nString9(UIStrings10.networkFetch);
    default:
      return i18nString9(UIStrings10.fallbackCode);
  }
}
var DEFAULT_VIEW8 = (input, output, target) => {
  const serverTimings = input.request.serverTimings ?? [];
  const requestStartTime = input.request.startTime;
  const requestIssueTime = input.request.issueTime();
  const requestUnfinished = !input.request.finished;
  const routerDetails = input.request.serviceWorkerRouterInfo;
  const revealThrottled = () => {
    if (input.wasThrottled) {
      void Common9.Revealer.reveal(input.wasThrottled);
    }
  };
  const scale = 100 / (input.endTime - input.startTime);
  const isClickable = (range) => range.name === "serviceworker-respondwith" || range.name === "serviceworker-routerevaluation";
  const addServerTiming = (serverTiming) => {
    const colorGenerator = new Common9.Color.Generator({ min: 0, max: 360, count: 36 }, { min: 50, max: 80, count: void 0 }, 80);
    const isTotal = serverTiming.metric.toLowerCase() === "total";
    const metricDesc = [serverTiming.metric, serverTiming.description].filter(Boolean).join(" \u2014 ");
    const left = serverTiming.value === null ? -1 : scale * (input.endTime - input.startTime - serverTiming.value / 1e3);
    const lastRange = input.timeRanges.findLast((range) => range.name !== NetworkTimeCalculator2.RequestTimeRangeNames.TOTAL);
    const lastTimingRightEdge = lastRange ? scale * (input.endTime - lastRange.end) : 100;
    const classes2 = classMap3({
      ["network-timing-footer"]: isTotal,
      ["server-timing-row"]: !isTotal,
      // Mark entries from a bespoke format
      ["synthetic"]: serverTiming.metric.startsWith("(c")
    });
    return html9`
      <tr class=${classes2}>
        <td title=${metricDesc} class=network-timing-metric>
          ${metricDesc}
        </td>
        ${serverTiming.value === null ? nothing6 : html9`
          <td class=server-timing-cell--value-bar>
            <div class=network-timing-row>
              ${left < 0 ? nothing6 : html9`<span
                    class="network-timing-bar server-timing"
                    data-background=${ifDefined4(isTotal ? void 0 : colorGenerator.colorForID(serverTiming.metric))}
                    data-left=${left}
                    data-right=${lastTimingRightEdge}>${"\u200B"}</span>`}
            </div>
          </td>
          <td class=server-timing-cell--value-text>
            <div class=network-timing-bar-title>
              ${i18n19.TimeUtilities.millisToString(serverTiming.value, true)}
            </div>
          </td>
        `}
      </tr>`;
  };
  const routerDetailsTree = (serviceWorkerRouterInfo) => {
    const matchedSourceType = serviceWorkerRouterInfo.matchedSourceType;
    const matchedSourceTypeString = String(matchedSourceType) || i18nString9(UIStrings10.unknown);
    const actualSourceType = serviceWorkerRouterInfo.actualSourceType;
    const actualSourceTypeString = String(actualSourceType) || i18nString9(UIStrings10.unknown);
    return html9`<devtools-tree>
      <ul role=tree>
        <li role=treeitem>
          <div class=network-fetch-details-treeitem>
            ${i18nString9(UIStrings10.routerMatchedSource, { PH1: matchedSourceTypeString })}
          </div>
        </li>
        <li role=treeitem>
          <div class=network-fetch-details-treeitem>
            ${i18nString9(UIStrings10.routerActualSource, { PH1: actualSourceTypeString })}
          </div>
        </li>
      </ul>
    </devtools-tree>`;
  };
  const fetchDetailsTree = () => {
    const origRequest = Logs3.NetworkLog.NetworkLog.instance().originalRequestForURL(input.request.url());
    const origRequestTree = origRequest && new ObjectUI.ObjectPropertiesSection.ObjectTree(SDK9.RemoteObject.RemoteObject.fromLocalObject(origRequest), {
      readOnly: true,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED
    });
    const response = Logs3.NetworkLog.NetworkLog.instance().originalResponseForURL(input.request.url());
    const responseTree = response && new ObjectUI.ObjectPropertiesSection.ObjectTree(SDK9.RemoteObject.RemoteObject.fromLocalObject(response), {
      readOnly: true,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED
    });
    const swResponseSource = input.request.serviceWorkerResponseSource();
    const responseCacheStorageName = input.request.getResponseCacheStorageCacheName();
    const retrievalTime = input.request.getResponseRetrievalTime();
    return html9`<devtools-tree>
      <ul role=tree>
        ${origRequestTree ? html9`<li role=treeitem class="object-properties-section-root-element object-properties-section" open>
            ${i18nString9(UIStrings10.originalRequest)}
            ${ObjectUI.ObjectPropertiesSection.renderObjectTree(origRequestTree)}
          </li>` : nothing6}
        ${responseTree ? html9`<li role=treeitem class="object-properties-section-root-element object-properties-section" open>
            ${i18nString9(UIStrings10.responseReceived)}
            ${ObjectUI.ObjectPropertiesSection.renderObjectTree(responseTree)}
          </li>` : nothing6}
        <li role=treeitem>
          <div class=network-fetch-details-treeitem>
            ${i18nString9(UIStrings10.sourceOfResponseS, { PH1: swResponseSource ? getLocalizedResponseSourceForCode(swResponseSource) : i18nString9(UIStrings10.unknown) })}
          </div>
        </li>
        <li role=treeitem>
          <div class=network-fetch-details-treeitem>
            ${responseCacheStorageName ? i18nString9(UIStrings10.cacheStorageCacheNameS, { PH1: responseCacheStorageName }) : i18nString9(UIStrings10.cacheStorageCacheNameUnknown)}
          </div>
        </li>
        ${retrievalTime ? html9`<li role=treeitem>
            <div class=network-fetch-details-treeitem>
              ${i18nString9(UIStrings10.retrievalTimeS, { PH1: retrievalTime.toString() })}
            </div>
          </li>` : nothing6}
      </ul>
    </devtools-tree>`;
  };
  const onActivate = (e) => {
    if ("key" in e && !Platform4.KeyboardUtilities.isEnterOrSpaceKey(e)) {
      return;
    }
    const target2 = e.target;
    if (!target2?.classList.contains("network-fetch-timing-bar-clickable")) {
      return;
    }
    const isExpanded = target2.ariaExpanded === "true";
    target2.ariaExpanded = isExpanded ? "false" : "true";
    if (!isExpanded) {
      Host4.userMetrics.actionTaken(Host4.UserMetrics.Action.NetworkPanelServiceWorkerRespondWith);
    }
  };
  const throttledRequestTitle = input.wasThrottled ? i18nString9(UIStrings10.wasThrottled, {
    PH1: typeof input.wasThrottled.conditions.title === "string" ? input.wasThrottled.conditions.title : input.wasThrottled.conditions.title()
  }) : void 0;
  const classes = classMap3({
    ["network-timing-table"]: true,
    ["resource-timing-table"]: true
  });
  const timeRangeGroups = [];
  for (const range of input.timeRanges) {
    if (range.name === NetworkTimeCalculator2.RequestTimeRangeNames.TOTAL) {
      continue;
    }
    const groupName = groupHeader(range.name);
    const tail = timeRangeGroups.at(-1);
    if (tail?.name !== groupName) {
      timeRangeGroups.push({ name: groupName, ranges: [range] });
    } else {
      tail.ranges.push(range);
    }
  }
  render9(html9`
    <style>${networkTimingTable_css_default}</style>
    <table
      class=${classes}
      jslog=${VisualLogging8.pane("timing").track({
    resize: true
  })}>
        <colgroup>
          <col class=labels>
          <col class=bars>
          <col class=duration>
        </colgroup>
        <thead class=network-timing-start>
          <tr>
            <th scope=col>
              <span class=network-timing-hidden-header>${i18nString9(UIStrings10.label)}</span>
            </th>
            <th scope=col>
              <span class=network-timing-hidden-header>${i18nString9(UIStrings10.waterfall)}</span>
            </th>
            <th scope=col>
              <span class=network-timing-hidden-header>${i18nString9(UIStrings10.duration)}</span>
            </th>
          </tr>
          <tr>
            <td colspan = 3>
              ${i18nString9(UIStrings10.queuedAtS, { PH1: input.calculator.formatValue(requestIssueTime, 2) })}
            </td>
          </tr>
          <tr>
            <td colspan=3>
              ${i18nString9(UIStrings10.startedAtS, { PH1: input.calculator.formatValue(requestStartTime, 2) })}
            </td>
          </tr>
        </thead>
        ${timeRangeGroups.map((group) => html9`
          <tr class=network-timing-table-header>
            <td role=heading aria-level=2>
              ${group.name}
            </td>
            <td></td>
            <td>${i18nString9(UIStrings10.durationC)}</td>
          </tr>
          ${repeat3(group.ranges, (range) => html9`
            <tr>
              ${isClickable(range) ? html9`<td
                  tabindex=0
                  role=button
                  aria-expanded=false
                  @click=${onActivate}
                  @keydown=${onActivate}
                  class=network-fetch-timing-bar-clickable>
                    ${timeRangeTitle(range.name)}
                </td>` : html9`<td>
                    ${timeRangeTitle(range.name)}
                </td>`}
              <td>
                <div
                  class=network-timing-row
                  aria-label=${i18nString9(UIStrings10.startedAtS, { PH1: input.calculator.formatValue(range.start, 2) })}>
                    <span
                      class="network-timing-bar ${range.name}"
                      data-left=${scale * (range.start - input.startTime)}
                      data-right=${scale * (input.endTime - range.end)}>${"\u200B"}</span>
                </div>
              </td>
              <td>
                <div class=network-timing-bar-title>
                  ${i18n19.TimeUtilities.secondsToString(range.end - range.start, true)}
                </div>
              </td>
            </tr>
            ${range.name === "serviceworker-respondwith" && input.request.fetchedViaServiceWorker ? html9`
              <tr class="network-fetch-timing-bar-details network-fetch-timing-bar-details-collapsed">
                ${fetchDetailsTree()}
              </tr>` : nothing6}
            ${range.name === "serviceworker-routerevaluation" && routerDetails ? html9`
              <tr class="router-evaluation-timing-bar-details network-fetch-timing-bar-details-collapsed">
                ${routerDetailsTree(routerDetails)}
              </tr>` : nothing6}
          `)}
        `)}
        ${requestUnfinished ? html9`
          <tr>
            <td class=caution colspan=3>
              ${i18nString9(UIStrings10.cautionRequestIsNotFinishedYet)}
            </td>
          </tr>` : nothing6}
       <tr class=network-timing-footer>
         <td colspan=1>
           <devtools-link
             href='https://developer.chrome.com/docs/devtools/network/reference/#timing-explanation'
             class=devtools-link
             jslogcontext='explanation'>
               ${i18nString9(UIStrings10.explanation)}
           </devtools-link>
         <td></td>
         <td class=${input.wasThrottled ? "throttled" : ""} title=${ifDefined4(throttledRequestTitle)}>
           ${input.wasThrottled ? html9` <devtools-icon name=watch @click=${revealThrottled}></devtools-icon>` : nothing6}
           ${i18n19.TimeUtilities.secondsToString(input.totalDuration, true)}
         </td>
       </tr>
       <tr class=network-timing-table-header>
         <td colspan=3>
           <hr class=break />
         </td>
       </tr>
       <tr class=network-timing-table-header>
         <td>${i18nString9(UIStrings10.serverTiming)}</td>
         <td></td>
         <td>${i18nString9(UIStrings10.time)}</td>
       </tr>
       ${repeat3(serverTimings.filter((item4) => item4.metric.toLowerCase() !== "total"), addServerTiming)}
       ${repeat3(serverTimings.filter((item4) => item4.metric.toLowerCase() === "total"), addServerTiming)}
       ${serverTimings.length === 0 ? html9`
         <tr>
           <td colspan=3>
${uiI18n3.getFormatLocalizedStringTemplate(str_10, UIStrings10.duringDevelopmentYouCanUseSToAdd, { PH1: html9`<devtools-link href="https://web.dev/custom-metrics/#server-timing-api" .jslogContext=${"server-timing-api"}>${i18nString9(UIStrings10.theServerTimingApi)}</devtools-link>` })}
           </td>
         </tr>` : nothing6}
      </table>`, target, { container: { classes: ["resource-timing-view"] } });
};
var RequestTimingView = class _RequestTimingView extends UI10.Widget.VBox {
  #request;
  #calculator;
  #lastMinimumBoundary = -1;
  #view;
  constructor(target, view = DEFAULT_VIEW8) {
    super(target);
    this.#view = view;
  }
  static create(request, calculator) {
    const view = new _RequestTimingView();
    view.request = request;
    view.calculator = calculator;
    view.requestUpdate();
    return view;
  }
  performUpdate() {
    if (!this.#request || !this.#calculator) {
      return;
    }
    const timeRanges = NetworkTimeCalculator2.calculateRequestTimeRanges(this.#request, this.#calculator.minimumBoundary());
    const startTime = timeRanges.map((r) => r.start).reduce((a, b) => Math.min(a, b));
    const endTime = timeRanges.map((r) => r.end).reduce((a, b) => Math.max(a, b));
    const total = timeRanges.findLast((range) => range.name === NetworkTimeCalculator2.RequestTimeRangeNames.TOTAL);
    const totalDuration = total ? total?.end - total?.start : 0;
    const conditions = SDK9.NetworkManager.MultitargetNetworkManager.instance().appliedRequestConditions(this.#request);
    const input = {
      startTime,
      endTime,
      totalDuration,
      calculator: this.#calculator,
      request: this.#request,
      wasThrottled: conditions?.urlPattern ? conditions : void 0,
      timeRanges
    };
    this.#view(input, void 0, this.contentElement);
  }
  set request(request) {
    if (this.#request === request) {
      return;
    }
    if (this.isShowing()) {
      this.#request?.removeEventListener(SDK9.NetworkRequest.Events.TIMING_CHANGED, this.requestUpdate, this);
      this.#request?.removeEventListener(SDK9.NetworkRequest.Events.FINISHED_LOADING, this.requestUpdate, this);
    }
    this.#request = request;
    if (this.isShowing()) {
      this.#request.addEventListener(SDK9.NetworkRequest.Events.TIMING_CHANGED, this.requestUpdate, this);
      this.#request.addEventListener(SDK9.NetworkRequest.Events.FINISHED_LOADING, this.requestUpdate, this);
      this.requestUpdate();
    }
  }
  set calculator(calculator) {
    if (this.#calculator === calculator) {
      return;
    }
    if (this.isShowing()) {
      this.#calculator?.removeEventListener(
        NetworkTimeCalculator2.Events.BOUNDARIES_CHANGED,
        this.#boundaryChanged,
        this
      );
    }
    this.#calculator = calculator;
    if (this.isShowing()) {
      this.#calculator.addEventListener(NetworkTimeCalculator2.Events.BOUNDARIES_CHANGED, this.#boundaryChanged, this);
      this.requestUpdate();
    }
  }
  wasShown() {
    super.wasShown();
    this.#request?.addEventListener(SDK9.NetworkRequest.Events.TIMING_CHANGED, this.requestUpdate, this);
    this.#request?.addEventListener(SDK9.NetworkRequest.Events.FINISHED_LOADING, this.requestUpdate, this);
    this.#calculator?.addEventListener(NetworkTimeCalculator2.Events.BOUNDARIES_CHANGED, this.#boundaryChanged, this);
    this.requestUpdate();
  }
  willHide() {
    super.willHide();
    this.#request?.removeEventListener(SDK9.NetworkRequest.Events.TIMING_CHANGED, this.requestUpdate, this);
    this.#request?.removeEventListener(SDK9.NetworkRequest.Events.FINISHED_LOADING, this.requestUpdate, this);
    this.#calculator?.removeEventListener(NetworkTimeCalculator2.Events.BOUNDARIES_CHANGED, this.#boundaryChanged, this);
  }
  #boundaryChanged() {
    const minimumBoundary = this.#calculator?.minimumBoundary();
    if (minimumBoundary !== void 0 && minimumBoundary !== this.#lastMinimumBoundary) {
      this.#lastMinimumBoundary = minimumBoundary;
      this.requestUpdate();
    }
  }
};

// ../../front_end/panels/network/NetworkWaterfallColumn.ts
var { ref: ref3, styleMap } = Directives8;
var BAR_SPACING = 1;
var DEFAULT_VIEW9 = (input, output, target) => {
  const width = Math.max(0, input.width);
  const height = Math.max(0, input.height);
  const pixelRatio = Math.max(0, input.pixelRatio);
  render10(html10`
    <style>${networkWaterfallColumn_css_default}</style>
    <canvas
      tabindex="-1"
      width=${Math.round(width * pixelRatio)}
      height=${Math.round(height * pixelRatio)}
      style=${styleMap({ width: `${width}px`, height: `${height}px` })}
      @mousemove=${(event) => input.onMouseMove(event.offsetY, event.shiftKey)}
      @mouseleave=${input.onMouseLeave}
      @click=${(event) => {
    if (input.onClick(event.offsetY)) {
      event.consume(true);
    }
  }}
      ${ref3((e) => {
    output.canvas = e instanceof HTMLCanvasElement ? e : void 0;
  })}
    ></canvas>
  `, target);
};
var NetworkWaterfallColumn = class _NetworkWaterfallColumn extends UI11.Widget.VBox {
  #view;
  #viewOutput = {};
  #canvas;
  #canvasPosition;
  #leftPadding;
  #fontSize;
  #rightPadding;
  #scrollTop;
  #headerHeight;
  #calculator;
  #rowHeight;
  #offsetWidth;
  #offsetHeight;
  #startTime;
  #endTime;
  #popoverHelper;
  #nodes;
  #hoveredNode;
  #eventDividers;
  #styleForTimeRangeName;
  #styleForWaitingResourceType;
  #styleForDownloadingResourceType;
  #wiskerStyle;
  #hoverDetailsStyle;
  #pathForStyle;
  #textLayers;
  constructor(calculator, view = DEFAULT_VIEW9) {
    super();
    this.#view = view;
    this.#leftPadding = 5;
    this.#fontSize = 10;
    this.#rightPadding = 0;
    this.#scrollTop = 0;
    this.#headerHeight = 0;
    this.#calculator = calculator;
    this.#rowHeight = 0;
    this.#offsetWidth = 0;
    this.#offsetHeight = 0;
    this.#startTime = this.#calculator.minimumBoundary();
    this.#endTime = this.#calculator.maximumBoundary();
    this.#popoverHelper = new UI11.PopoverHelper.PopoverHelper(this.element, this.#getPopoverRequest.bind(this), "network.timing");
    this.#popoverHelper.setTimeout(300, 300);
    this.#nodes = [];
    this.#hoveredNode = null;
    this.#eventDividers = /* @__PURE__ */ new Map();
    this.#styleForTimeRangeName = _NetworkWaterfallColumn.buildRequestTimeRangeStyle();
    const resourceStyleTuple = _NetworkWaterfallColumn.#buildResourceTypeStyle();
    this.#styleForWaitingResourceType = resourceStyleTuple[0];
    this.#styleForDownloadingResourceType = resourceStyleTuple[1];
    const baseLineColor = ThemeSupport3.ThemeSupport.instance().getComputedValue("--sys-color-state-disabled");
    this.#wiskerStyle = { borderColor: baseLineColor, lineWidth: 1 };
    this.#hoverDetailsStyle = {
      fillStyle: baseLineColor,
      lineWidth: 1,
      borderColor: baseLineColor
    };
    this.#pathForStyle = /* @__PURE__ */ new Map();
    this.#textLayers = [];
    this.#renderCanvasContainer();
    this.#canvasPosition = this.#canvas?.getBoundingClientRect() ?? new DOMRect();
  }
  #renderCanvasContainer() {
    this.#view(
      {
        width: this.#offsetWidth,
        height: this.#offsetHeight,
        pixelRatio: window.devicePixelRatio,
        onMouseMove: (offsetY, shiftKey) => this.#setHoveredNode(this.getNodeFromPoint(offsetY), shiftKey),
        onMouseLeave: () => this.#setHoveredNode(null, false),
        onClick: (offsetY) => this.#setSelectedNode(this.getNodeFromPoint(offsetY))
      },
      this.#viewOutput,
      this.contentElement
    );
    if (this.#viewOutput.canvas) {
      this.#canvas = this.#viewOutput.canvas;
      this.setDefaultFocusedElement(this.#canvas);
    }
  }
  performUpdate() {
    this.update();
  }
  static buildRequestTimeRangeStyle() {
    const styleMap2 = /* @__PURE__ */ new Map();
    styleMap2.set(NetworkTimeCalculator3.RequestTimeRangeNames.CONNECTING, {
      fillStyle: RequestTimeRangeNameToColor[NetworkTimeCalculator3.RequestTimeRangeNames.CONNECTING]
    });
    styleMap2.set(NetworkTimeCalculator3.RequestTimeRangeNames.SSL, {
      fillStyle: RequestTimeRangeNameToColor[NetworkTimeCalculator3.RequestTimeRangeNames.SSL]
    });
    styleMap2.set(NetworkTimeCalculator3.RequestTimeRangeNames.DNS, {
      fillStyle: RequestTimeRangeNameToColor[NetworkTimeCalculator3.RequestTimeRangeNames.DNS]
    });
    styleMap2.set(NetworkTimeCalculator3.RequestTimeRangeNames.PROXY, {
      fillStyle: RequestTimeRangeNameToColor[NetworkTimeCalculator3.RequestTimeRangeNames.PROXY]
    });
    styleMap2.set(NetworkTimeCalculator3.RequestTimeRangeNames.BLOCKING, { fillStyle: "--network-waterfall-blocking" });
    styleMap2.set(NetworkTimeCalculator3.RequestTimeRangeNames.PUSH, {
      fillStyle: RequestTimeRangeNameToColor[NetworkTimeCalculator3.RequestTimeRangeNames.PUSH]
    });
    styleMap2.set(NetworkTimeCalculator3.RequestTimeRangeNames.QUEUEING, {
      fillStyle: RequestTimeRangeNameToColor[NetworkTimeCalculator3.RequestTimeRangeNames.QUEUEING],
      lineWidth: 2,
      borderColor: "lightgrey"
    });
    styleMap2.set(NetworkTimeCalculator3.RequestTimeRangeNames.RECEIVING, {
      fillStyle: RequestTimeRangeNameToColor[NetworkTimeCalculator3.RequestTimeRangeNames.RECEIVING],
      lineWidth: 2,
      borderColor: "#03A9F4"
    });
    styleMap2.set(NetworkTimeCalculator3.RequestTimeRangeNames.WAITING, {
      fillStyle: RequestTimeRangeNameToColor[NetworkTimeCalculator3.RequestTimeRangeNames.WAITING]
    });
    styleMap2.set(NetworkTimeCalculator3.RequestTimeRangeNames.RECEIVING_PUSH, {
      fillStyle: RequestTimeRangeNameToColor[NetworkTimeCalculator3.RequestTimeRangeNames.RECEIVING_PUSH]
    });
    styleMap2.set(NetworkTimeCalculator3.RequestTimeRangeNames.SERVICE_WORKER, {
      fillStyle: RequestTimeRangeNameToColor[NetworkTimeCalculator3.RequestTimeRangeNames.SERVICE_WORKER]
    });
    styleMap2.set(NetworkTimeCalculator3.RequestTimeRangeNames.SERVICE_WORKER_PREPARATION, {
      fillStyle: RequestTimeRangeNameToColor[NetworkTimeCalculator3.RequestTimeRangeNames.SERVICE_WORKER_PREPARATION]
    });
    styleMap2.set(NetworkTimeCalculator3.RequestTimeRangeNames.SERVICE_WORKER_RESPOND_WITH, {
      fillStyle: RequestTimeRangeNameToColor[NetworkTimeCalculator3.RequestTimeRangeNames.SERVICE_WORKER_RESPOND_WITH]
    });
    styleMap2.set(NetworkTimeCalculator3.RequestTimeRangeNames.SERVICE_WORKER_ROUTER_EVALUATION, {
      fillStyle: RequestTimeRangeNameToColor[NetworkTimeCalculator3.RequestTimeRangeNames.SERVICE_WORKER_ROUTER_EVALUATION]
    });
    styleMap2.set(NetworkTimeCalculator3.RequestTimeRangeNames.SERVICE_WORKER_CACHE_LOOKUP, {
      fillStyle: RequestTimeRangeNameToColor[NetworkTimeCalculator3.RequestTimeRangeNames.SERVICE_WORKER_CACHE_LOOKUP]
    });
    return styleMap2;
  }
  static #buildResourceTypeStyle() {
    const baseResourceTypeColors = /* @__PURE__ */ new Map([
      ["document", "hsl(215, 100%, 80%)"],
      ["font", "hsl(8, 100%, 80%)"],
      ["media", "hsl(90, 50%, 80%)"],
      ["image", "hsl(90, 50%, 80%)"],
      ["script", "hsl(31, 100%, 80%)"],
      ["stylesheet", "hsl(272, 64%, 80%)"],
      ["texttrack", "hsl(8, 100%, 80%)"],
      ["websocket", "hsl(0, 0%, 95%)"],
      ["xhr", "hsl(53, 100%, 80%)"],
      ["fetch", "hsl(53, 100%, 80%)"],
      ["other", "hsl(0, 0%, 95%)"]
    ]);
    const waitingStyleMap = /* @__PURE__ */ new Map();
    const downloadingStyleMap = /* @__PURE__ */ new Map();
    for (const resourceType of Object.values(Common10.ResourceType.resourceTypes)) {
      const color = baseResourceTypeColors.get(resourceType.name()) ?? baseResourceTypeColors.get("other") ?? "";
      const borderColor = toBorderColor(color);
      waitingStyleMap.set(resourceType, { fillStyle: toWaitingColor(color), lineWidth: 1, borderColor });
      downloadingStyleMap.set(resourceType, { fillStyle: color, lineWidth: 1, borderColor });
    }
    return [waitingStyleMap, downloadingStyleMap];
    function toBorderColor(color) {
      const parsedColor = Common10.Color.parse(color)?.as(Common10.Color.Format.HSL);
      if (!parsedColor) {
        return "";
      }
      let { s, l } = parsedColor;
      s /= 2;
      l -= Math.min(l, 0.2);
      return new Common10.Color.HSL(parsedColor.h, s, l, parsedColor.alpha).asString();
    }
    function toWaitingColor(color) {
      const parsedColor = Common10.Color.parse(color)?.as(Common10.Color.Format.HSL);
      if (!parsedColor) {
        return "";
      }
      let { l } = parsedColor;
      l *= 1.1;
      return new Common10.Color.HSL(parsedColor.h, parsedColor.s, l, parsedColor.alpha).asString();
    }
  }
  #resetPaths() {
    this.#pathForStyle.clear();
    this.#pathForStyle.set(this.#wiskerStyle, new Path2D());
    this.#styleForTimeRangeName.forEach((style) => this.#pathForStyle.set(style, new Path2D()));
    this.#styleForWaitingResourceType.forEach((style) => this.#pathForStyle.set(style, new Path2D()));
    this.#styleForDownloadingResourceType.forEach((style) => this.#pathForStyle.set(style, new Path2D()));
    this.#pathForStyle.set(this.#hoverDetailsStyle, new Path2D());
  }
  willHide() {
    this.#popoverHelper.hidePopover();
    super.willHide();
  }
  wasShown() {
    super.wasShown();
    this.update();
  }
  #getPopoverRequest(event) {
    if (event instanceof KeyboardEvent) {
      return null;
    }
    if (!this.#hoveredNode) {
      return null;
    }
    const request = this.#hoveredNode.request();
    if (!request) {
      return null;
    }
    const useTimingBars = !Common10.Settings.Settings.instance().resolve(Settings7.NetworkSettings.colorCodeResourceTypesSettingDescriptor).get() && !this.#calculator.startAtZero;
    let range;
    let start;
    let end;
    if (useTimingBars) {
      range = NetworkTimeCalculator3.calculateRequestTimeRanges(request, 0).find((data) => data.name === NetworkTimeCalculator3.RequestTimeRangeNames.TOTAL);
      start = this.#timeToPosition(range.start);
      end = this.#timeToPosition(range.end);
    } else {
      range = this.#getSimplifiedBarRange(request, 0);
      start = range.start;
      end = range.end;
    }
    if (end - start < 50) {
      const halfWidth = (end - start) / 2;
      start = start + halfWidth - 25;
      end = end - halfWidth + 25;
    }
    if (event.clientX < this.#canvasPosition.left + start || event.clientX > this.#canvasPosition.left + end) {
      return null;
    }
    const rowIndex = this.#nodes.findIndex((node) => node.hovered());
    const barHeight = this.#getBarHeight(range.name);
    const y = this.#headerHeight + (this.#rowHeight * rowIndex - this.#scrollTop) + (this.#rowHeight - barHeight) / 2;
    if (event.clientY < this.#canvasPosition.top + y || event.clientY > this.#canvasPosition.top + y + barHeight) {
      return null;
    }
    const anchorBox = this.element.boxInWindow();
    anchorBox.x += start;
    anchorBox.y += y;
    anchorBox.width = end - start;
    anchorBox.height = barHeight;
    return {
      box: anchorBox,
      show: async (popover) => {
        const content = RequestTimingView.create(request, this.#calculator);
        await content.updateComplete;
        content.show(popover.contentElement);
        return true;
      }
    };
  }
  #setHoveredNode(node, highlightInitiatorChain) {
    if (this.#hoveredNode) {
      this.#hoveredNode.setHovered(false, false);
    }
    this.#hoveredNode = node;
    if (this.#hoveredNode) {
      this.#hoveredNode.setHovered(true, highlightInitiatorChain);
    }
  }
  #setSelectedNode(node) {
    if (node?.dataGrid) {
      node.select();
      node.dataGrid.element.focus();
      return true;
    }
    return false;
  }
  setRowHeight(height) {
    this.#rowHeight = height;
  }
  setHeaderHeight(height) {
    this.#headerHeight = height;
  }
  setRightPadding(padding) {
    this.#rightPadding = padding;
    this.#calculateCanvasSize();
  }
  setCalculator(calculator) {
    this.#calculator = calculator;
  }
  getNodeFromPoint(y) {
    if (y <= this.#headerHeight) {
      return null;
    }
    return this.#nodes[Math.floor((this.#scrollTop + y - this.#headerHeight) / this.#rowHeight)];
  }
  scheduleDraw() {
    this.requestUpdate();
  }
  update(scrollTop, eventDividers, nodes) {
    if (scrollTop !== void 0 && this.#scrollTop !== scrollTop) {
      this.#popoverHelper.hidePopover();
      this.#scrollTop = scrollTop;
    }
    if (nodes) {
      this.#nodes = nodes;
      this.#calculateCanvasSize();
    }
    if (eventDividers !== void 0) {
      this.#eventDividers = eventDividers;
    }
    this.#startTime = this.#calculator.minimumBoundary();
    this.#endTime = this.#calculator.maximumBoundary();
    this.#renderCanvasContainer();
    this.#resetPaths();
    this.#textLayers = [];
    this.#draw();
  }
  onResize() {
    super.onResize();
    this.#calculateCanvasSize();
    this.scheduleDraw();
  }
  #calculateCanvasSize() {
    this.#offsetWidth = this.contentElement.offsetWidth - this.#rightPadding;
    this.#offsetHeight = this.contentElement.offsetHeight;
    this.#calculator.setDisplayWidth(this.#offsetWidth);
    this.#canvasPosition = this.#canvas?.getBoundingClientRect() ?? new DOMRect();
  }
  #timeToPosition(time) {
    const availableWidth = this.#offsetWidth - this.#leftPadding;
    const timeToPixel = availableWidth / (this.#endTime - this.#startTime);
    return Math.floor(this.#leftPadding + (time - this.#startTime) * timeToPixel);
  }
  didDrawForTest() {
  }
  #draw() {
    const useTimingBars = !Common10.Settings.Settings.instance().resolve(Settings7.NetworkSettings.colorCodeResourceTypesSettingDescriptor).get() && !this.#calculator.startAtZero;
    const nodes = this.#nodes;
    const context = this.#canvas.getContext("2d");
    if (!context) {
      return;
    }
    context.reset();
    context.save();
    context.scale(window.devicePixelRatio, window.devicePixelRatio);
    context.translate(0, this.#headerHeight);
    context.rect(0, 0, this.#offsetWidth, this.#offsetHeight);
    context.clip();
    const firstRequestIndex = Math.floor(this.#scrollTop / this.#rowHeight);
    const lastRequestIndex = Math.min(nodes.length, firstRequestIndex + Math.ceil(this.#offsetHeight / this.#rowHeight));
    for (let i = firstRequestIndex; i < lastRequestIndex; i++) {
      const rowOffset = this.#rowHeight * i;
      const node = nodes[i];
      this.#decorateRow(context, node, rowOffset - this.#scrollTop);
      let drawNodes = [];
      if (node.hasChildren() && !node.expanded) {
        drawNodes = node.flatChildren();
      }
      drawNodes.push(node);
      for (const drawNode of drawNodes) {
        if (useTimingBars) {
          this.#buildTimingBarLayers(drawNode, rowOffset - this.#scrollTop);
        } else {
          this.#buildSimplifiedBarLayers(context, drawNode, rowOffset - this.#scrollTop);
        }
      }
    }
    this.#drawLayers(context, useTimingBars);
    context.save();
    context.fillStyle = ThemeSupport3.ThemeSupport.instance().getComputedValue("--sys-color-state-disabled");
    for (const textData of this.#textLayers) {
      context.fillText(textData.text, textData.x, textData.y);
    }
    context.restore();
    this.#drawEventDividers(context);
    context.restore();
    const freeZoneAtLeft = 75;
    const freeZoneAtRight = 18;
    const dividersData = PerfUI3.TimelineGrid.TimelineGrid.calculateGridOffsets(this.#calculator);
    PerfUI3.TimelineGrid.TimelineGrid.drawCanvasGrid(context, dividersData);
    PerfUI3.TimelineGrid.TimelineGrid.drawCanvasHeaders(
      context,
      dividersData,
      (time) => this.#calculator.formatValue(time, dividersData.precision),
      this.#fontSize,
      this.#headerHeight,
      freeZoneAtLeft
    );
    context.save();
    context.scale(window.devicePixelRatio, window.devicePixelRatio);
    context.clearRect(this.#offsetWidth - freeZoneAtRight, 0, freeZoneAtRight, this.#headerHeight);
    context.restore();
    this.didDrawForTest();
  }
  #drawLayers(context, useTimingBars) {
    for (const entry of this.#pathForStyle) {
      const style = entry[0];
      const path = entry[1];
      context.save();
      context.beginPath();
      if (style.lineWidth) {
        context.lineWidth = style.lineWidth;
        if (style.borderColor) {
          context.strokeStyle = style.borderColor;
        }
        context.stroke(path);
      }
      if (style.fillStyle) {
        context.fillStyle = useTimingBars ? ThemeSupport3.ThemeSupport.instance().getComputedValue(style.fillStyle) : style.fillStyle;
        context.fill(path);
      }
      context.restore();
    }
  }
  #drawEventDividers(context) {
    context.save();
    context.lineWidth = 1;
    for (const color of this.#eventDividers.keys()) {
      context.strokeStyle = color;
      for (const time of this.#eventDividers.get(color) || []) {
        context.beginPath();
        const x = this.#timeToPosition(time);
        context.moveTo(x, 0);
        context.lineTo(x, this.#offsetHeight);
      }
      context.stroke();
    }
    context.restore();
  }
  #getBarHeight(type) {
    switch (type) {
      case NetworkTimeCalculator3.RequestTimeRangeNames.CONNECTING:
      case NetworkTimeCalculator3.RequestTimeRangeNames.SSL:
      case NetworkTimeCalculator3.RequestTimeRangeNames.DNS:
      case NetworkTimeCalculator3.RequestTimeRangeNames.PROXY:
      case NetworkTimeCalculator3.RequestTimeRangeNames.BLOCKING:
      case NetworkTimeCalculator3.RequestTimeRangeNames.PUSH:
      case NetworkTimeCalculator3.RequestTimeRangeNames.QUEUEING:
        return 7;
      default:
        return 13;
    }
  }
  // Used when `network-color-code-resource-types` is true
  #getSimplifiedBarRange(request, borderOffset) {
    const drawWidth = this.#offsetWidth - this.#leftPadding;
    const percentages = this.#calculator.computeBarGraphPercentages(request);
    return {
      start: this.#leftPadding + Math.floor(percentages.start / 100 * drawWidth) + borderOffset,
      mid: this.#leftPadding + Math.floor(percentages.middle / 100 * drawWidth) + borderOffset,
      end: this.#leftPadding + Math.floor(percentages.end / 100 * drawWidth) + borderOffset
    };
  }
  // Used when `network-color-code-resource-types` is true
  #buildSimplifiedBarLayers(context, node, y) {
    const request = node.request();
    if (!request) {
      return;
    }
    const borderWidth = 1;
    const borderOffset = borderWidth % 2 === 0 ? 0 : 0.5;
    const ranges = this.#getSimplifiedBarRange(request, borderOffset);
    const height = this.#getBarHeight();
    y += Math.floor(this.#rowHeight / 2 - height / 2 + borderWidth) - borderWidth / 2;
    const waitingStyle = this.#styleForWaitingResourceType.get(request.resourceType());
    const waitingPath = this.#pathForStyle.get(waitingStyle);
    waitingPath.rect(ranges.start, y, ranges.mid - ranges.start, height - borderWidth);
    const barWidth = Math.max(2, ranges.end - ranges.mid);
    const downloadingStyle = this.#styleForDownloadingResourceType.get(request.resourceType());
    const downloadingPath = this.#pathForStyle.get(downloadingStyle);
    downloadingPath.rect(ranges.mid, y, barWidth, height - borderWidth);
    let labels = null;
    if (node.hovered()) {
      labels = this.#calculator.computeBarGraphLabels(request);
      const barDotLineLength = 10;
      const leftLabelWidth = context.measureText(labels.left).width;
      const rightLabelWidth = context.measureText(labels.right).width;
      const hoverLinePath = this.#pathForStyle.get(this.#hoverDetailsStyle);
      if (leftLabelWidth < ranges.mid - ranges.start) {
        const midBarX = ranges.start + (ranges.mid - ranges.start - leftLabelWidth) / 2;
        this.#textLayers.push({ text: labels.left, x: midBarX, y: y + this.#fontSize });
      } else if (barDotLineLength + leftLabelWidth + this.#leftPadding < ranges.start) {
        this.#textLayers.push(
          { text: labels.left, x: ranges.start - leftLabelWidth - barDotLineLength - 1, y: y + this.#fontSize }
        );
        hoverLinePath.moveTo(ranges.start - barDotLineLength, y + Math.floor(height / 2));
        hoverLinePath.arc(ranges.start, y + Math.floor(height / 2), 2, 0, 2 * Math.PI);
        hoverLinePath.moveTo(ranges.start - barDotLineLength, y + Math.floor(height / 2));
        hoverLinePath.lineTo(ranges.start, y + Math.floor(height / 2));
      }
      const endX = ranges.mid + barWidth + borderOffset;
      if (rightLabelWidth < endX - ranges.mid) {
        const midBarX = ranges.mid + (endX - ranges.mid - rightLabelWidth) / 2;
        this.#textLayers.push({ text: labels.right, x: midBarX, y: y + this.#fontSize });
      } else if (endX + barDotLineLength + rightLabelWidth < this.#offsetWidth - this.#leftPadding) {
        this.#textLayers.push({ text: labels.right, x: endX + barDotLineLength + 1, y: y + this.#fontSize });
        hoverLinePath.moveTo(endX, y + Math.floor(height / 2));
        hoverLinePath.arc(endX, y + Math.floor(height / 2), 2, 0, 2 * Math.PI);
        hoverLinePath.moveTo(endX, y + Math.floor(height / 2));
        hoverLinePath.lineTo(endX + barDotLineLength, y + Math.floor(height / 2));
      }
    }
    if (!this.#calculator.startAtZero) {
      const queueingRange = NetworkTimeCalculator3.calculateRequestTimeRanges(request, 0).find((data) => data.name === NetworkTimeCalculator3.RequestTimeRangeNames.TOTAL);
      const leftLabelWidth = labels ? context.measureText(labels.left).width : 0;
      const leftTextPlacedInBar = leftLabelWidth < ranges.mid - ranges.start;
      const wiskerTextPadding = 13;
      const textOffset = labels && !leftTextPlacedInBar ? leftLabelWidth + wiskerTextPadding : 0;
      const queueingStart = this.#timeToPosition(queueingRange.start);
      if (ranges.start - textOffset > queueingStart) {
        const wiskerPath = this.#pathForStyle.get(this.#wiskerStyle);
        wiskerPath.moveTo(queueingStart, y + Math.floor(height / 2));
        wiskerPath.lineTo(ranges.start - textOffset, y + Math.floor(height / 2));
        const wiskerHeight = height / 2;
        wiskerPath.moveTo(queueingStart + borderOffset, y + wiskerHeight / 2);
        wiskerPath.lineTo(queueingStart + borderOffset, y + height - wiskerHeight / 2 - 1);
      }
    }
  }
  #buildTimingBarLayers(node, y) {
    const request = node.request();
    if (!request) {
      return;
    }
    const ranges = NetworkTimeCalculator3.calculateRequestTimeRanges(request, 0);
    let index = 0;
    for (const range of ranges) {
      if (range.name === NetworkTimeCalculator3.RequestTimeRangeNames.TOTAL || range.name === NetworkTimeCalculator3.RequestTimeRangeNames.SENDING || range.end - range.start === 0) {
        continue;
      }
      const style = this.#styleForTimeRangeName.get(range.name);
      if (!style) {
        continue;
      }
      const path = this.#pathForStyle.get(style);
      if (!path) {
        continue;
      }
      const lineWidth = style.lineWidth || 0;
      const height = this.#getBarHeight(range.name);
      const middleBarY = y + Math.floor(this.#rowHeight / 2 - height / 2) + lineWidth / 2;
      const start = this.#timeToPosition(range.start);
      const end = this.#timeToPosition(range.end);
      path.rect(start + index * BAR_SPACING, middleBarY, end - start, height - lineWidth);
      index++;
    }
  }
  #decorateRow(context, node, y) {
    const nodeBgColorId = node.backgroundColor();
    context.save();
    context.beginPath();
    context.fillStyle = ThemeSupport3.ThemeSupport.instance().getComputedValue(nodeBgColorId);
    context.rect(0, y, this.#offsetWidth, this.#rowHeight);
    context.fill();
    context.restore();
  }
};

// ../../front_end/panels/network/RequestInitiatorView.ts
var RequestInitiatorView_exports = {};
__export(RequestInitiatorView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW10,
  RequestInitiatorView: () => RequestInitiatorView
});
import * as i18n21 from "../../core/i18n/i18n.js";
import * as SDK10 from "../../core/sdk/sdk.js";
import * as Bindings2 from "../../models/bindings/bindings.js";
import * as Logs4 from "../../models/logs/logs.js";
import * as Components2 from "../../ui/legacy/components/utils/utils.js";
import * as UI12 from "../../ui/legacy/legacy.js";
import { Directives as Directives9, html as html11, nothing as nothing7, render as render11 } from "../../ui/lit/lit.js";
import * as VisualLogging9 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/network/requestInitiatorView.css.js
var requestInitiatorView_css_default = `/*
 * Copyright 2019 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .request-initiator-view-tree {
    display: flex;
    margin: var(--sys-size-4);
  }
}

/*# sourceURL=${import.meta.resolve("./requestInitiatorView.css")} */`;

// gen/front_end/panels/network/requestInitiatorViewTree.css.js
var requestInitiatorViewTree_css_default = `/*
 * Copyright 2019 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.request-initiator-view-tree {
  user-select: text;

  & .fill {
    right: calc(-1 * var(--sys-size-4)); /* Same as the margin in .request-initiator-view but negative. */
  }
}

.request-initiator-view-section-title {
  font-weight: bold;
  padding: var(--sys-size-3);
}

.console-origin-label {
  color: var(--sys-color-token-subtle);
  padding: var(--sys-size-2) var(--sys-size-3) var(--sys-size-2) var(--sys-size-9);
}

.request-initiator-view-section-title:focus-visible {
  background-color: var(--sys-color-state-focus-highlight);
  outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
  outline-offset: calc(-1 * var(--sys-size-2));
}

@media (forced-colors: active) {
  .request-initiator-view-section-title:focus-visible {
    forced-color-adjust: none;
    background-color: Highlight;
    color: HighlightText;
  }
}

/*# sourceURL=${import.meta.resolve("./requestInitiatorViewTree.css")} */`;

// ../../front_end/panels/network/RequestInitiatorView.ts
var { widget: widget4 } = UI12.Widget;
var UIStrings11 = {
  /**
   * @description Text in Request Initiator View of the Network panel if the request has no initiator data
   */
  noInitiator: "No initiator data",
  /**
   * @description Title of a section in Request Initiator view of the Network Panel
   */
  requestCallStack: "Request call stack",
  /**
   * @description Title of a section in Request Initiator view of the Network Panel
   */
  requestInitiatorChain: "Request initiator chain",
  /**
   * @description Label shown in the initiator chain when a request was initiated from the Console.
   */
  console: "Console"
};
var str_11 = i18n21.i18n.registerUIStrings("panels/network/RequestInitiatorView.ts", UIStrings11);
var i18nString10 = i18n21.i18n.getLocalizedString.bind(void 0, str_11);
var MAX_URL_LENGTH = 150;
function trimUrl(url) {
  if (url.length <= MAX_URL_LENGTH) {
    return url;
  }
  const halfMaxLength = Math.floor(MAX_URL_LENGTH / 2);
  return url.substring(0, halfMaxLength) + "\u2026" + url.substring(url.length - halfMaxLength);
}
var DEFAULT_VIEW10 = (input, _output, target) => {
  const renderOptions = { container: { attributes: { jslog: `${VisualLogging9.pane("initiator").track({ resize: true })}` } } };
  const hasInitiatorData = input.initiatorGraph.initiators.size > 1 || input.initiatorGraph.initiated.size > 1 || input.stackTrace;
  if (!hasInitiatorData) {
    render11(html11`
      <style>${requestInitiatorView_css_default}</style>
      <div class="empty-view" style="display: flex; justify-content: center; align-items: center; height: 100%; color: var(--sys-color-token-subtle);">
        ${i18nString10(UIStrings11.noInitiator)}
      </div>
    `, target, renderOptions);
    return;
  }
  const renderStackTraceSection = () => {
    if (!input.stackTrace) {
      return html11`${nothing7}`;
    }
    return html11`
      <li role="treeitem" class="request-initiator-view-section-title" aria-expanded="true" open>
        ${i18nString10(UIStrings11.requestCallStack)}
        <ul role="group">
          <li role="treeitem">
            ${widget4(Components2.JSPresentationUtils.StackTracePreviewContent, {
      options: { tabStops: true },
      stackTrace: input.stackTrace
    })}
          </li>
          ${input.isConsoleOriginated ? html11`
            <li role="treeitem" class="console-origin-label">
              ${i18nString10(UIStrings11.console)}
            </li>
          ` : nothing7}
        </ul>
      </li>
    `;
  };
  const renderInitiatorNodes = (initiators, index, initiated, visited) => {
    if (index >= initiators.length) {
      return html11`${nothing7}`;
    }
    const request = initiators[index];
    const isCurrentRequest = index === initiators.length - 1;
    const hasFurtherInitiatedNodes = index + 1 < initiators.length;
    const renderedChildren = isCurrentRequest ? renderInitiatedNodes(initiated, request, visited) : nothing7;
    const url = request.url();
    const title = url.length < 2e3 ? url : void 0;
    return html11`
          <li role="treeitem" ?selected=${isCurrentRequest} aria-expanded="true" open>
            <span style=${isCurrentRequest ? "font-weight: bold" : ""} title=${Directives9.ifDefined(title)}>
              ${trimUrl(url)}
            </span>
            ${hasFurtherInitiatedNodes || renderedChildren !== nothing7 ? html11`
              <ul role="group">
                ${renderInitiatorNodes(initiators, index + 1, initiated, visited)}
                ${renderedChildren}
              </ul>` : nothing7}
          </li>`;
  };
  const renderInitiatedNodes = (initiated, parentRequest, visited) => {
    const children = [];
    for (const [request, initiator] of initiated) {
      if (initiator === parentRequest) {
        children.push(request);
      }
    }
    if (children.length === 0) {
      return nothing7;
    }
    return html11`
      ${children.map((child) => {
      const shouldRecurse = !visited.has(child);
      if (shouldRecurse) {
        visited.add(child);
      }
      const renderedChildren = shouldRecurse ? renderInitiatedNodes(initiated, child, visited) : nothing7;
      const url = child.url();
      const title = url.length < 2e3 ? url : void 0;
      return html11`
        <li role="treeitem" aria-expanded="true" open>
          <span title=${Directives9.ifDefined(title)}>
            ${trimUrl(url)}
          </span>
          ${renderedChildren !== nothing7 ? html11`<ul role="group">${renderedChildren}</ul>` : nothing7}
        </li>
      `;
    })}
    `;
  };
  const renderInitiatorChain = (initiatorGraph) => {
    const initiators = Array.from(initiatorGraph.initiators).reverse();
    const visited = /* @__PURE__ */ new Set();
    visited.add(input.request);
    const hasInitiatorChain2 = initiators.length > 0;
    return html11`
      <li role="treeitem" class="request-initiator-view-section-title" aria-expanded="true" open>
        ${i18nString10(UIStrings11.requestInitiatorChain)}
        ${hasInitiatorChain2 ? html11`
          <ul role="group">
            ${input.isConsoleOriginated ? html11`
              <li role="treeitem" aria-expanded="true" open>
                <span>${i18nString10(UIStrings11.console)}</span>
                <ul role="group">
                  ${renderInitiatorNodes(initiators, 0, initiatorGraph.initiated, visited)}
                </ul>
              </li>` : renderInitiatorNodes(initiators, 0, initiatorGraph.initiated, visited)}
          </ul>` : nothing7}
      </li>`;
  };
  const hasInitiatorChain = input.initiatorGraph.initiators.size > 1 || input.initiatorGraph.initiated.size > 1 || input.isConsoleOriginated;
  render11(html11`
    <style>${requestInitiatorView_css_default}</style>
    <div class="request-initiator-view-tree" jslog=${VisualLogging9.tree("initiator-tree")}>
      <devtools-tree .template=${html11`
        <style>${requestInitiatorViewTree_css_default}</style>
        ${input.stackTrace || hasInitiatorChain ? html11`
          <ul role="tree">
            ${renderStackTraceSection()}
            ${hasInitiatorChain ? renderInitiatorChain(input.initiatorGraph) : nothing7}
          </ul>` : nothing7}
      `}></devtools-tree>
    </div>
  `, target, renderOptions);
};
var RequestInitiatorView = class extends UI12.Widget.VBox {
  #request;
  #view;
  constructor(request, view = DEFAULT_VIEW10) {
    super(request instanceof HTMLElement ? request : void 0);
    if (request && !(request instanceof HTMLElement)) {
      this.#request = request;
    }
    this.#view = view;
  }
  get request() {
    return this.#request;
  }
  set request(request) {
    if (this.#request === request) {
      return;
    }
    this.#request = request;
    if (this.isShowing()) {
      this.requestUpdate();
    }
  }
  static async createStackTracePreview(request, linkifier, focusableLink) {
    const initiator = request.initiator();
    if (!initiator?.stack) {
      return null;
    }
    const targetManager = SDK10.TargetManager.TargetManager.instance();
    const networkManager = SDK10.NetworkManager.NetworkManager.forRequest(request);
    const target = networkManager?.target() ?? targetManager.primaryPageTarget() ?? targetManager.rootTarget();
    let stackTrace = null;
    const preview = new Components2.JSPresentationUtils.StackTracePreviewContent();
    preview.options = { tabStops: focusableLink };
    if (target) {
      stackTrace = await Bindings2.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().createStackTraceFromProtocolRuntime(initiator.stack, target);
      preview.stackTrace = stackTrace;
    }
    return { preview, stackTrace };
  }
  async performUpdate() {
    if (!this.#request) {
      return;
    }
    const initiatorGraph = Logs4.NetworkLog.NetworkLog.instance().initiatorGraphForRequest(this.#request);
    const targetManager = SDK10.TargetManager.TargetManager.instance();
    const networkManager = SDK10.NetworkManager.NetworkManager.forRequest(this.#request);
    const target = networkManager?.target() ?? targetManager.primaryPageTarget() ?? targetManager.rootTarget();
    const rawStack = this.#request.initiator()?.stack;
    let stackTrace = null;
    if (rawStack && target) {
      stackTrace = await Bindings2.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().createStackTraceFromProtocolRuntime(rawStack, target);
    }
    const isConsoleOriginated = NetworkRequestNode.isConsoleOriginated(this.#request);
    const viewInput = {
      initiatorGraph,
      stackTrace,
      request: this.#request,
      isConsoleOriginated
    };
    this.#view(
      viewInput,
      /* output= */
      void 0,
      this.contentElement
    );
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
};

// ../../front_end/panels/network/NetworkLogViewColumns.ts
var UIStrings12 = {
  /**
   * @description Data grid name for network log data grids.
   */
  networkLog: "Network Log",
  /**
   * @description Inner element text content in Network Log View Columns of the Network panel
   */
  waterfall: "Waterfall",
  /**
   * @description A context menu item in the Network Log View Columns of the Network panel
   */
  responseHeaders: "Response headers",
  /**
   * @description A context menu item in the Network Log View Columns of the Network panel
   */
  requestHeaders: "Request headers",
  /**
   * @description Text in Network Log View Columns of the Network panel
   */
  manageHeaderColumns: "Manage Header Columns\u2026",
  /**
   * @description Column header for the request start time column in network log table of the Network panel.
   */
  startTime: "Start time",
  /**
   * @description Column header for the response time column in network log table of the Network panel.
   */
  responseTime: "Response time",
  /**
   * @description Column header for the request end time column in network log table of the Network panel.
   */
  endTime: "End time",
  /**
   * @description Column header for the total request duration column in network log table of the Network panel.
   */
  totalDuration: "Total duration",
  /**
   * @description Column header for the request latency column in network log table of the Network panel.
   */
  latency: "Latency",
  /**
   * @description Column header for the request name column in network log table of the Network panel.
   */
  name: "Name",
  /**
   * @description Column header for the request URL path column in network log table of the Network panel.
   */
  path: "Path",
  /**
   * @description Column header for the full request URL column in network log table of the Network panel.
   */
  url: "URL",
  /**
   * @description Column header for the request index number column in network log table of the Network panel.
   */
  requestNumber: "Request #",
  /**
   * @description Column header for the HTTP request method column in network log table of the Network panel.
   */
  method: "Method",
  /**
   * @description Column header for the HTTP response status code column in network log table of the Network panel.
   */
  status: "Status",
  /**
   * @description Column header for the HTTP response status text column in network log table of the Network panel.
   */
  text: "Text",
  /**
   * @description Column header for the network transport protocol column in network log table of the Network panel.
   */
  protocol: "Protocol",
  /**
   * @description Column header for the URL scheme column in network log table of the Network panel.
   */
  scheme: "Scheme",
  /**
   * @description Column header for the request target domain column in network log table of the Network panel.
   */
  domain: "Domain",
  /**
   * @description Column header for the remote IP address column in network log table of the Network panel.
   */
  remoteAddress: "Remote address",
  /**
   * @description Column header for the resource MIME type or category column in network log table of the Network panel.
   */
  type: "Type",
  /**
   * @description Column header for the request initiator column in network log table of the Network panel.
   */
  initiator: "Initiator",
  /**
   * @description Column header for the override status column in network log table of the Network panel.
   */
  hasOverrides: "Has overrides",
  /**
   * @description Column header for the initiator IP address space column in network log table of the Network panel.
   */
  initiatorAddressSpace: "Initiator address space",
  /**
   * @description Column header for the request cookie count column in network log table of the Network panel.
   */
  cookies: "Cookies",
  /**
   * @description Column header for the set cookies count column in network log table of the Network panel.
   */
  setCookies: "Set cookies",
  /**
   * @description Column header for the request transfer and resource size column in network log table of the Network panel.
   */
  size: "Size",
  /**
   * @description Column header for the resource decoded content size column in network log table of the Network panel.
   */
  content: "Content",
  /**
   * @description Column header for the total request duration column in network log table of the Network panel.
   */
  time: "Time",
  /**
   * @description Column header for the request fetch priority column in network log table of the Network panel.
   */
  priority: "Priority",
  /**
   * @description Column header for the connection ID column in network log table of the Network panel.
   */
  connectionId: "Connection ID",
  /**
   * @description Column header for the remote IP address space column in network log table of the Network panel.
   */
  remoteAddressSpace: "Remote address space",
  /**
   * @description Column header for the ad-related status column in network log table of the Network panel.
   */
  isAdRelated: "Is ad-related",
  /**
   * @description Column header for the render-blocking status column in network log table of the Network panel.
   */
  renderBlocking: "Render-blocking",
  /**
   * @description Column header for the preloaded status column in network log table of the Network panel.
   */
  isPreloaded: "Preloaded",
  /**
   * @description Column header for the execution context column in network log table of the Network panel.
   */
  executionContext: "Execution context"
};
var str_12 = i18n23.i18n.registerUIStrings("panels/network/NetworkLogViewColumns.ts", UIStrings12);
var i18nString11 = i18n23.i18n.getLocalizedString.bind(void 0, str_12);
var i18nLazyString2 = i18n23.i18n.getLazilyComputedLocalizedString.bind(void 0, str_12);
var NetworkLogViewColumns = class _NetworkLogViewColumns {
  networkLogView;
  persistentSettings;
  networkLogLargeRowsSetting;
  eventDividers;
  eventDividersShown;
  gridMode;
  columns;
  waterfallRequestsAreStale;
  waterfallScrollerWidthIsStale;
  popupLinkifier;
  #largeRowsListener;
  #onThemeChange = () => {
    this.scheduleRefresh();
  };
  calculatorsMap;
  lastWheelTime;
  #dataGrid;
  #isWaterfallVisible = false;
  waterfallColumn;
  activeScroller;
  dataGridScroller;
  waterfallScroller;
  waterfallScrollerContent;
  waterfallHeaderElement;
  waterfallColumnSortIcon;
  activeWaterfallSortId;
  popoverHelper;
  hasScrollerTouchStarted;
  scrollerTouchStartPos;
  constructor(networkLogView, timeCalculator, durationCalculator, networkLogLargeRowsSetting) {
    this.networkLogView = networkLogView;
    this.persistentSettings = Common11.Settings.Settings.instance().createSetting("network-log-columns", {});
    this.networkLogLargeRowsSetting = networkLogLargeRowsSetting;
    this.#largeRowsListener = this.networkLogLargeRowsSetting.addChangeListener(this.updateRowsSize, this);
    this.eventDividers = /* @__PURE__ */ new Map();
    this.eventDividersShown = false;
    this.gridMode = true;
    this.columns = [];
    this.waterfallRequestsAreStale = false;
    this.waterfallScrollerWidthIsStale = true;
    this.popupLinkifier = new Components3.Linkifier.Linkifier();
    this.calculatorsMap = /* @__PURE__ */ new Map();
    this.calculatorsMap.set("Time" /* TIME */, timeCalculator);
    this.calculatorsMap.set("Duration" /* DURATION */, durationCalculator);
    this.lastWheelTime = 0;
    this.setupDataGrid();
    this.setupWaterfall();
    ThemeSupport5.ThemeSupport.instance().addEventListener(ThemeSupport5.ThemeChangeEvent.eventName, this.#onThemeChange);
  }
  /** Removes the listeners on settings and on the theme. */
  dispose() {
    Common11.EventTarget.removeEventListeners([this.#largeRowsListener]);
    ThemeSupport5.ThemeSupport.instance().removeEventListener(
      ThemeSupport5.ThemeChangeEvent.eventName,
      this.#onThemeChange
    );
    this.popupLinkifier.dispose();
  }
  static convertToDataGridDescriptor(columnConfig) {
    const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;
    return {
      id: columnConfig.id,
      title,
      sortable: columnConfig.sortable,
      align: columnConfig.align,
      nonSelectable: columnConfig.nonSelectable,
      weight: columnConfig.weight,
      allowInSortByEvenWhenHidden: columnConfig.allowInSortByEvenWhenHidden
    };
  }
  wasShown() {
    this.updateWaterfallScroller();
    this.updateRowsSize();
  }
  willHide() {
    if (this.popoverHelper) {
      this.popoverHelper.hidePopover();
    }
  }
  reset() {
    if (this.popoverHelper) {
      this.popoverHelper.hidePopover();
    }
    this.eventDividers.clear();
  }
  setupDataGrid() {
    const defaultColumns = DEFAULT_COLUMNS;
    const defaultColumnConfig = DEFAULT_COLUMN_CONFIG;
    this.columns = [];
    for (const currentConfigColumn of defaultColumns) {
      const descriptor = Object.assign({}, defaultColumnConfig, currentConfigColumn);
      const columnConfig = descriptor;
      columnConfig.id = columnConfig.id;
      if (columnConfig.subtitle) {
        const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;
        const subtitle = columnConfig.subtitle instanceof Function ? columnConfig.subtitle() : columnConfig.subtitle;
        columnConfig.titleDOMFragment = this.makeHeaderFragment(title, subtitle);
      }
      this.columns.push(columnConfig);
    }
    this.loadCustomColumnsAndSettings();
    this.popoverHelper = new UI13.PopoverHelper.PopoverHelper(
      this.networkLogView.element,
      this.getPopoverRequest.bind(this),
      "network.initiator-stacktrace"
    );
    this.popoverHelper.setTimeout(300, 300);
    this.#dataGrid = new DataGrid2.SortableDataGrid.SortableDataGrid({
      displayName: i18nString11(UIStrings12.networkLog),
      columns: this.columns.map(_NetworkLogViewColumns.convertToDataGridDescriptor)
    });
    this.dataGridScroller = this.#dataGrid.scrollContainer;
    this.updateColumns();
    this.#dataGrid.addEventListener(DataGrid2.DataGrid.Events.SORTING_CHANGED, this.sortHandler, this);
    this.#dataGrid.setHeaderContextMenuCallback(this.#headerContextMenu.bind(this));
    this.activeWaterfallSortId = "startTime" /* StartTime */;
    this.#dataGrid.markColumnAsSortedBy(INITIAL_SORT_COLUMN, DataGrid2.DataGrid.Order.Ascending);
    const widget11 = this.#dataGrid.asWidget();
    widget11.setMinimumSize(150, 0);
  }
  setupWaterfall() {
    this.waterfallColumn = new NetworkWaterfallColumn(this.networkLogView.calculator());
    this.waterfallColumn.element.addEventListener("contextmenu", handleContextMenu.bind(this));
    this.waterfallColumn.element.addEventListener("wheel", this.onMouseWheel.bind(this, false), { passive: true });
    this.waterfallColumn.element.addEventListener("touchstart", this.onTouchStart.bind(this));
    this.waterfallColumn.element.addEventListener("touchmove", this.onTouchMove.bind(this));
    this.waterfallColumn.element.addEventListener("touchend", this.onTouchEnd.bind(this));
    this.dataGridScroller.addEventListener("wheel", this.onMouseWheel.bind(this, true), true);
    this.dataGridScroller.addEventListener("touchstart", this.onTouchStart.bind(this));
    this.dataGridScroller.addEventListener("touchmove", this.onTouchMove.bind(this));
    this.dataGridScroller.addEventListener("touchend", this.onTouchEnd.bind(this));
    this.waterfallScroller = this.waterfallColumn.contentElement.createChild("div", "network-waterfall-v-scroll");
    this.waterfallScrollerContent = this.waterfallScroller.createChild("div", "network-waterfall-v-scroll-content");
    this.#dataGrid.addEventListener(DataGrid2.DataGrid.Events.PADDING_CHANGED, () => {
      this.waterfallScrollerWidthIsStale = true;
      this.syncScrollers();
    });
    this.#dataGrid.addEventListener(
      DataGrid2.ViewportDataGrid.Events.VIEWPORT_CALCULATED,
      this.redrawWaterfallColumn.bind(this)
    );
    this.createWaterfallHeader();
    this.waterfallColumn.contentElement.classList.add("network-waterfall-view");
    this.waterfallColumn.setMinimumSize(100, 0);
    this.switchViewMode(false);
    function handleContextMenu(event) {
      const node = this.waterfallColumn.getNodeFromPoint(event.offsetY);
      if (!node) {
        return;
      }
      const request = node.request();
      if (!request) {
        return;
      }
      const contextMenu = new UI13.ContextMenu.ContextMenu(event);
      this.networkLogView.handleContextMenuForRequest(contextMenu, request);
      void contextMenu.show();
    }
  }
  onMouseWheel(shouldConsume, event) {
    if (shouldConsume) {
      event.consume(true);
    }
    const hasRecentWheel = Date.now() - this.lastWheelTime < 80;
    this.activeScroller.scrollBy({ top: event.deltaY, behavior: hasRecentWheel ? "auto" : "smooth" });
    this.syncScrollers();
    this.lastWheelTime = Date.now();
  }
  onTouchStart(event) {
    this.hasScrollerTouchStarted = true;
    this.scrollerTouchStartPos = event.changedTouches[0].pageY;
  }
  onTouchMove(event) {
    if (!this.hasScrollerTouchStarted) {
      return;
    }
    const currentPos = event.changedTouches[0].pageY;
    const delta = this.scrollerTouchStartPos - currentPos;
    this.activeScroller.scrollBy({ top: delta, behavior: "auto" });
    this.syncScrollers();
    this.scrollerTouchStartPos = currentPos;
  }
  onTouchEnd() {
    this.hasScrollerTouchStarted = false;
  }
  syncScrollers() {
    if (this.waterfallColumn.isHidden()) {
      return;
    }
    this.waterfallScrollerContent.style.height = this.dataGridScroller.scrollHeight - this.#dataGrid.headerHeight() + "px";
    this.updateScrollerWidthIfNeeded();
    this.dataGridScroller.scrollTop = this.waterfallScroller.scrollTop;
  }
  updateScrollerWidthIfNeeded() {
    if (this.waterfallScrollerWidthIsStale) {
      this.waterfallScrollerWidthIsStale = false;
      this.waterfallColumn.setRightPadding(
        this.waterfallScroller.offsetWidth - this.waterfallScrollerContent.offsetWidth
      );
    }
  }
  redrawWaterfallColumn() {
    if (!this.waterfallRequestsAreStale) {
      this.updateScrollerWidthIfNeeded();
      this.waterfallColumn.update(
        this.activeScroller.scrollTop,
        this.eventDividersShown ? this.eventDividers : void 0
      );
      return;
    }
    this.syncScrollers();
    const nodes = this.networkLogView.flatNodesList();
    this.waterfallColumn.update(this.activeScroller.scrollTop, this.eventDividers, nodes);
  }
  createWaterfallHeader() {
    this.waterfallHeaderElement = this.waterfallColumn.contentElement.createChild("div", "network-waterfall-header");
    this.waterfallHeaderElement.setAttribute(
      "jslog",
      `${VisualLogging10.tableHeader("waterfall").track({ click: true, resize: true })}`
    );
    this.waterfallHeaderElement.addEventListener("click", waterfallHeaderClicked.bind(this));
    this.waterfallHeaderElement.addEventListener("contextmenu", (event) => {
      const contextMenu = new UI13.ContextMenu.ContextMenu(event);
      this.#headerContextMenu(contextMenu);
      void contextMenu.show();
    });
    this.waterfallHeaderElement.createChild("div", "hover-layer");
    const innerElement = this.waterfallHeaderElement.createChild("div");
    innerElement.textContent = i18nString11(UIStrings12.waterfall);
    this.waterfallColumnSortIcon = new Icon();
    this.waterfallColumnSortIcon.className = "sort-order-icon";
    this.waterfallHeaderElement.createChild("div", "sort-order-icon-container").appendChild(this.waterfallColumnSortIcon);
    function waterfallHeaderClicked() {
      const sortOrders = DataGrid2.DataGrid.Order;
      const wasSortedByWaterfall = this.#dataGrid.sortColumnId() === "waterfall";
      const wasSortedAscending = this.#dataGrid.isSortOrderAscending();
      const sortOrder = wasSortedByWaterfall && wasSortedAscending ? sortOrders.Descending : sortOrders.Ascending;
      this.#dataGrid.markColumnAsSortedBy("waterfall", sortOrder);
      this.sortHandler();
    }
  }
  setCalculator(x) {
    this.waterfallColumn.setCalculator(x);
  }
  scheduleRefresh() {
    this.waterfallColumn.scheduleDraw();
  }
  updateRowsSize() {
    const largeRows = Boolean(this.networkLogLargeRowsSetting.get());
    this.#dataGrid.element.classList.toggle("small", !largeRows);
    this.#dataGrid.scheduleUpdate();
    this.waterfallScrollerWidthIsStale = true;
    this.waterfallColumn.setRowHeight(largeRows ? 41 : 21);
    this.waterfallScroller.classList.toggle("small", !largeRows);
    this.waterfallHeaderElement.classList.toggle("small", !largeRows);
    window.requestAnimationFrame(() => {
      this.waterfallColumn.setHeaderHeight(this.waterfallScroller.offsetTop);
      this.waterfallColumn.scheduleDraw();
    });
  }
  dataGrid() {
    return this.#dataGrid;
  }
  waterfall() {
    return this.waterfallColumn;
  }
  isWaterfallVisible() {
    return this.#isWaterfallVisible;
  }
  sortByCurrentColumn() {
    this.sortHandler();
  }
  filterChanged() {
    window.requestAnimationFrame(() => {
      this.#dataGrid.scheduleUpdate();
    });
  }
  sortHandler() {
    const columnId = this.#dataGrid.sortColumnId();
    this.networkLogView.removeAllNodeHighlights();
    this.waterfallRequestsAreStale = true;
    if (columnId === "waterfall") {
      if (this.#dataGrid.sortOrder() === DataGrid2.DataGrid.Order.Ascending) {
        this.waterfallColumnSortIcon.name = "triangle-up";
      } else {
        this.waterfallColumnSortIcon.name = "triangle-down";
      }
      this.waterfallColumnSortIcon.hidden = false;
      const sortFunction = NetworkRequestNode.RequestPropertyComparator.bind(null, this.activeWaterfallSortId);
      this.#dataGrid.sortNodes(sortFunction, !this.#dataGrid.isSortOrderAscending());
      this.dataGridSortedForTest();
      return;
    }
    this.waterfallColumnSortIcon.hidden = true;
    this.waterfallColumnSortIcon.name = null;
    const columnConfig = this.columns.find((columnConfig2) => columnConfig2.id === columnId);
    if (!columnConfig?.sortingFunction) {
      return;
    }
    const sortingFunction = columnConfig.sortingFunction;
    if (!sortingFunction) {
      return;
    }
    this.#dataGrid.sortNodes(sortingFunction, !this.#dataGrid.isSortOrderAscending());
    this.dataGridSortedForTest();
  }
  dataGridSortedForTest() {
  }
  updateColumns() {
    if (!this.#dataGrid) {
      return;
    }
    const visibleColumns = /* @__PURE__ */ new Set();
    if (this.gridMode) {
      for (const columnConfig of this.columns) {
        if (columnConfig.id === "waterfall") {
          this.setWaterfallVisibility(columnConfig.visible);
        } else if (columnConfig.visible) {
          visibleColumns.add(columnConfig.id);
        }
      }
    } else {
      const visibleColumn = this.columns.find((c) => c.hideableGroup === "path" && c.visible);
      if (visibleColumn) {
        visibleColumns.add(visibleColumn.id);
      } else {
        visibleColumns.add("name");
      }
      this.setWaterfallVisibility(false);
    }
    this.#dataGrid.setColumnsVisibility(visibleColumns);
  }
  switchViewMode(gridMode) {
    if (this.gridMode === gridMode) {
      return;
    }
    this.gridMode = gridMode;
    this.updateColumns();
    this.updateRowsSize();
  }
  toggleColumnVisibility(columnConfig) {
    this.loadCustomColumnsAndSettings();
    columnConfig.visible = !columnConfig.visible;
    this.saveColumnsSettings();
    this.updateColumns();
    this.updateRowsSize();
  }
  setWaterfallVisibility(visible) {
    if (!this.waterfallScroller) {
      return;
    }
    const visibilityChanged = this.#isWaterfallVisible !== visible;
    this.#isWaterfallVisible = visible;
    if (!visible) {
      this.networkLogView.removeAllNodeHighlights();
    }
    this.updateWaterfallScroller();
    if (visibilityChanged) {
      this.networkLogView.requestUpdate();
    }
  }
  updateWaterfallScroller() {
    if (!this.waterfallScroller) {
      return;
    }
    if (this.#isWaterfallVisible) {
      if (this.waterfallColumn.isShowing() && this.activeScroller !== this.waterfallScroller) {
        this.activeScroller = this.waterfallScroller;
        this.waterfallScrollerContent.style.height = this.dataGridScroller.scrollHeight - this.#dataGrid.headerHeight() + "px";
        this.waterfallScroller.scrollTop = this.dataGridScroller.scrollTop;
        this.#dataGrid.setScrollContainer(this.waterfallScroller);
      }
    } else if (this.activeScroller !== this.dataGridScroller) {
      if (this.waterfallColumn.isShowing()) {
        this.dataGridScroller.scrollTop = this.waterfallScroller.scrollTop;
      }
      this.activeScroller = this.dataGridScroller;
      this.#dataGrid.setScrollContainer(this.dataGridScroller);
    }
  }
  saveColumnsSettings() {
    const saveableSettings = {};
    for (const columnConfig of this.columns) {
      saveableSettings[columnConfig.id] = {
        visible: columnConfig.visible,
        title: columnConfig.title
      };
    }
    this.persistentSettings.set(saveableSettings);
  }
  loadCustomColumnsAndSettings() {
    const savedSettings = this.persistentSettings.get();
    const columnIds = Object.keys(savedSettings);
    for (const columnId of columnIds) {
      const setting = savedSettings[columnId];
      let columnConfig = this.columns.find((columnConfig2) => columnConfig2.id === columnId);
      if (!columnConfig && setting.title) {
        columnConfig = this.registerCustomHeader(setting.title, columnId) || void 0;
      }
      if (columnConfig) {
        if (columnConfig.hideable && typeof setting.visible === "boolean") {
          columnConfig.visible = Boolean(setting.visible);
        }
        if (typeof setting.title === "string") {
          columnConfig.title = setting.title;
        }
      }
    }
  }
  makeHeaderFragment(title, subtitle) {
    const fragment = document.createDocumentFragment();
    UI13.UIUtils.createTextChild(fragment, title);
    const subtitleDiv = fragment.createChild("div", "network-header-subtitle");
    UI13.UIUtils.createTextChild(subtitleDiv, subtitle);
    return fragment;
  }
  #headerContextMenu(contextMenu) {
    const columnConfigs = this.columns.filter((columnConfig) => columnConfig.hideable);
    const nonRequestResponseHeaders = columnConfigs.filter((columnConfig) => !columnConfig.isRequestHeader && !columnConfig.isResponseHeader);
    const hideableGroups = /* @__PURE__ */ new Map();
    const nonRequestResponseHeadersWithoutGroup = [];
    for (const columnConfig of nonRequestResponseHeaders) {
      if (!columnConfig.hideableGroup) {
        nonRequestResponseHeadersWithoutGroup.push(columnConfig);
      } else {
        const name = columnConfig.hideableGroup;
        let hideableGroup = hideableGroups.get(name);
        if (!hideableGroup) {
          hideableGroup = [];
          hideableGroups.set(name, hideableGroup);
        }
        hideableGroup.push(columnConfig);
      }
    }
    for (const group of hideableGroups.values()) {
      const visibleColumns = group.filter((columnConfig) => columnConfig.visible);
      for (const columnConfig of group) {
        const disabled = visibleColumns.length === 1 && visibleColumns[0] === columnConfig;
        const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;
        contextMenu.headerSection().appendCheckboxItem(
          title,
          this.toggleColumnVisibility.bind(this, columnConfig),
          { checked: columnConfig.visible, disabled, jslogContext: columnConfig.id }
        );
      }
      contextMenu.headerSection().appendSeparator();
    }
    for (const columnConfig of nonRequestResponseHeadersWithoutGroup) {
      const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;
      contextMenu.headerSection().appendCheckboxItem(
        title,
        this.toggleColumnVisibility.bind(this, columnConfig),
        { checked: columnConfig.visible, jslogContext: columnConfig.id }
      );
    }
    const responseSubMenu = contextMenu.footerSection().appendSubMenuItem(i18nString11(UIStrings12.responseHeaders), false, "response-headers");
    const responseHeaders = columnConfigs.filter((columnConfig) => columnConfig.isResponseHeader);
    for (const columnConfig of responseHeaders) {
      const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;
      responseSubMenu.defaultSection().appendCheckboxItem(
        title,
        this.toggleColumnVisibility.bind(this, columnConfig),
        { checked: columnConfig.visible, jslogContext: columnConfig.id }
      );
    }
    responseSubMenu.footerSection().appendItem(
      i18nString11(UIStrings12.manageHeaderColumns),
      this.manageResponseCustomHeaderDialog.bind(this),
      { jslogContext: "manage-header-columns" }
    );
    const requestSubMenu = contextMenu.footerSection().appendSubMenuItem(i18nString11(UIStrings12.requestHeaders), false, "request-headers");
    const requestHeaders = columnConfigs.filter((columnConfig) => columnConfig.isRequestHeader);
    for (const columnConfig of requestHeaders) {
      const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;
      requestSubMenu.defaultSection().appendCheckboxItem(
        title,
        this.toggleColumnVisibility.bind(this, columnConfig),
        { checked: columnConfig.visible, jslogContext: columnConfig.id }
      );
    }
    requestSubMenu.footerSection().appendItem(
      i18nString11(UIStrings12.manageHeaderColumns),
      this.manageRequestCustomHeaderDialog.bind(this),
      { jslogContext: "manage-header-columns" }
    );
    const waterfallSortIds = WaterfallSortIds;
    const waterfallSubMenu = contextMenu.footerSection().appendSubMenuItem(i18nString11(UIStrings12.waterfall), false, "waterfall");
    waterfallSubMenu.defaultSection().appendCheckboxItem(
      i18nString11(UIStrings12.startTime),
      setWaterfallMode.bind(this, waterfallSortIds.StartTime),
      { checked: this.activeWaterfallSortId === waterfallSortIds.StartTime, jslogContext: "start-time" }
    );
    waterfallSubMenu.defaultSection().appendCheckboxItem(
      i18nString11(UIStrings12.responseTime),
      setWaterfallMode.bind(this, waterfallSortIds.ResponseTime),
      { checked: this.activeWaterfallSortId === waterfallSortIds.ResponseTime, jslogContext: "response-time" }
    );
    waterfallSubMenu.defaultSection().appendCheckboxItem(
      i18nString11(UIStrings12.endTime),
      setWaterfallMode.bind(this, waterfallSortIds.EndTime),
      { checked: this.activeWaterfallSortId === waterfallSortIds.EndTime, jslogContext: "end-time" }
    );
    waterfallSubMenu.defaultSection().appendCheckboxItem(
      i18nString11(UIStrings12.totalDuration),
      setWaterfallMode.bind(this, waterfallSortIds.Duration),
      { checked: this.activeWaterfallSortId === waterfallSortIds.Duration, jslogContext: "total-duration" }
    );
    waterfallSubMenu.defaultSection().appendCheckboxItem(
      i18nString11(UIStrings12.latency),
      setWaterfallMode.bind(this, waterfallSortIds.Latency),
      { checked: this.activeWaterfallSortId === waterfallSortIds.Latency, jslogContext: "latency" }
    );
    function setWaterfallMode(sortId) {
      let calculator = this.calculatorsMap.get("Time" /* TIME */);
      const waterfallSortIds2 = WaterfallSortIds;
      if (sortId === waterfallSortIds2.Duration || sortId === waterfallSortIds2.Latency) {
        calculator = this.calculatorsMap.get("Duration" /* DURATION */);
      }
      this.networkLogView.setCalculator(calculator);
      this.activeWaterfallSortId = sortId;
      this.#dataGrid.markColumnAsSortedBy("waterfall", DataGrid2.DataGrid.Order.Ascending);
      this.sortHandler();
    }
  }
  async showCustomHeadersDialog(view, jslogContext) {
    const dialog = new UI13.Dialog.Dialog(jslogContext);
    view.show(dialog.contentElement);
    dialog.setSizeBehavior(UI13.GlassPane.SizeBehavior.MEASURE_CONTENT);
    dialog.show(this.networkLogView.element);
    await view.updateComplete;
    dialog.positionContent();
  }
  manageRequestCustomHeaderDialog() {
    const customHeadersRequest = [];
    for (const columnConfig of this.columns) {
      const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;
      if (columnConfig.isRequestHeader) {
        customHeadersRequest.push({ title, editable: columnConfig.isCustomHeader });
      }
    }
    const manageCustomHeadersRequest = new NetworkManageCustomHeadersView(
      customHeadersRequest,
      (headerTitle) => Boolean(this.addCustomHeader(headerTitle, `request-header-${headerTitle}`)),
      (oldHeaderId, headerTitle) => Boolean(
        this.changeCustomHeader(`request-header-${oldHeaderId}`, headerTitle, `request-header-${headerTitle}`)
      ),
      (headerTitle) => Boolean(this.removeCustomHeader(`request-header-${headerTitle}`))
    );
    void this.showCustomHeadersDialog(manageCustomHeadersRequest, "manage-custom-request-headers");
  }
  manageResponseCustomHeaderDialog() {
    const customHeadersResponse = [];
    for (const columnConfig of this.columns) {
      const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;
      if (columnConfig.isResponseHeader) {
        customHeadersResponse.push({ title, editable: columnConfig.isCustomHeader });
      }
    }
    const manageCustomHeadersResponse = new NetworkManageCustomHeadersView(
      customHeadersResponse,
      (headerTitle) => Boolean(this.addCustomHeader(headerTitle, `response-header-${headerTitle}`)),
      (oldHeaderId, headerTitle) => Boolean(
        this.changeCustomHeader(`response-header-${oldHeaderId}`, headerTitle, `response-header-${headerTitle}`)
      ),
      (headerTitle) => Boolean(this.removeCustomHeader(`response-header-${headerTitle}`))
    );
    void this.showCustomHeadersDialog(manageCustomHeadersResponse, "manage-custom-response-headers");
  }
  removeCustomHeader(headerId) {
    headerId = headerId.toLowerCase();
    const index = this.columns.findIndex((columnConfig) => columnConfig.id === headerId);
    if (index === -1) {
      return false;
    }
    this.columns.splice(index, 1);
    this.#dataGrid.removeColumn(headerId);
    this.saveColumnsSettings();
    this.updateColumns();
    return true;
  }
  addCustomHeader(headerTitle, headerId, index) {
    const columnConfig = this.registerCustomHeader(headerTitle, headerId, index);
    if (columnConfig) {
      this.saveColumnsSettings();
      this.updateColumns();
    }
    return columnConfig;
  }
  registerCustomHeader(headerTitle, headerId, index) {
    if (!headerId) {
      headerId = headerTitle;
    }
    headerId = headerId.toLowerCase();
    if (index === void 0) {
      index = this.columns.length - 1;
    }
    const currentColumnConfig = this.columns.find((columnConfig2) => columnConfig2.id === headerId);
    if (currentColumnConfig) {
      return null;
    }
    const isRequestHeader = headerId.startsWith("request-header-");
    const headerName = headerId.replace(/^(?:request|response)-header-/, "");
    const sortingFunction = isRequestHeader ? NetworkRequestNode.RequestHeaderStringComparator.bind(null, headerName) : NetworkRequestNode.ResponseHeaderStringComparator.bind(null, headerName);
    const columnConfigBase = Object.assign({}, DEFAULT_COLUMN_CONFIG, {
      id: headerId,
      title: headerTitle,
      isRequestHeader,
      isResponseHeader: !isRequestHeader,
      isCustomHeader: true,
      visible: true,
      sortingFunction
    });
    const columnConfig = columnConfigBase;
    this.columns.splice(index, 0, columnConfig);
    if (this.#dataGrid) {
      this.#dataGrid.addColumn(_NetworkLogViewColumns.convertToDataGridDescriptor(columnConfig), index);
    }
    return columnConfig;
  }
  changeCustomHeader(oldHeaderId, newHeaderTitle, newHeaderId) {
    const headerType = oldHeaderId.startsWith("request-header-") ? "request" : "response";
    if (!newHeaderId) {
      newHeaderId = `${headerType}-header-${newHeaderTitle.toLowerCase()}`;
    }
    oldHeaderId = oldHeaderId.toLowerCase();
    const oldIndex = this.columns.findIndex((columnConfig) => columnConfig.id === oldHeaderId);
    const oldColumnConfig = this.columns[oldIndex];
    const currentColumnConfig = this.columns.find((columnConfig) => columnConfig.id === newHeaderId);
    if (!oldColumnConfig || currentColumnConfig && oldHeaderId !== newHeaderId) {
      return false;
    }
    this.removeCustomHeader(oldHeaderId);
    this.addCustomHeader(newHeaderTitle, newHeaderId, oldIndex);
    return true;
  }
  getPopoverRequest(event) {
    if (!this.gridMode) {
      return null;
    }
    const hoveredNode = this.networkLogView.hoveredNode();
    if (!hoveredNode || !event.target) {
      return null;
    }
    const anchor = event.target.enclosingNodeOrSelfWithClass("network-script-initiated");
    if (!anchor) {
      return null;
    }
    const request = hoveredNode.request();
    if (!request) {
      return null;
    }
    let descriptor = void 0;
    return {
      box: anchor.boxInWindow(),
      show: async (popover) => {
        const content = await RequestInitiatorView.createStackTracePreview(request, this.popupLinkifier, false);
        if (!content) {
          return false;
        }
        descriptor = content.stackTrace?.addEventListener(StackTrace3.StackTrace.Events.UPDATED, async () => {
          await content.preview.updateComplete;
          popover.setSizeBehavior(UI13.GlassPane.SizeBehavior.MEASURE_CONTENT);
        });
        content.preview.show(popover.contentElement);
        await content.preview.updateComplete.then(() => {
          popover.setSizeBehavior(UI13.GlassPane.SizeBehavior.MEASURE_CONTENT);
        });
        return true;
      },
      hide: () => {
        this.popupLinkifier.reset();
        if (descriptor) {
          Common11.EventTarget.removeEventListeners([descriptor]);
        }
      }
    };
  }
  addEventDividers(times, className) {
    let color = "transparent";
    switch (className) {
      case "network-dcl-divider":
        color = ThemeSupport5.ThemeSupport.instance().getComputedValue("--sys-color-blue");
        break;
      case "network-load-divider":
        color = ThemeSupport5.ThemeSupport.instance().getComputedValue("--sys-color-error");
        break;
      default:
        return;
    }
    const currentTimes = this.eventDividers.get(color) || [];
    this.eventDividers.set(color, currentTimes.concat(times));
    this.networkLogView.scheduleRefresh();
  }
  hideEventDividers() {
    this.eventDividersShown = true;
    this.redrawWaterfallColumn();
  }
  showEventDividers() {
    this.eventDividersShown = false;
    this.redrawWaterfallColumn();
  }
  selectFilmStripFrame(time) {
    this.eventDividers.set(FILM_STRIP_DIVIDER_COLOR, [time]);
    this.redrawWaterfallColumn();
  }
  clearFilmStripFrame() {
    this.eventDividers.delete(FILM_STRIP_DIVIDER_COLOR);
    this.redrawWaterfallColumn();
  }
};
var INITIAL_SORT_COLUMN = "waterfall";
var DEFAULT_COLUMN_CONFIG = {
  subtitle: null,
  visible: false,
  weight: 6,
  sortable: true,
  hideable: true,
  hideableGroup: null,
  nonSelectable: false,
  isRequestHeader: false,
  isResponseHeader: false,
  isCustomHeader: false,
  allowInSortByEvenWhenHidden: false
};
var DEFAULT_COLUMNS = [
  {
    id: "request-number",
    title: i18nLazyString2(UIStrings12.requestNumber),
    align: DataGrid2.DataGrid.Align.RIGHT,
    sortingFunction: NetworkRequestNode.RequestNumberComparator
  },
  {
    id: "name",
    title: i18nLazyString2(UIStrings12.name),
    subtitle: i18nLazyString2(UIStrings12.path),
    visible: true,
    weight: 20,
    hideable: true,
    hideableGroup: "path",
    sortingFunction: NetworkRequestNode.NameComparator
  },
  {
    id: "path",
    title: i18nLazyString2(UIStrings12.path),
    hideable: true,
    hideableGroup: "path",
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, "pathname")
  },
  {
    id: "url",
    title: i18nLazyString2(UIStrings12.url),
    hideable: true,
    hideableGroup: "path",
    sortingFunction: NetworkRequestNode.RequestURLComparator
  },
  {
    id: "method",
    title: i18nLazyString2(UIStrings12.method),
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, "requestMethod")
  },
  {
    id: "status",
    title: i18nLazyString2(UIStrings12.status),
    visible: true,
    subtitle: i18nLazyString2(UIStrings12.text),
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, "statusCode")
  },
  {
    id: "protocol",
    title: i18nLazyString2(UIStrings12.protocol),
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, "protocol")
  },
  {
    id: "scheme",
    title: i18nLazyString2(UIStrings12.scheme),
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, "scheme")
  },
  {
    id: "domain",
    title: i18nLazyString2(UIStrings12.domain),
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, "domain")
  },
  {
    id: "remote-address",
    title: i18nLazyString2(UIStrings12.remoteAddress),
    weight: 10,
    align: DataGrid2.DataGrid.Align.RIGHT,
    sortingFunction: NetworkRequestNode.RemoteAddressComparator
  },
  {
    id: "remote-address-space",
    title: i18nLazyString2(UIStrings12.remoteAddressSpace),
    visible: false,
    weight: 10,
    sortingFunction: NetworkRequestNode.RemoteAddressSpaceComparator
  },
  {
    id: "type",
    title: i18nLazyString2(UIStrings12.type),
    visible: true,
    sortingFunction: NetworkRequestNode.TypeComparator
  },
  {
    id: "initiator",
    title: i18nLazyString2(UIStrings12.initiator),
    visible: true,
    weight: 10,
    sortingFunction: NetworkRequestNode.InitiatorComparator
  },
  {
    id: "initiator-address-space",
    title: i18nLazyString2(UIStrings12.initiatorAddressSpace),
    visible: false,
    weight: 10,
    sortingFunction: NetworkRequestNode.InitiatorAddressSpaceComparator
  },
  {
    id: "cookies",
    title: i18nLazyString2(UIStrings12.cookies),
    align: DataGrid2.DataGrid.Align.RIGHT,
    sortingFunction: NetworkRequestNode.RequestCookiesCountComparator
  },
  {
    id: "set-cookies",
    title: i18nLazyString2(UIStrings12.setCookies),
    align: DataGrid2.DataGrid.Align.RIGHT,
    sortingFunction: NetworkRequestNode.ResponseCookiesCountComparator
  },
  {
    id: "size",
    title: i18nLazyString2(UIStrings12.size),
    visible: true,
    subtitle: i18nLazyString2(UIStrings12.content),
    align: DataGrid2.DataGrid.Align.RIGHT,
    sortingFunction: NetworkRequestNode.SizeComparator
  },
  {
    id: "time",
    title: i18nLazyString2(UIStrings12.time),
    visible: true,
    subtitle: i18nLazyString2(UIStrings12.latency),
    align: DataGrid2.DataGrid.Align.RIGHT,
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, "duration")
  },
  { id: "priority", title: i18nLazyString2(UIStrings12.priority), sortingFunction: NetworkRequestNode.PriorityComparator },
  {
    id: "connection-id",
    title: i18nLazyString2(UIStrings12.connectionId),
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, "connectionId")
  },
  {
    id: "response-header-cache-control",
    isResponseHeader: true,
    title: i18n23.i18n.lockedLazyString("Cache-Control"),
    sortingFunction: NetworkRequestNode.ResponseHeaderStringComparator.bind(null, "cache-control")
  },
  {
    id: "response-header-connection",
    isResponseHeader: true,
    title: i18n23.i18n.lockedLazyString("Connection"),
    sortingFunction: NetworkRequestNode.ResponseHeaderStringComparator.bind(null, "connection")
  },
  {
    id: "response-header-content-encoding",
    isResponseHeader: true,
    title: i18n23.i18n.lockedLazyString("Content-Encoding"),
    sortingFunction: NetworkRequestNode.ResponseHeaderStringComparator.bind(null, "content-encoding")
  },
  {
    id: "response-header-content-length",
    isResponseHeader: true,
    title: i18n23.i18n.lockedLazyString("Content-Length"),
    align: DataGrid2.DataGrid.Align.RIGHT,
    sortingFunction: NetworkRequestNode.ResponseHeaderNumberComparator.bind(null, "content-length")
  },
  {
    id: "response-header-etag",
    isResponseHeader: true,
    title: i18n23.i18n.lockedLazyString("ETag"),
    sortingFunction: NetworkRequestNode.ResponseHeaderStringComparator.bind(null, "etag")
  },
  {
    id: "has-overrides",
    title: i18nLazyString2(UIStrings12.hasOverrides),
    sortingFunction: NetworkRequestNode.OverrideTypesComparator
  },
  {
    id: "response-header-keep-alive",
    isResponseHeader: true,
    title: i18n23.i18n.lockedLazyString("Keep-Alive"),
    sortingFunction: NetworkRequestNode.ResponseHeaderStringComparator.bind(null, "keep-alive")
  },
  {
    id: "response-header-last-modified",
    isResponseHeader: true,
    title: i18n23.i18n.lockedLazyString("Last-Modified"),
    sortingFunction: NetworkRequestNode.ResponseHeaderDateComparator.bind(null, "last-modified")
  },
  {
    id: "response-header-server",
    isResponseHeader: true,
    title: i18n23.i18n.lockedLazyString("Server"),
    sortingFunction: NetworkRequestNode.ResponseHeaderStringComparator.bind(null, "server")
  },
  {
    id: "response-header-vary",
    isResponseHeader: true,
    title: i18n23.i18n.lockedLazyString("Vary"),
    sortingFunction: NetworkRequestNode.ResponseHeaderStringComparator.bind(null, "vary")
  },
  {
    id: "request-header-accept",
    isRequestHeader: true,
    title: i18n23.i18n.lockedLazyString("Accept"),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, "accept")
  },
  {
    id: "request-header-accept-encoding",
    isRequestHeader: true,
    title: i18n23.i18n.lockedLazyString("Accept-Encoding"),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, "accept-encoding")
  },
  {
    id: "request-header-accept-language",
    isRequestHeader: true,
    title: i18n23.i18n.lockedLazyString("Accept-Language"),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, "accept-language")
  },
  {
    id: "request-header-content-type",
    isRequestHeader: true,
    title: i18n23.i18n.lockedLazyString("Content-Type"),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, "Content-Type")
  },
  {
    id: "request-header-origin",
    isRequestHeader: true,
    title: i18n23.i18n.lockedLazyString("Origin"),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, "origin")
  },
  {
    id: "request-header-referer",
    isRequestHeader: true,
    title: i18n23.i18n.lockedLazyString("Referer"),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, "referer")
  },
  {
    id: "request-header-sec-fetch-dest",
    isRequestHeader: true,
    title: i18n23.i18n.lockedLazyString("Sec-Fetch-Dest"),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, "sec-fetch-dest")
  },
  {
    id: "request-header-sec-fetch-mode",
    isRequestHeader: true,
    title: i18n23.i18n.lockedLazyString("Sec-Fetch-Mode"),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, "sec-fetch-mode")
  },
  {
    id: "request-header-user-agent",
    isRequestHeader: true,
    title: i18n23.i18n.lockedLazyString("User-Agent"),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, "user-agent")
  },
  {
    id: "is-ad-related",
    title: i18nLazyString2(UIStrings12.isAdRelated),
    sortingFunction: NetworkRequestNode.IsAdRelatedComparator
  },
  {
    id: "render-blocking",
    title: i18nLazyString2(UIStrings12.renderBlocking),
    sortingFunction: NetworkRequestNode.RenderBlockingComparator
  },
  {
    id: "is-preloaded",
    title: i18nLazyString2(UIStrings12.isPreloaded),
    sortingFunction: NetworkRequestNode.IsPreloadedComparator
  },
  {
    id: "execution-context",
    title: i18nLazyString2(UIStrings12.executionContext),
    sortingFunction: NetworkRequestNode.ExecutionContextComparator
  },
  // This header is a placeholder to let datagrid know that it can be sorted by this column, but never shown.
  {
    id: "waterfall",
    title: i18nLazyString2(UIStrings12.waterfall),
    allowInSortByEvenWhenHidden: true
  }
];
var FILM_STRIP_DIVIDER_COLOR = "#fccc49";
var WaterfallSortIds = /* @__PURE__ */ ((WaterfallSortIds2) => {
  WaterfallSortIds2["StartTime"] = "startTime";
  WaterfallSortIds2["ResponseTime"] = "responseReceivedTime";
  WaterfallSortIds2["EndTime"] = "endTime";
  WaterfallSortIds2["Duration"] = "duration";
  WaterfallSortIds2["Latency"] = "latency";
  return WaterfallSortIds2;
})(WaterfallSortIds || {});

// ../../front_end/panels/network/NetworkLogView.ts
var UIStrings13 = {
  /**
   * @description Text in Network Log View of the Network panel
   */
  invertFilter: "Invert",
  /**
   * @description Tooltip for the 'invert' checkbox in the Network panel.
   */
  invertsFilter: "Inverts the search filter",
  /**
   * @description Text in Network Log View of the Network panel
   */
  hideDataUrls: "Hide data URLs",
  /**
   * @description Data urlfilter ui element title in Network Log View of the Network panel
   */
  hidesDataAndBlobUrls: "Hide 'data:' and 'blob:' URLs",
  /**
   * @description Label for a filter in the Network panel
   */
  chromeExtensions: "Hide extension URLs",
  /**
   * @description Tooltip for a filter in the Network panel
   */
  hideChromeExtension: "Hide 'chrome-extension://' URLs",
  /**
   * @description Aria accessible name in Network Log View of the Network panel
   */
  requestTypesToInclude: "Request types to include",
  /**
   * @description Label for a checkbox in the Network panel. When checked, only requests with
   *             blocked response cookies are shown.
   */
  hasBlockedCookies: "Blocked response cookies",
  /**
   * @description Tooltip for a checkbox in the Network panel. The response to a network request may include a
   *             cookie (https://developer.mozilla.org/en-US/docs/Web/HTTP/Cookies). Such response cookies can
   *             be malformed or otherwise invalid and the browser may choose to ignore or not accept invalid cookies.
   */
  onlyShowRequestsWithBlockedCookies: "Show only requests with blocked response cookies",
  /**
   * @description Label for a filter in the Network panel
   */
  blockedRequests: "Blocked requests",
  /**
   * @description Tooltip for a filter in the Network panel
   */
  onlyShowBlockedRequests: "Show only blocked requests",
  /**
   * @description Label for a filter in the Network panel
   */
  thirdParty: "3rd-party requests",
  /**
   * @description Tooltip for a filter in the Network panel
   */
  onlyShowThirdPartyRequests: "Show only requests with origin different from page origin",
  /**
   * @description Text that appears when user drag and drop something (for example, a file) in Network Log View of the Network panel
   */
  dropHarFilesHere: "Drop HAR files here",
  /**
   * @description Recording text content in Network Log View of the Network panel
   */
  recordingNetworkActivity: "Currently recording network activity",
  /**
   * @description Shown in the Network Log View of the Network panel when the user has not yet
   *             recorded any network activity. This is an instruction to the user to reload the page in order to
   *             show network activity in the current UI.
   * @example {Reload page} PH1
   * @example {Ctrl + R} PH2
   */
  performARequestOrHitSToRecordThe: 'Perform a request or reload the page by using the "{PH1}" button or by pressing {PH2}',
  /**
   * @description Shown in the Network Log View of the Network panel when the user has not yet
   * recorded any network activity. This is an instruction to the user to start recording in order to
   * show network activity in the current UI.
   * @example {Start recording} PH1
   * @example {Ctrl + E} PH2
   */
  recordToDisplayNetworkActivity: 'Record network log to display network activity by using the "{PH1}" button or by pressing {PH2}',
  /**
   * @description Label of a button in the Network Log View of the Network panel.
   */
  reloadPage: "Reload page",
  /**
   * @description Label of a button in the Network Log View of the Network panel.
   */
  startRecording: "Start recording",
  /**
   * @description Shown in the Network Log View of the Network panel when the user has not yet
   *             recorded any network activity.
   */
  noNetworkActivityRecorded: "No network activity recorded",
  /**
   * @description Text to announce to screen readers that network data is available.
   */
  networkDataAvailable: "Network data available",
  /**
   * @description Text in Network Log View of the Network panel
   * @example {3} PH1
   * @example {5} PH2
   */
  sSRequests: "{PH1} / {PH2} requests",
  /**
   * @description Message in the summary toolbar at the bottom of the Network log that shows the compressed size of the
   * resources transferred during a selected time frame over the compressed size of all resources transferred during
   * the whole network log.
   * @example {5 B} PH1
   * @example {10 B} PH2
   */
  sSTransferred: "{PH1} / {PH2} transferred",
  /**
   * @description Message in a tooltip that shows the compressed size of the resources transferred during a selected
   * time frame over the compressed size of all resources transferred during the whole network log.
   * @example {10} PH1
   * @example {15} PH2
   */
  sBSBTransferredOverNetwork: "{PH1} B / {PH2} B transferred over network",
  /**
   * @description Text in Network Log View of the Network panel. Appears when a particular network
   * resource is selected by the user. Shows how large the selected resource was (PH1) out of the
   * total size (PH2).
   * @example {40MB} PH1
   * @example {50MB} PH2
   */
  sSResources: "{PH1} / {PH2} resources",
  /**
   * @description Text in Network Log View of the Network panel
   * @example {40} PH1
   * @example {50} PH2
   */
  sBSBResourcesLoadedByThePage: "{PH1} B / {PH2} B resources loaded by the page",
  /**
   * @description Text in Network Log View of the Network panel
   * @example {6} PH1
   */
  sRequests: "{PH1} requests",
  /**
   * @description Message in the summary toolbar at the bottom of the Network log that shows the compressed size of
   * all resources transferred over network during a network activity log.
   * @example {4 B} PH1
   */
  sTransferred: "{PH1} transferred",
  /**
   * @description Message in a tooltip that shows the compressed size of all resources transferred over network during
   * a network activity log.
   * @example {4} PH1
   */
  sBTransferredOverNetwork: "{PH1} B transferred over network",
  /**
   * @description Text in Network Log View of the Network panel
   * @example {4} PH1
   */
  sResources: "{PH1} resources",
  /**
   * @description Text in Network Log View of the Network panel
   * @example {10} PH1
   */
  sBResourcesLoadedByThePage: "{PH1} B resources loaded by the page",
  /**
   * @description Text in Network Log View of the Network panel
   * @example {120ms} PH1
   */
  finishS: "Finish: {PH1}",
  /**
   * @description Text in Network Log View of the Network panel
   * @example {3000ms} PH1
   */
  domcontentloadedS: "DOMContentLoaded: {PH1}",
  /**
   * @description Text in Network Log View of the Network panel
   * @example {40ms} PH1
   */
  loadS: "Load: {PH1}",
  /**
   * @description Text for copying
   */
  copy: "Copy",
  /**
   * @description A context menu command in the Network panel, for copying the URL of the selected request to the clipboard.
   */
  copyURL: "Copy URL",
  /**
   * @description Text in Network Log View of the Network panel
   */
  copyRequestHeaders: "Copy request headers",
  /**
   * @description Text in Network Log View of the Network panel
   */
  copyResponseHeaders: "Copy response headers",
  /**
   * @description Text in Network Log View of the Network panel
   */
  copyResponse: "Copy response",
  /**
   * @description Text in Network Log View of the Network panel
   */
  copyStacktrace: "Copy stack trace",
  /**
   * @description A context menu command in the Network panel, for copying to the clipboard.
   * PowerShell refers to the format the data will be copied as.
   */
  copyAsPowershell: "Copy as `PowerShell`",
  /**
   * @description A context menu command in the Network panel, for copying to the clipboard. 'fetch'
   * refers to the format the data will be copied as, which is compatible with the fetch web API.
   */
  copyAsFetch: "Copy as `fetch`",
  /**
   * @description A context menu command in the Network panel, for copying a resource's link element
   * to the clipboard. 'preload' refers to the HTML link relation format the data will be copied as.
   */
  copyAsPreload: "Copy as preload element",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   * the developer's clipboard. The command allows the developer to replay this specific network
   * request in Node.js, a desktop application/framework. 'Node.js fetch' is a noun phrase for the
   * type of request that will be copied.
   */
  copyAsNodejsFetch: "Copy as `fetch` (`Node.js`)",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   *the clipboard. It will copy the command in the format compatible with cURL (a program, not
   *translatable).
   */
  copyAsCurlCmd: "Copy as `cURL` (`cmd`)",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   *the clipboard. It will copy the command in the format compatible with a Bash script.
   */
  copyAsCurlBash: "Copy as `cURL` (`bash`)",
  /**
   * @description A context menu command in the Network panel, for copying the URLs of all requestes to the clipboard.
   */
  copyAllURLs: "Copy all URLs",
  /**
   * @description A context menu command in the Network panel, for copying the URLs of all requestes
   * (after applying the Network filter) to the clipboard.
   */
  copyAllListedURLs: "Copy all listed URLs",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   *the clipboard. It will copy the command in the format compatible with a PowerShell script to
   *represent all network requests.
   */
  copyAllAsPowershell: "Copy all as `PowerShell`",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   *the clipboard. It will copy the command in the format compatible with a PowerShell script to
   *represent all network requests (after applying the Network filter).
   */
  copyAllListedAsPowershell: "Copy all listed as `PowerShell`",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   *the clipboard. It will copy the command in the format compatible with a 'fetch' command (fetch
   *should not be translated) to represent all network requests.
   */
  copyAllAsFetch: "Copy all as `fetch`",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   *the clipboard. It will copy the command in the format compatible with a 'fetch' command (fetch
   *should not be translated) to represent all network requests (after applying the Network filter).
   */
  copyAllListedAsFetch: "Copy all listed as `fetch`",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   *the clipboard. It will copy the command in the format compatible with a Node.js 'fetch' command
   *(fetch and Node.js should not be translated) to represent all network requests.
   */
  copyAllAsNodejsFetch: "Copy all as `fetch` (`Node.js`)",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   *the clipboard. It will copy the command in the format compatible with a Node.js 'fetch' command
   *(fetch and Node.js should not be translated) to represent all network requests (after applying
   *the Network filter).
   */
  copyAllListedAsNodejsFetch: "Copy all listed as `fetch` (`Node.js`)",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   *the clipboard. It will copy the command in the format compatible with cURL (a program, not
   *translatable) to represent all network requests.
   */
  copyAllAsCurlCmd: "Copy all as `cURL` (`cmd`)",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   *the clipboard. It will copy the command in the format compatible with cURL (a program, not
   *translatable) to represent all network requests (after applying the Network filter).
   */
  copyAllListedAsCurlCmd: "Copy all listed as `cURL` (`cmd`)",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   *the clipboard. It will copy the command in the format compatible with a Bash script to represent
   *all network requests.
   */
  copyAllAsCurlBash: "Copy all as `cURL` (`bash`)",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   *the clipboard. It will copy the command in the format compatible with a Bash script to represent
   *all network requests (after applying the Network filter).
   */
  copyAllListedAsCurlBash: "Copy all listed as `cURL` (`bash`)",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   *the clipboard. It will copy the command in the format compatible with cURL (a program, not
   *translatable).
   */
  copyAsCurl: "Copy as `cURL`",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   *the clipboard. It will copy the command in the format compatible with cURL (a program, not
   *translatable) to represent all network requests.
   */
  copyAllAsCurl: "Copy all as `cURL`",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies a command to
   *the clipboard. It will copy the command in the format compatible with cURL (a program, not
   *translatable) to represent all network requests (after applying the Network filter).
   */
  copyAllListedAsCurl: "Copy all listed as `cURL`",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies data to the
   * clipboard. It will copy the data in the HAR (not translatable) format and scrub all potentially
   * sensitive data from the network requests. 'all' refers to every network request that is currently
   * shown.
   */
  copyAllAsHarSanitized: "Copy all as `HAR` (sanitized)",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies data to the
   * clipboard. It will copy the data in the HAR (not translatable) format and include potentially
   * sensitive data from the network requests. 'all' refers to every network request that is currently
   * shown.
   */
  copyAllAsHarWithSensitiveData: "Copy all as `HAR` (with sensitive data)",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies data to the
   * clipboard. It will copy the data in the HAR (not translatable) format and scrub all potentially
   * sensitive data from the network requests. 'all' refers to every network request that is currently
   * shown (after applying the Network filter).
   */
  copyAllListedAsHarSanitized: "Copy all listed as `HAR` (sanitized)",
  /**
   * @description Text in Network Log View of the Network panel. An action that copies data to the
   * clipboard. It will copy the data in the HAR (not translatable) format and include potentially
   * sensitive data from the network requests. 'all' refers to every network request that is currently
   * shown (after applying the Network filter).
   */
  copyAllListedAsHarWithSensitiveData: "Copy all listed as `HAR` (with sensitive data)",
  /**
   * @description A context menu item in the Network Log View of the Network panel
   */
  clearBrowserCache: "Clear browser cache",
  /**
   * @description A context menu item in the Network Log View of the Network panel
   */
  clearBrowserCookies: "Clear browser cookies",
  /**
   * @description A context menu item in the Network Log View of the Network panel
   */
  throttleRequests: "Throttle requests",
  /**
   * @description A context menu item in the Network Log View of the Network panel
   */
  throttleRequestUrl: "Throttle request URL",
  /**
   * @description A context menu item in the Network Log View of the Network panel
   * @example {example.com} PH1
   */
  unthrottleS: "Stop throttling {PH1}",
  /**
   * @description A context menu item in the Network Log View of the Network panel
   */
  throttleRequestDomain: "Throttle request domain",
  /**
   * @description A context menu item in the Network Log View of the Network panel
   */
  blockRequests: "Block requests",
  /**
   * @description A context menu item in the Network Log View of the Network panel
   */
  blockRequestUrl: "Block request URL",
  /**
   * @description A context menu item in the Network Log View of the Network panel
   * @example {example.com} PH1
   */
  unblockS: "Unblock {PH1}",
  /**
   * @description A context menu item in the Network Log View of the Network panel
   */
  blockRequestDomain: "Block request domain",
  /**
   * @description Text to resend a network request
   */
  resend: "Resend",
  /**
   * @description A context menu command in the Network panel that copies a request as an editable
   * fetch command and pastes it into the Console for the user to modify before resending.
   */
  editAndResendAsFetch: "Edit and resend as fetch",
  /**
   * @description Console message that appears when using "Edit and resend as fetch" feature.
   * Indicates that a resendable copy of a request has been placed in the console.
   * @example {GET} PH1
   * @example {api/data} PH2
   */
  resendableCopyOfRequest: "Resendable copy of {PH1} request to {PH2}",
  /**
   * @description Text of comment added before a generated fetch command, indicating which
   * executioncontext the original request was sent from.
   * @example {top} PH1
   */
  originallyCalledFromContext: "Originally called from {PH1} context",
  /**
   * @description Text of comment added before a generated fetch command, advising the user
   * to select the execution context in the Console toolbar to resend from the same context.
   */
  selectExecutionContextInConsole: "To resend from the same execution context, select it in the Console\u2019s toolbar",
  /**
   * @description Text of comment added after a generated fetch command, inviting the user
   * to edit before resending.
   */
  editAndEnterToResend: "Make any edits, then ENTER to resend",
  /**
   * @description Text in Network Log View of the Network panel
   */
  areYouSureYouWantToClearBrowser: "Are you sure you want to clear browser cache?",
  /**
   * @description Text in Network Log View of the Network panel
   */
  areYouSureYouWantToClearBrowserCookies: "Are you sure you want to clear browser cookies?",
  /**
   * @description A context menu item in the Network Log View of the Network panel
   * for creating a header override
   */
  overrideHeaders: "Override headers",
  /**
   * @description Tooltip for the Show only/Hide requests dropdown of the filterbar
   */
  showOnlyHideRequests: "Show only/hide requests",
  /**
   * @description Text for the Show only/Hide requests dropdown button of the filterbar
   */
  moreFilters: "More filters",
  /**
   * @description A comment in a generated command indicating that the URL scheme is unsupported. The placeholder is the comment prefix (e.g. '//' or '#').
   * @example {//} PH1
   */
  unsupportedUrlScheme: "{PH1} Unsupported URL scheme"
};
var str_13 = i18n25.i18n.registerUIStrings("panels/network/NetworkLogView.ts", UIStrings13);
var i18nString12 = i18n25.i18n.getLocalizedString.bind(void 0, str_13);
var DEFAULT_VIEW11 = (input, _output, target) => {
  const classes = [];
  if (!input.isNodeSelected) {
    classes.push("no-node-selected");
  }
  if (input.isGridFocused) {
    classes.push("grid-focused");
  }
  if (input.isWaterfallVisible) {
    classes.push("has-waterfall");
  }
  const actionName = input.recording ? "inspector-main.reload" : "network.toggle-recording";
  const header = input.recording ? i18nString12(UIStrings13.recordingNetworkActivity) : i18nString12(UIStrings13.noNetworkActivityRecorded);
  const instruction = input.recording ? UIStrings13.performARequestOrHitSToRecordThe : UIStrings13.recordToDisplayNetworkActivity;
  const buttonText = input.recording ? i18nString12(UIStrings13.reloadPage) : i18nString12(UIStrings13.startRecording);
  const description = input.recordingActionShortcut ? i18nString12(instruction, {
    PH1: buttonText,
    PH2: input.recordingActionShortcut
  }) : "";
  const summaryItems = [];
  if (!input.showRecordingHint && input.nodeCount > 0) {
    const appendChunk = (chunk, title, color) => {
      summaryItems.push({ text: chunk, title: title ?? chunk, color });
    };
    if (input.selectedNodeCount !== input.nodeCount) {
      appendChunk(i18nString12(UIStrings13.sSRequests, { PH1: input.selectedNodeCount, PH2: input.nodeCount }));
      appendChunk(
        i18nString12(UIStrings13.sSTransferred, {
          PH1: i18n25.ByteUtilities.formatBytesToKb(input.selectedTransferSize),
          PH2: i18n25.ByteUtilities.formatBytesToKb(input.transferSize)
        }),
        i18nString12(UIStrings13.sBSBTransferredOverNetwork, {
          PH1: input.selectedTransferSize,
          PH2: input.transferSize
        })
      );
      appendChunk(
        i18nString12(UIStrings13.sSResources, {
          PH1: i18n25.ByteUtilities.formatBytesToKb(input.selectedResourceSize),
          PH2: i18n25.ByteUtilities.formatBytesToKb(input.resourceSize)
        }),
        i18nString12(UIStrings13.sBSBResourcesLoadedByThePage, {
          PH1: input.selectedResourceSize,
          PH2: input.resourceSize
        })
      );
    } else {
      appendChunk(i18nString12(UIStrings13.sRequests, { PH1: input.nodeCount }));
      appendChunk(
        i18nString12(UIStrings13.sTransferred, { PH1: i18n25.ByteUtilities.bytesToString(input.transferSize) }),
        i18nString12(UIStrings13.sBTransferredOverNetwork, { PH1: input.transferSize })
      );
      appendChunk(
        i18nString12(UIStrings13.sResources, { PH1: i18n25.ByteUtilities.bytesToString(input.resourceSize) }),
        i18nString12(UIStrings13.sBResourcesLoadedByThePage, { PH1: input.resourceSize })
      );
    }
    if (input.baseTime !== -1 && input.maxTime !== -1) {
      appendChunk(i18nString12(UIStrings13.finishS, {
        PH1: i18n25.TimeUtilities.secondsToString(input.maxTime - input.baseTime)
      }));
      if (input.domContentLoadedTime !== -1 && input.domContentLoadedTime > input.baseTime) {
        const domContentLoadedText = i18nString12(UIStrings13.domcontentloadedS, {
          PH1: i18n25.TimeUtilities.secondsToString(input.domContentLoadedTime - input.baseTime)
        });
        appendChunk(domContentLoadedText, void 0, NetworkLogView.getDCLEventColor());
      }
      if (input.loadTime !== -1) {
        const loadText = i18nString12(UIStrings13.loadS, {
          PH1: i18n25.TimeUtilities.secondsToString(input.loadTime - input.baseTime)
        });
        appendChunk(loadText, void 0, NetworkLogView.getLoadEventColor());
      }
    }
  }
  render12(html12`
    <style>${networkLogView_css_default}</style>
    <style>@scope to (devtools-widget > *) { ${dataGridAiButton_css_default} }</style>
    <devtools-drop-target
      .transferTypes=${[UI14.DropTarget.Type.File]}
      message=${i18nString12(UIStrings13.dropHarFilesHere)}
      @droptargetdrop=${(e) => input.onDrop(e.detail)}>
      <devtools-split-view
        direction="column"
        sidebar-position="second"
        name="network-panel-split-view-waterfall"
        sidebar-initial-size="200"
        show=${input.isWaterfallVisible ? "both" : "main"}
        aria-hidden=${input.showRecordingHint}>
        <div
          slot="main"
          ${UI14.Widget.widget(UI14.Widget.WrapperWidget, { widget: input.dataGridWidget })}>
        </div>
        <div
          slot="sidebar"
          ${UI14.Widget.widget(UI14.Widget.WrapperWidget, {
    widget: input.isWaterfallVisible ? input.waterfallColumn : null
  })}>
        </div>
      </devtools-split-view>
      ${input.showRecordingHint ? html12`
        <devtools-widget
          class="network-status-pane"
          ${UI14.Widget.widget(UI14.EmptyWidget.EmptyWidget, {
    header,
    text: description,
    link: "https://developer.chrome.com/docs/devtools/network/"
  })}>
          ${input.onRecordingAction ? html12`
            <devtools-button
              .variant=${Buttons5.Button.Variant.TONAL}
              .jslogContext=${actionName}
              @click=${input.onRecordingAction}>
              ${buttonText}
            </devtools-button>
          ` : nothing8}
        </devtools-widget>
      ` : nothing8}
      <devtools-toolbar
        class="network-summary-bar"
        role="status"
        aria-hidden=${input.showRecordingHint}>
        ${summaryItems.map((item4, index) => html12`
          ${index > 0 ? html12`<div class="toolbar-divider toolbar-item"></div>` : nothing8}
          <div
            class="toolbar-text toolbar-item"
            title=${item4.title}
            aria-label=${item4.title}
            style=${Directives10.styleMap({ color: item4.color ? `var(${item4.color})` : void 0 })}>
            ${item4.text}
          </div>
        `)}
      </devtools-toolbar>
    </devtools-drop-target>
  `, target, {
    container: {
      attributes: {
        id: "network-container"
      },
      classes
    }
  });
};
var NetworkLogViewBase = Common12.ObjectWrapper.eventMixin(
  UI14.Widget.VBox
);
var NetworkLogView = class _NetworkLogView extends NetworkLogViewBase {
  #view;
  #networkInvertFilterSetting;
  #networkHideDataURLSetting;
  #networkHideChromeExtensions;
  #networkShowBlockedCookiesOnlySetting;
  #networkOnlyBlockedRequestsSetting;
  #networkOnlyThirdPartySetting;
  #networkResourceTypeFiltersSetting;
  #networkShowOptionsToGenerateHarWithSensitiveData;
  #createProgressIndicator;
  #networkLogLargeRowsSetting;
  #rowHeight;
  #timeCalculator;
  #durationCalculator;
  #calculator;
  #columns;
  // Accessed in web_tests / legacy_test_runner.
  // eslint-disable-next-line @devtools/prefer-private-class-members
  staleRequests;
  #mainRequestLoadTime;
  #mainRequestDOMContentLoadedTime;
  #filters;
  #timeFilter;
  #hoveredNode;
  #showRecordingHintState;
  #nodeCount;
  #selectedNodeCount;
  #transferSize;
  #selectedTransferSize;
  #resourceSize;
  #selectedResourceSize;
  #baseTime;
  #maxTime;
  #isNodeSelected;
  #isGridFocused;
  #highlightedNode;
  #linkifier;
  // Listeners on objects that outlive this view, removed in dispose().
  #eventDescriptors = [];
  // Accessed in web_tests / legacy_test_runner.
  // eslint-disable-next-line @devtools/prefer-private-class-members
  recording;
  #needsRefresh;
  #headerHeight;
  #groupLookups;
  #activeGroupLookup;
  #textFilterUI;
  #invertFilterUI;
  #moreFiltersDropDownUI;
  // Accessed in web_tests / legacy_test_runner.
  // eslint-disable-next-line @devtools/prefer-private-class-members
  resourceCategoryFilterUI;
  #filterParser;
  #suggestionBuilder;
  // Accessed in web_tests / legacy_test_runner.
  // eslint-disable-next-line @devtools/prefer-private-class-members
  dataGrid;
  #filterBar = null;
  #textFilterSetting;
  #networkRequestToNode;
  #compactMode;
  constructor(filterBarOrElement, createProgressIndicator, networkLogLargeRowsSetting, view = DEFAULT_VIEW11) {
    super(filterBarOrElement instanceof HTMLElement ? filterBarOrElement : void 0);
    this.#view = view;
    this.setMinimumSize(50, 64);
    this.#networkRequestToNode = /* @__PURE__ */ new WeakMap();
    this.#networkInvertFilterSetting = Common12.Settings.Settings.instance().createSetting("network-invert-filter", false);
    this.#networkHideDataURLSetting = Common12.Settings.Settings.instance().createSetting("network-hide-data-url", false);
    this.#networkHideChromeExtensions = Common12.Settings.Settings.instance().createSetting("network-hide-chrome-extensions", false);
    this.#networkShowBlockedCookiesOnlySetting = Common12.Settings.Settings.instance().createSetting("network-show-blocked-cookies-only-setting", false);
    this.#networkOnlyBlockedRequestsSetting = Common12.Settings.Settings.instance().createSetting("network-only-blocked-requests", false);
    this.#networkOnlyThirdPartySetting = Common12.Settings.Settings.instance().createSetting("network-only-third-party-setting", false);
    this.#networkResourceTypeFiltersSetting = Common12.Settings.Settings.instance().createSetting("network-resource-type-filters", {});
    this.#networkShowOptionsToGenerateHarWithSensitiveData = Common12.Settings.Settings.instance().resolve(
      Settings10.NetworkSettings.showOptionsToGenerateHarWithSensitiveDataSettingDescriptor
    );
    this.#createProgressIndicator = createProgressIndicator ?? (() => new Common12.Progress.Progress());
    this.#networkLogLargeRowsSetting = networkLogLargeRowsSetting ?? Common12.Settings.Settings.instance().createSetting("network-log-large-rows", false);
    this.#eventDescriptors.push(this.#networkLogLargeRowsSetting.addChangeListener(updateRowHeight.bind(this), this));
    function updateRowHeight() {
      this.#rowHeight = Boolean(this.#networkLogLargeRowsSetting.get()) ? 41 : 21;
    }
    this.#rowHeight = 0;
    updateRowHeight.call(this);
    this.#timeCalculator = new NetworkTimeCalculator4.NetworkTransferTimeCalculator();
    this.#durationCalculator = new NetworkTimeCalculator4.NetworkTransferDurationCalculator();
    this.#calculator = this.#timeCalculator;
    this.#columns = new NetworkLogViewColumns(
      this,
      this.#timeCalculator,
      this.#durationCalculator,
      this.#networkLogLargeRowsSetting
    );
    this.staleRequests = /* @__PURE__ */ new Set();
    this.#mainRequestLoadTime = -1;
    this.#mainRequestDOMContentLoadedTime = -1;
    this.#filters = [];
    this.#timeFilter = null;
    this.#hoveredNode = null;
    this.#showRecordingHintState = false;
    this.#nodeCount = 0;
    this.#selectedNodeCount = 0;
    this.#transferSize = 0;
    this.#selectedTransferSize = 0;
    this.#resourceSize = 0;
    this.#selectedResourceSize = 0;
    this.#baseTime = -1;
    this.#maxTime = -1;
    this.#isNodeSelected = false;
    this.#isGridFocused = false;
    this.#highlightedNode = null;
    this.#linkifier = new Components4.Linkifier.Linkifier();
    this.recording = false;
    this.#needsRefresh = false;
    this.#headerHeight = 0;
    this.#groupLookups = /* @__PURE__ */ new Map();
    this.#groupLookups.set("Frame", new NetworkFrameGrouper(this));
    this.#activeGroupLookup = null;
    this.#textFilterUI = new UI14.FilterBar.TextFilterUI();
    this.#textFilterUI.addEventListener(UI14.FilterBar.FilterUIEvents.FILTER_CHANGED, this.#filterChanged, this);
    this.#invertFilterUI = new UI14.FilterBar.CheckboxFilterUI(
      i18nString12(UIStrings13.invertFilter),
      true,
      this.#networkInvertFilterSetting,
      "invert-filter"
    );
    this.#eventDescriptors.push(this.#invertFilterUI.addEventListener(
      UI14.FilterBar.FilterUIEvents.FILTER_CHANGED,
      this.#filterChanged.bind(this),
      this
    ));
    UI14.Tooltip.Tooltip.install(this.#invertFilterUI.element(), i18nString12(UIStrings13.invertsFilter));
    const filterItems = Object.entries(Common12.ResourceType.resourceCategories).map(([key, category]) => ({
      name: category.name,
      label: () => category.shortTitle(),
      title: category.title(),
      jslogContext: Platform6.StringUtilities.toKebabCase(key)
    }));
    this.#moreFiltersDropDownUI = new MoreFiltersDropDownUI();
    this.#eventDescriptors.push(this.#moreFiltersDropDownUI.addEventListener(
      UI14.FilterBar.FilterUIEvents.FILTER_CHANGED,
      this.#filterChanged,
      this
    ));
    this.resourceCategoryFilterUI = new UI14.FilterBar.NamedBitSetFilterUI(filterItems, this.#networkResourceTypeFiltersSetting);
    UI14.ARIAUtils.setLabel(this.resourceCategoryFilterUI.element(), i18nString12(UIStrings13.requestTypesToInclude));
    this.#eventDescriptors.push(this.resourceCategoryFilterUI.addEventListener(
      UI14.FilterBar.FilterUIEvents.FILTER_CHANGED,
      this.#filterChanged.bind(this),
      this
    ));
    this.#filterParser = new TextUtils2.TextUtils.FilterParser(searchKeys);
    this.#suggestionBuilder = new UI14.FilterSuggestionBuilder.FilterSuggestionBuilder(searchKeys, _NetworkLogView.#sortSearchValues);
    this.#resetSuggestionBuilder();
    this.dataGrid = this.#columns.dataGrid();
    this.#setupDataGrid();
    this.#columns.sortByCurrentColumn();
    if (filterBarOrElement instanceof UI14.FilterBar.FilterBar) {
      this.filterBar = filterBarOrElement;
    }
    this.#eventDescriptors.push(Common12.Settings.Settings.instance().resolve(Settings10.NetworkSettings.colorCodeResourceTypesSettingDescriptor).addChangeListener(this.#invalidateAllItems.bind(this, false), this));
    SDK11.TargetManager.TargetManager.instance().observeModels(SDK11.NetworkManager.NetworkManager, this, { scoped: true });
    const networkLog = Logs5.NetworkLog.NetworkLog.instance();
    this.#eventDescriptors.push(
      networkLog.addEventListener(Logs5.NetworkLog.Events.RequestAdded, this.#onRequestUpdated, this),
      networkLog.addEventListener(Logs5.NetworkLog.Events.RequestUpdated, this.#onRequestUpdated, this),
      networkLog.addEventListener(Logs5.NetworkLog.Events.RequestRemoved, this.#onRequestRemoved, this),
      networkLog.addEventListener(Logs5.NetworkLog.Events.Reset, this.reset, this)
    );
    this.#updateGroupByFrame();
    this.#eventDescriptors.push(Common12.Settings.Settings.instance().resolve(Settings10.NetworkSettings.groupByFrameSettingDescriptor).addChangeListener(() => this.#updateGroupByFrame()));
    this.#textFilterSetting = Common12.Settings.Settings.instance().createSetting("network-text-filter", "");
    if (this.#textFilterSetting.get()) {
      this.#textFilterUI.setValue(this.#textFilterSetting.get());
    }
    this.requestUpdate();
  }
  performUpdate() {
    const actionRegistry = UI14.ActionRegistry.ActionRegistry.instance();
    const actionName = this.recording ? "inspector-main.reload" : "network.toggle-recording";
    const action3 = actionRegistry.hasAction(actionName) ? actionRegistry.getAction(actionName) : null;
    const shortcutTitle = UI14.ShortcutRegistry.ShortcutRegistry.instance().shortcutTitleForAction(actionName) ?? "";
    this.#view(
      {
        recording: this.recording,
        showRecordingHint: this.#showRecordingHintState,
        recordingActionShortcut: shortcutTitle,
        onRecordingAction: shortcutTitle && action3 ? () => {
          void action3.execute();
        } : void 0,
        nodeCount: this.#nodeCount,
        selectedNodeCount: this.#selectedNodeCount,
        transferSize: this.#transferSize,
        selectedTransferSize: this.#selectedTransferSize,
        resourceSize: this.#resourceSize,
        selectedResourceSize: this.#selectedResourceSize,
        baseTime: this.#baseTime,
        maxTime: this.#maxTime,
        domContentLoadedTime: this.#mainRequestDOMContentLoadedTime,
        loadTime: this.#mainRequestLoadTime,
        isNodeSelected: this.#isNodeSelected,
        isGridFocused: this.#isGridFocused,
        isWaterfallVisible: this.#columns.isWaterfallVisible(),
        dataGridWidget: this.dataGrid.asWidget(),
        waterfallColumn: this.#columns.waterfall(),
        onDrop: this.#handleDrop.bind(this)
      },
      void 0,
      this.contentElement
    );
    this.#columns.updateWaterfallScroller();
  }
  set filterBar(filterBar) {
    if (!filterBar || this.#filterBar === filterBar) {
      return;
    }
    this.#filterBar = filterBar;
    filterBar.clear();
    filterBar.addFilter(this.#textFilterUI);
    filterBar.addFilter(this.#invertFilterUI);
    filterBar.addDivider();
    if (this.#moreFiltersDropDownUI) {
      filterBar.addFilter(this.#moreFiltersDropDownUI);
    }
    filterBar.addFilter(this.resourceCategoryFilterUI);
    filterBar.filterButton().addEventListener(
      UI14.Toolbar.ToolbarButton.Events.CLICK,
      this.dataGrid.scheduleUpdate.bind(
        this.dataGrid,
        true
        /* isFromUser */
      )
    );
  }
  set createProgressIndicator(createProgressIndicator) {
    this.#createProgressIndicator = createProgressIndicator;
  }
  set recordingState(recording) {
    if (this.recording !== recording) {
      this.setRecording(recording);
    }
  }
  set compactMode(compact) {
    if (this.#compactMode === compact) {
      return;
    }
    this.#compactMode = compact;
    this.switchViewMode(!compact);
  }
  #updateGroupByFrame() {
    const value = Common12.Settings.Settings.instance().resolve(Settings10.NetworkSettings.groupByFrameSettingDescriptor).get();
    this.#setGrouping(value ? "Frame" : null);
  }
  static #sortSearchValues(key, values) {
    if (key === NetworkForward2.UIFilter.FilterType.Priority) {
      values.sort((a, b) => {
        const aPriority = PerfUI4.NetworkPriorities.uiLabelToNetworkPriority(a);
        const bPriority = PerfUI4.NetworkPriorities.uiLabelToNetworkPriority(b);
        return PerfUI4.NetworkPriorities.networkPriorityWeight(aPriority) - PerfUI4.NetworkPriorities.networkPriorityWeight(bPriority);
      });
    } else {
      values.sort();
    }
  }
  static #negativeFilter(filter, request) {
    return !filter(request);
  }
  static #requestHostAndPathFilter(regex, request) {
    if (!regex) {
      return false;
    }
    return regex.test(request.parsedURL.urlWithoutScheme());
  }
  // Accessed in web_tests / legacy_test_runner.
  // eslint-disable-next-line @devtools/prefer-private-class-members
  static subdomains(domain) {
    const result = [domain];
    let indexOfPeriod = domain.indexOf(".");
    while (indexOfPeriod !== -1) {
      result.push("*" + domain.substring(indexOfPeriod));
      indexOfPeriod = domain.indexOf(".", indexOfPeriod + 1);
    }
    return result;
  }
  // Accessed in web_tests / legacy_test_runner.
  // eslint-disable-next-line @devtools/prefer-private-class-members
  static createRequestDomainFilter(value) {
    const escapedPattern = value.split("*").map(Platform6.StringUtilities.escapeForRegExp).join(".*");
    return _NetworkLogView.#requestDomainFilter.bind(null, new RegExp("^" + escapedPattern + "$", "i"));
  }
  static #requestDomainFilter(regex, request) {
    return regex.test(request.domain);
  }
  static #runningRequestFilter(request) {
    return !request.finished;
  }
  static #fromCacheRequestFilter(request) {
    return request.cached();
  }
  static #interceptedByServiceWorkerFilter(request) {
    return request.fetchedViaServiceWorker;
  }
  static #initiatedByServiceWorkerFilter(request) {
    return request.initiatedByServiceWorker();
  }
  static #linkPreloadRequestFilter(request) {
    return request.isLinkPreload();
  }
  static #requestResponseHeaderFilter(value, request) {
    return request.responseHeaderValue(value) !== void 0;
  }
  static #requestRequestHeaderFilter(headerName, request) {
    return request.requestHeaders().some((header) => header.name.toLowerCase() === headerName.toLowerCase());
  }
  static #requestResponseHeaderSetCookieFilter(value, request) {
    return Boolean(request.responseHeaderValue("Set-Cookie")?.includes(value));
  }
  static #requestMethodFilter(value, request) {
    return request.requestMethod === value;
  }
  static #requestPriorityFilter(value, request) {
    return request.priority() === value;
  }
  static #requestMimeTypeFilter(value, request) {
    return request.mimeType === value;
  }
  static #requestMixedContentFilter(value, request) {
    if (value === NetworkForward2.UIFilter.MixedContentFilterValues.DISPLAYED) {
      return request.mixedContentType === Security.MixedContentType.OptionallyBlockable;
    }
    if (value === NetworkForward2.UIFilter.MixedContentFilterValues.BLOCKED) {
      return request.mixedContentType === Security.MixedContentType.Blockable && request.wasBlocked();
    }
    if (value === NetworkForward2.UIFilter.MixedContentFilterValues.BLOCK_OVERRIDDEN) {
      return request.mixedContentType === Security.MixedContentType.Blockable && !request.wasBlocked();
    }
    if (value === NetworkForward2.UIFilter.MixedContentFilterValues.ALL) {
      return request.mixedContentType !== Security.MixedContentType.None;
    }
    return false;
  }
  static #requestSchemeFilter(value, request) {
    return request.scheme === value;
  }
  static #requestCookieDomainFilter(value, request) {
    return request.allCookiesIncludingBlockedOnes().some((cookie) => cookie.domain() === value);
  }
  static #requestCookieNameFilter(value, request) {
    return request.allCookiesIncludingBlockedOnes().some((cookie) => cookie.name() === value);
  }
  static #requestCookiePathFilter(value, request) {
    return request.allCookiesIncludingBlockedOnes().some((cookie) => cookie.path() === value);
  }
  static #requestCookieValueFilter(value, request) {
    return request.allCookiesIncludingBlockedOnes().some((cookie) => cookie.value() === value);
  }
  static #requestSetCookieDomainFilter(value, request) {
    return request.responseCookies.some((cookie) => cookie.domain() === value);
  }
  static #requestSetCookieNameFilter(value, request) {
    return request.responseCookies.some((cookie) => cookie.name() === value);
  }
  static #requestSetCookieValueFilter(value, request) {
    return request.responseCookies.some((cookie) => cookie.value() === value);
  }
  static #requestSizeLargerThanFilter(value, request) {
    return request.transferSize > value;
  }
  static #statusCodeFilter(value, request) {
    return String(request.statusCode) === value;
  }
  static #hasOverridesFilter(value, request) {
    if (!value) {
      return false;
    }
    if (value === overrideFilter.no) {
      return request.overrideTypes.length === 0;
    }
    if (value === overrideFilter.yes) {
      return request.overrideTypes.length > 0;
    }
    if (value === overrideFilter.content) {
      return request.overrideTypes.includes("content");
    }
    if (value === overrideFilter.headers) {
      return request.overrideTypes.includes("headers");
    }
    return request.overrideTypes.join(",").includes(value);
  }
  static getHTTPRequestsFilter(request) {
    return request.parsedURL.isValid && request.scheme in HTTPSchemas;
  }
  static #resourceTypeFilter(value, request) {
    return request.resourceType().name() === value;
  }
  static #requestUrlFilter(value, request) {
    const regex = new RegExp(Platform6.StringUtilities.escapeForRegExp(value), "i");
    return regex.test(request.url());
  }
  static #requestTimeFilter(windowStart, windowEnd, request) {
    if (request.issueTime() > windowEnd) {
      return false;
    }
    if (request.endTime !== -1 && request.endTime < windowStart) {
      return false;
    }
    return true;
  }
  static #copyRequestHeaders(request) {
    Host5.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(request.requestHeadersText());
  }
  static #copyResponseHeaders(request) {
    Host5.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(request.responseHeadersText);
  }
  static async #copyResponse(request) {
    const contentData = await request.requestContentData();
    let content;
    if (TextUtils2.ContentData.ContentData.isError(contentData)) {
      content = "";
    } else if (!contentData.isTextContent) {
      content = contentData.asDataUrl() ?? "";
    } else {
      content = contentData.text;
    }
    Host5.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(content);
  }
  #handleDrop(dataTransfer) {
    const items = dataTransfer.items;
    if (!items.length) {
      return;
    }
    const file = items[0].getAsFile();
    if (file) {
      void this.onLoadFromFile(file);
    }
  }
  async onLoadFromFile(file) {
    const outputStream = new Common12.StringOutputStream.StringOutputStream();
    const reader = new Bindings3.FileUtils.ChunkedFileReader(
      file,
      /* chunkSize */
      1e7
    );
    const success = await reader.read(outputStream);
    if (!success) {
      const error = reader.error();
      if (error) {
        this.#harLoadFailed(error.message);
      }
      return;
    }
    let harRoot;
    try {
      harRoot = new HAR.HARFormat.HARRoot(JSON.parse(outputStream.data()));
    } catch (e) {
      this.#harLoadFailed(e);
      return;
    }
    Logs5.NetworkLog.NetworkLog.instance().importRequests(HAR.Importer.Importer.requestsFromHARLog(harRoot.log));
  }
  #harLoadFailed(message) {
    Common12.Console.Console.instance().error("Failed to load HAR file with following error: " + message);
  }
  #setGrouping(groupKey) {
    if (this.#activeGroupLookup) {
      this.#activeGroupLookup.reset();
    }
    const groupLookup = groupKey ? this.#groupLookups.get(groupKey) || null : null;
    this.#activeGroupLookup = groupLookup;
    this.#invalidateAllItems();
  }
  nodeForRequest(request) {
    return this.#networkRequestToNode.get(request) || null;
  }
  headerHeight() {
    return this.#headerHeight;
  }
  setRecording(recording) {
    this.recording = recording;
    this.#updateSummaryBar();
  }
  columns() {
    return this.#columns;
  }
  /**
   * Stops listening to network models, the network log, and settings. Call
   * this when the view is no longer used.
   */
  dispose() {
    const targetManager = SDK11.TargetManager.TargetManager.instance();
    targetManager.unobserveModels(SDK11.NetworkManager.NetworkManager, this);
    for (const resourceTreeModel of targetManager.models(SDK11.ResourceTreeModel.ResourceTreeModel)) {
      resourceTreeModel.removeEventListener(SDK11.ResourceTreeModel.Events.Load, this.#loadEventFired, this);
      resourceTreeModel.removeEventListener(
        SDK11.ResourceTreeModel.Events.DOMContentLoaded,
        this.#domContentLoadedEventFired,
        this
      );
    }
    Common12.EventTarget.removeEventListeners(this.#eventDescriptors);
    this.#eventDescriptors = [];
    this.#linkifier.dispose();
    this.#columns.dispose();
    this.#moreFiltersDropDownUI?.dispose();
  }
  modelAdded(networkManager) {
    const target = networkManager.target();
    if (target.outermostTarget() !== target) {
      return;
    }
    const resourceTreeModel = target.model(SDK11.ResourceTreeModel.ResourceTreeModel);
    if (resourceTreeModel) {
      resourceTreeModel.addEventListener(SDK11.ResourceTreeModel.Events.Load, this.#loadEventFired, this);
      resourceTreeModel.addEventListener(
        SDK11.ResourceTreeModel.Events.DOMContentLoaded,
        this.#domContentLoadedEventFired,
        this
      );
    }
    for (const request of Logs5.NetworkLog.NetworkLog.instance().requests()) {
      if (this.#isInScope(request)) {
        this.#refreshRequest(request);
      }
    }
  }
  modelRemoved(networkManager) {
    const target = networkManager.target();
    if (target.outermostTarget() !== target) {
      return;
    }
    const resourceTreeModel = target.model(SDK11.ResourceTreeModel.ResourceTreeModel);
    if (resourceTreeModel) {
      resourceTreeModel.removeEventListener(SDK11.ResourceTreeModel.Events.Load, this.#loadEventFired, this);
      resourceTreeModel.removeEventListener(
        SDK11.ResourceTreeModel.Events.DOMContentLoaded,
        this.#domContentLoadedEventFired,
        this
      );
    }
    const preserveLog = Common12.Settings.Settings.instance().resolve(SDK11.SDKSettings.preserveNetworkLogSettingDescriptor).get();
    if (!preserveLog) {
      this.reset();
    }
  }
  linkifier() {
    return this.#linkifier;
  }
  setWindow(start, end) {
    if (!start && !end) {
      this.#timeFilter = null;
      this.#timeCalculator.setWindow(null);
    } else {
      this.#timeFilter = _NetworkLogView.#requestTimeFilter.bind(null, start, end);
      this.#timeCalculator.setWindow(new NetworkTimeCalculator4.NetworkTimeBoundary(start, end));
    }
    this.#filterRequests();
  }
  resetFocus() {
    this.dataGrid.element.focus();
  }
  #resetSuggestionBuilder() {
    this.#suggestionBuilder.clear();
    this.#suggestionBuilder.addItem(
      NetworkForward2.UIFilter.FilterType.Is,
      NetworkForward2.UIFilter.IsFilterType.RUNNING
    );
    this.#suggestionBuilder.addItem(
      NetworkForward2.UIFilter.FilterType.Is,
      NetworkForward2.UIFilter.IsFilterType.FROM_CACHE
    );
    this.#suggestionBuilder.addItem(
      NetworkForward2.UIFilter.FilterType.Is,
      NetworkForward2.UIFilter.IsFilterType.SERVICE_WORKER_INTERCEPTED
    );
    this.#suggestionBuilder.addItem(
      NetworkForward2.UIFilter.FilterType.Is,
      NetworkForward2.UIFilter.IsFilterType.SERVICE_WORKER_INITIATED
    );
    this.#suggestionBuilder.addItem(
      NetworkForward2.UIFilter.FilterType.Is,
      NetworkForward2.UIFilter.IsFilterType.PRELOAD
    );
    this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.LargerThan, "100");
    this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.LargerThan, "10k");
    this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.LargerThan, "1M");
    this.#textFilterUI.setSuggestionProvider(this.#suggestionBuilder.completions.bind(this.#suggestionBuilder));
    this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.HasOverrides, overrideFilter.yes);
    this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.HasOverrides, overrideFilter.no);
    this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.HasOverrides, overrideFilter.content);
    this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.HasOverrides, overrideFilter.headers);
  }
  #filterChanged() {
    this.removeAllNodeHighlights();
    this.#parseFilterQuery(this.#textFilterUI.value(), this.#invertFilterUI.checked());
    this.#filterRequests();
    this.#textFilterSetting.set(this.#textFilterUI.value());
    this.#columns.filterChanged();
  }
  async resetFilter() {
    this.#textFilterUI.clear();
  }
  #showRecordingHint() {
    this.#showRecordingHintState = true;
    this.#setHidden(true);
    this.requestUpdate();
  }
  #hideRecordingHint() {
    this.#setHidden(false);
    if (this.#showRecordingHintState) {
      this.#showRecordingHintState = false;
      UI14.ARIAUtils.LiveAnnouncer.alert(i18nString12(UIStrings13.networkDataAvailable));
      this.requestUpdate();
    }
  }
  #setHidden(value) {
    this.dataGrid.setInert(value);
  }
  elementsToRestoreScrollPositionsFor() {
    if (!this.dataGrid) {
      return [];
    }
    return [this.dataGrid.scrollContainer];
  }
  columnExtensionResolved() {
    this.#invalidateAllItems(true);
  }
  #setupDataGrid() {
    this.dataGrid.setRowContextMenuCallback((contextMenu, node) => {
      const request = node.request();
      if (request) {
        this.handleContextMenuForRequest(contextMenu, request);
      }
    });
    this.dataGrid.setEnableAutoScrollToBottom(true);
    this.dataGrid.setName("network-log");
    this.dataGrid.setResizeMethod(DataGrid4.DataGrid.ResizeMethod.LAST);
    this.dataGrid.element.classList.add("network-log-grid");
    this.dataGrid.element.addEventListener("mousemove", this.#dataGridMouseMove.bind(this), true);
    this.dataGrid.element.addEventListener("mouseleave", () => this.#setHoveredNode(null), true);
    this.dataGrid.element.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight" && this.dataGrid.selectedNode) {
        const initiatorLink = this.dataGrid.selectedNode.element().querySelector("button.devtools-link");
        if (initiatorLink) {
          initiatorLink.focus();
        }
      }
      if (Platform6.KeyboardUtilities.isEnterOrSpaceKey(event)) {
        this.dispatchEventToListeners(
          "RequestActivated" /* RequestActivated */,
          { showPanel: "ShowPanel" /* ShowPanel */, takeFocus: true }
        );
        event.consume(true);
      }
    });
    this.dataGrid.element.addEventListener("keyup", (event) => {
      if ((event.key === "r" || event.key === "R") && this.dataGrid.selectedNode) {
        const request = this.dataGrid.selectedNode.request();
        if (!request) {
          return;
        }
        if (SDK11.NetworkManager.NetworkManager.canResendRequest(request, true)) {
          SDK11.NetworkManager.NetworkManager.replayRequest(request);
          void VisualLogging11.logKeyDown(this.dataGrid.selectedNode.element(), event, "resend");
        }
      }
    });
    this.dataGrid.element.addEventListener("focus", this.#onDataGridFocus.bind(this), true);
    this.dataGrid.element.addEventListener("blur", this.#onDataGridBlur.bind(this), true);
    return this.dataGrid;
  }
  #dataGridMouseMove(event) {
    const mouseEvent = event;
    const node = this.dataGrid.dataGridNodeFromNode(mouseEvent.target);
    const highlightInitiatorChain = mouseEvent.shiftKey;
    this.#setHoveredNode(node, highlightInitiatorChain);
  }
  hoveredNode() {
    return this.#hoveredNode;
  }
  #setHoveredNode(node, highlightInitiatorChain) {
    if (this.#hoveredNode) {
      this.#hoveredNode.setHovered(false, false);
    }
    this.#hoveredNode = node;
    if (this.#hoveredNode) {
      this.#hoveredNode.setHovered(true, Boolean(highlightInitiatorChain));
    }
  }
  #updateSummaryBar() {
    let transferSize = 0;
    let resourceSize = 0;
    let selectedNodeNumber = 0;
    let selectedTransferSize = 0;
    let selectedResourceSize = 0;
    let baseTime = -1;
    let maxTime = -1;
    let nodeCount = 0;
    for (const request of Logs5.NetworkLog.NetworkLog.instance().requests()) {
      const node = this.#networkRequestToNode.get(request);
      if (!node) {
        continue;
      }
      nodeCount++;
      const requestTransferSize = request.transferSize;
      transferSize += requestTransferSize;
      const requestResourceSize = request.resourceSize;
      resourceSize += requestResourceSize;
      if (!filteredNetworkRequests.has(node)) {
        selectedNodeNumber++;
        selectedTransferSize += requestTransferSize;
        selectedResourceSize += requestResourceSize;
      }
      const networkManager = SDK11.NetworkManager.NetworkManager.forRequest(request);
      if (networkManager && request.url() === networkManager.target().inspectedURL() && request.resourceType() === Common12.ResourceType.resourceTypes.Document && networkManager.target().parentTarget()?.type() !== SDK11.Target.Type.FRAME) {
        baseTime = request.fromPrefetchCache() ? request.issueTime() : request.startTime;
      }
      if (request.endTime > maxTime) {
        maxTime = request.endTime;
      }
    }
    this.#nodeCount = nodeCount;
    this.#selectedNodeCount = selectedNodeNumber;
    this.#transferSize = transferSize;
    this.#selectedTransferSize = selectedTransferSize;
    this.#resourceSize = resourceSize;
    this.#selectedResourceSize = selectedResourceSize;
    this.#baseTime = baseTime;
    this.#maxTime = maxTime;
    if (!nodeCount) {
      this.#showRecordingHint();
      return;
    }
    this.#hideRecordingHint();
    this.requestUpdate();
  }
  #refreshFrameId = null;
  scheduleRefresh() {
    if (this.#needsRefresh) {
      return;
    }
    this.#needsRefresh = true;
    if (this.isShowing() && this.#refreshFrameId === null) {
      this.#refreshFrameId = window.requestAnimationFrame(() => {
        this.#refreshFrameId = null;
        this.refresh();
      });
    }
  }
  addFilmStripFrames(times) {
    this.#columns.addEventDividers(times, "network-frame-divider");
  }
  selectFilmStripFrame(time) {
    this.#columns.selectFilmStripFrame(time);
  }
  clearFilmStripFrame() {
    this.#columns.clearFilmStripFrame();
  }
  #refreshIfNeeded() {
    if (this.#needsRefresh) {
      this.refresh();
    }
  }
  #invalidateAllItems(deferUpdate) {
    this.staleRequests = new Set(Logs5.NetworkLog.NetworkLog.instance().requests().filter(this.#isInScope));
    if (deferUpdate) {
      this.scheduleRefresh();
    } else {
      this.refresh();
    }
  }
  timeCalculator() {
    return this.#timeCalculator;
  }
  calculator() {
    return this.#calculator;
  }
  setCalculator(x) {
    if (!x || this.#calculator === x) {
      return;
    }
    if (this.#calculator !== x) {
      this.#calculator = x;
      this.#columns.setCalculator(this.#calculator);
    }
    this.#calculator.reset();
    if (this.#calculator.startAtZero) {
      this.#columns.hideEventDividers();
    } else {
      this.#columns.showEventDividers();
    }
    this.#invalidateAllItems();
  }
  #loadEventFired(event) {
    if (!this.recording) {
      return;
    }
    const time = event.data.loadTime;
    if (time) {
      this.#mainRequestLoadTime = time;
      this.#columns.addEventDividers([time], "network-load-divider");
    }
  }
  #domContentLoadedEventFired(event) {
    if (!this.recording) {
      return;
    }
    const { data } = event;
    if (data) {
      this.#mainRequestDOMContentLoadedTime = data;
      this.#columns.addEventDividers([data], "network-dcl-divider");
    }
  }
  wasShown() {
    super.wasShown();
    this.#refreshIfNeeded();
    this.#columns.wasShown();
  }
  willHide() {
    super.willHide();
    if (this.#refreshFrameId !== null) {
      window.cancelAnimationFrame(this.#refreshFrameId);
      this.#refreshFrameId = null;
    }
    this.#columns.willHide();
  }
  flatNodesList() {
    const rootNode = this.dataGrid.rootNode();
    return rootNode.flatChildren();
  }
  #onDataGridFocus() {
    if (this.dataGrid.element.matches(":focus-visible") && !this.#isGridFocused) {
      this.#isGridFocused = true;
      this.requestUpdate();
    }
    this.updateNodeBackground();
  }
  #onDataGridBlur() {
    if (this.#isGridFocused) {
      this.#isGridFocused = false;
      this.requestUpdate();
    }
    this.updateNodeBackground();
  }
  updateNodeBackground() {
    if (this.dataGrid.selectedNode) {
      this.dataGrid.selectedNode.updateBackgroundColor();
    }
  }
  updateNodeSelectedClass(isSelected) {
    if (this.#isNodeSelected === isSelected) {
      return;
    }
    this.#isNodeSelected = isSelected;
    this.requestUpdate();
  }
  stylesChanged() {
    this.#columns.scheduleRefresh();
  }
  #removeNodeAndMaybeAncestors(node) {
    let parent = node.parent;
    if (!parent) {
      return;
    }
    parent.removeChild(node);
    while (parent && !parent.hasChildren() && parent.dataGrid && parent.dataGrid.rootNode() !== parent) {
      const grandparent = parent.parent;
      grandparent.removeChild(parent);
      parent = grandparent;
    }
  }
  // Accessed in web_tests / legacy_test_runner.
  // eslint-disable-next-line @devtools/prefer-private-class-members
  refresh() {
    if (this.#refreshFrameId !== null) {
      window.cancelAnimationFrame(this.#refreshFrameId);
      this.#refreshFrameId = null;
    }
    this.#needsRefresh = false;
    this.removeAllNodeHighlights();
    this.#timeCalculator.updateBoundariesForEventTime(this.#mainRequestLoadTime);
    this.#durationCalculator.updateBoundariesForEventTime(this.#mainRequestLoadTime);
    this.#timeCalculator.updateBoundariesForEventTime(this.#mainRequestDOMContentLoadedTime);
    this.#durationCalculator.updateBoundariesForEventTime(this.#mainRequestDOMContentLoadedTime);
    const nodesToInsert = /* @__PURE__ */ new Map();
    const nodesToRefresh = [];
    const staleNodes = /* @__PURE__ */ new Set();
    while (this.staleRequests.size) {
      const request = this.staleRequests.values().next().value;
      this.staleRequests.delete(request);
      let node = this.#networkRequestToNode.get(request);
      if (!node) {
        node = this.#createNodeForRequest(request);
      }
      staleNodes.add(node);
    }
    for (const node of staleNodes) {
      const request = node.request();
      const isFilteredOut = !this.#applyFilter(request);
      if (isFilteredOut) {
        if (node === this.#hoveredNode) {
          this.#setHoveredNode(null);
        }
        node.selected = false;
      } else {
        nodesToRefresh.push(node);
      }
      this.#timeCalculator.updateBoundaries(request);
      this.#durationCalculator.updateBoundaries(request);
      const newParent = this.#parentNodeForInsert(node);
      const wasAlreadyFiltered = filteredNetworkRequests.has(node);
      if (wasAlreadyFiltered === isFilteredOut && node.parent === newParent) {
        continue;
      }
      if (isFilteredOut) {
        filteredNetworkRequests.add(node);
      } else {
        filteredNetworkRequests.delete(node);
      }
      const removeFromParent = node.parent && (isFilteredOut || node.parent !== newParent);
      if (removeFromParent) {
        this.#removeNodeAndMaybeAncestors(node);
      }
      if (!newParent || isFilteredOut) {
        continue;
      }
      if (!newParent.dataGrid && !nodesToInsert.has(newParent)) {
        nodesToInsert.set(newParent, this.dataGrid.rootNode());
        nodesToRefresh.push(newParent);
      }
      nodesToInsert.set(node, newParent);
    }
    for (const node of nodesToInsert.keys()) {
      nodesToInsert.get(node).appendChild(node);
    }
    for (const node of nodesToRefresh) {
      node.refresh();
    }
    this.#updateSummaryBar();
    if (nodesToInsert.size) {
      this.#columns.sortByCurrentColumn();
    }
    this.dataGrid.updateInstantly();
    this.didRefreshForTest();
  }
  // Accessed in web_tests / legacy_test_runner.
  didRefreshForTest() {
  }
  #parentNodeForInsert(node) {
    if (!this.#activeGroupLookup) {
      return this.dataGrid.rootNode();
    }
    const groupNode = this.#activeGroupLookup.groupNodeForRequest(node.request());
    if (!groupNode) {
      return this.dataGrid.rootNode();
    }
    return groupNode;
  }
  // Accessed in web_tests / legacy_test_runner.
  // eslint-disable-next-line @devtools/prefer-private-class-members
  reset() {
    this.dispatchEventToListeners("RequestActivated" /* RequestActivated */, { showPanel: "HidePanel" /* HidePanel */ });
    this.dispatchEventToListeners("RequestSelected" /* RequestSelected */, null);
    this.#setHoveredNode(null);
    this.#columns.reset();
    this.#timeFilter = null;
    this.#calculator.reset();
    this.#timeCalculator.setWindow(null);
    this.#linkifier.reset();
    if (this.#activeGroupLookup) {
      this.#activeGroupLookup.reset();
    }
    this.staleRequests.clear();
    this.#resetSuggestionBuilder();
    this.#mainRequestLoadTime = -1;
    this.#mainRequestDOMContentLoadedTime = -1;
    this.#networkRequestToNode = /* @__PURE__ */ new WeakMap();
    this.dataGrid.rootNode().removeChildren();
    this.#updateSummaryBar();
    this.scheduleRefresh();
  }
  setTextFilterValue(filterString) {
    this.#textFilterUI.setValue(filterString);
    this.#networkHideDataURLSetting.set(false);
    this.#networkShowBlockedCookiesOnlySetting.set(false);
    this.#networkOnlyBlockedRequestsSetting.set(false);
    this.#networkOnlyThirdPartySetting.set(false);
    this.#networkHideChromeExtensions.set(false);
    this.resourceCategoryFilterUI.reset();
  }
  #createNodeForRequest(request) {
    const node = new NetworkRequestNode(this, request);
    this.#networkRequestToNode.set(request, node);
    filteredNetworkRequests.add(node);
    for (let redirect = request.redirectSource(); redirect; redirect = redirect.redirectSource()) {
      this.#refreshRequest(redirect);
    }
    return node;
  }
  #isInScope(request) {
    const networkManager = SDK11.NetworkManager.NetworkManager.forRequest(request);
    return !networkManager || SDK11.TargetManager.TargetManager.instance().isInScope(networkManager);
  }
  #onRequestUpdated(event) {
    const { request, preserveLog } = event.data;
    if (this.#isInScope(request) || preserveLog) {
      this.#refreshRequest(request);
    }
  }
  #onRequestRemoved(event) {
    const { request } = event.data;
    this.staleRequests.delete(request);
    const node = this.#networkRequestToNode.get(request);
    if (node) {
      this.#removeNodeAndMaybeAncestors(node);
    }
  }
  #refreshRequest(request) {
    _NetworkLogView.subdomains(request.domain).forEach(
      this.#suggestionBuilder.addItem.bind(this.#suggestionBuilder, NetworkForward2.UIFilter.FilterType.Domain)
    );
    this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.Method, request.requestMethod);
    this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.MimeType, request.mimeType);
    this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.Scheme, String(request.scheme));
    this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.StatusCode, String(request.statusCode));
    this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.ResourceType, request.resourceType().name());
    const requestURLSecurityOrigin = request.requestURLSecurityOrigin();
    if (!requestURLSecurityOrigin.isOpaque()) {
      this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.Url, requestURLSecurityOrigin.siteId());
    }
    const priority = request.priority();
    if (priority) {
      this.#suggestionBuilder.addItem(
        NetworkForward2.UIFilter.FilterType.Priority,
        PerfUI4.NetworkPriorities.uiLabelForNetworkPriority(priority)
      );
    }
    if (request.mixedContentType !== Security.MixedContentType.None) {
      this.#suggestionBuilder.addItem(
        NetworkForward2.UIFilter.FilterType.MixedContent,
        NetworkForward2.UIFilter.MixedContentFilterValues.ALL
      );
    }
    if (request.mixedContentType === Security.MixedContentType.OptionallyBlockable) {
      this.#suggestionBuilder.addItem(
        NetworkForward2.UIFilter.FilterType.MixedContent,
        NetworkForward2.UIFilter.MixedContentFilterValues.DISPLAYED
      );
    }
    if (request.mixedContentType === Security.MixedContentType.Blockable) {
      const suggestion = request.wasBlocked() ? NetworkForward2.UIFilter.MixedContentFilterValues.BLOCKED : NetworkForward2.UIFilter.MixedContentFilterValues.BLOCK_OVERRIDDEN;
      this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.MixedContent, suggestion);
    }
    const responseHeaders = request.responseHeaders;
    for (const responseHeader of responseHeaders) {
      this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.HasResponseHeader, responseHeader.name);
      if (responseHeader.name === "Set-Cookie") {
        this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.ResponseHeaderValueSetCookie);
      }
    }
    for (const header of request.requestHeaders()) {
      this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.HasRequestHeader, header.name);
    }
    for (const cookie of request.responseCookies) {
      this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.SetCookieDomain, cookie.domain());
      this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.SetCookieName, cookie.name());
      this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.SetCookieValue, cookie.value());
    }
    for (const cookie of request.allCookiesIncludingBlockedOnes()) {
      this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.CookieDomain, cookie.domain());
      this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.CookieName, cookie.name());
      this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.CookiePath, cookie.path());
      this.#suggestionBuilder.addItem(NetworkForward2.UIFilter.FilterType.CookieValue, cookie.value());
    }
    this.staleRequests.add(request);
    this.scheduleRefresh();
  }
  rowHeight() {
    return this.#rowHeight;
  }
  switchViewMode(gridMode) {
    this.#columns.switchViewMode(gridMode);
  }
  handleContextMenuForRequest(contextMenu, request) {
    contextMenu.appendApplicableItems(request);
    const filtered = this.#filterBar?.hasActiveFilter() ?? false;
    const copyMenu = contextMenu.clipboardSection().appendSubMenuItem(i18nString12(UIStrings13.copy), false, "copy");
    if (request) {
      const openAiAssistanceId = "drjones.network-panel-context";
      if (UI14.ActionRegistry.ActionRegistry.instance().hasAction(openAiAssistanceId)) {
        UI14.Context.Context.instance().setFlavor(SDK11.NetworkRequest.NetworkRequest, request);
        contextMenu.footerSection().appendAction(openAiAssistanceId);
      }
      copyMenu.defaultSection().appendItem(
        i18nString12(UIStrings13.copyURL),
        Host5.InspectorFrontendHost.InspectorFrontendHostInstance.copyText.bind(
          Host5.InspectorFrontendHost.InspectorFrontendHostInstance,
          request.contentURL()
        ),
        { jslogContext: "copy-url" }
      );
      copyMenu.footerSection().appendItem(
        filtered ? i18nString12(UIStrings13.copyAllListedURLs) : i18nString12(UIStrings13.copyAllURLs),
        this.#copyAllURLs.bind(this),
        { jslogContext: "copy-all-urls" }
      );
      if (request.requestHeadersText()) {
        copyMenu.saveSection().appendItem(
          i18nString12(UIStrings13.copyRequestHeaders),
          _NetworkLogView.#copyRequestHeaders.bind(null, request),
          { jslogContext: "copy-request-headers" }
        );
      }
      if (request.responseHeadersText) {
        copyMenu.saveSection().appendItem(
          i18nString12(UIStrings13.copyResponseHeaders),
          _NetworkLogView.#copyResponseHeaders.bind(null, request),
          { jslogContext: "copy-response-headers" }
        );
      }
      if (request.finished) {
        copyMenu.saveSection().appendItem(
          i18nString12(UIStrings13.copyResponse),
          _NetworkLogView.#copyResponse.bind(null, request),
          { jslogContext: "copy-response" }
        );
      }
      const initiator = request.initiator();
      if (initiator) {
        const stack = initiator.stack;
        if (stack) {
          const stackTraceText = computeStackTraceText(stack);
          if (stackTraceText !== "") {
            copyMenu.saveSection().appendItem(i18nString12(UIStrings13.copyStacktrace), () => {
              Host5.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(stackTraceText);
            }, { jslogContext: "copy-stacktrace" });
          }
        }
      }
      const disableIfBlob = request.isBlobRequest();
      if (Host5.Platform.isWin()) {
        copyMenu.defaultSection().appendItem(
          i18nString12(UIStrings13.copyAsCurlCmd),
          this.#copyCurlCommand.bind(this, request, "win"),
          { disabled: disableIfBlob, jslogContext: "copy-as-curl-cmd" }
        );
        copyMenu.defaultSection().appendItem(
          i18nString12(UIStrings13.copyAsCurlBash),
          this.#copyCurlCommand.bind(this, request, "unix"),
          { disabled: disableIfBlob, jslogContext: "copy-as-curl-bash" }
        );
      } else {
        copyMenu.defaultSection().appendItem(
          i18nString12(UIStrings13.copyAsCurl),
          this.#copyCurlCommand.bind(this, request, "unix"),
          { disabled: disableIfBlob, jslogContext: "copy-as-curl" }
        );
      }
      copyMenu.defaultSection().appendItem(
        i18nString12(UIStrings13.copyAsPowershell),
        this.#copyPowerShellCommand.bind(this, request),
        { disabled: disableIfBlob, jslogContext: "copy-as-powershell" }
      );
      copyMenu.defaultSection().appendItem(
        i18nString12(UIStrings13.copyAsFetch),
        this.#copyFetchCall.bind(this, request, 0 /* BROWSER */),
        { disabled: disableIfBlob, jslogContext: "copy-as-fetch" }
      );
      copyMenu.defaultSection().appendItem(
        i18nString12(UIStrings13.copyAsNodejsFetch),
        this.#copyFetchCall.bind(this, request, 1 /* NODE_JS */),
        { disabled: disableIfBlob, jslogContext: "copy-as-nodejs-fetch" }
      );
      this.#appendCopyAsPreloadItem(copyMenu, request);
      if (Host5.Platform.isWin()) {
        copyMenu.footerSection().appendItem(
          filtered ? i18nString12(UIStrings13.copyAllListedAsCurlCmd) : i18nString12(UIStrings13.copyAllAsCurlCmd),
          this.#copyAllCurlCommand.bind(this, "win"),
          { jslogContext: "copy-all-as-curl-cmd" }
        );
        copyMenu.footerSection().appendItem(
          filtered ? i18nString12(UIStrings13.copyAllListedAsCurlBash) : i18nString12(UIStrings13.copyAllAsCurlBash),
          this.#copyAllCurlCommand.bind(this, "unix"),
          { jslogContext: "copy-all-as-curl-bash" }
        );
      } else {
        copyMenu.footerSection().appendItem(
          filtered ? i18nString12(UIStrings13.copyAllListedAsCurl) : i18nString12(UIStrings13.copyAllAsCurl),
          this.#copyAllCurlCommand.bind(this, "unix"),
          { jslogContext: "copy-all-as-curl" }
        );
      }
      copyMenu.footerSection().appendItem(
        filtered ? i18nString12(UIStrings13.copyAllListedAsPowershell) : i18nString12(UIStrings13.copyAllAsPowershell),
        this.#copyAllPowerShellCommand.bind(this),
        { jslogContext: "copy-all-as-powershell" }
      );
      copyMenu.footerSection().appendItem(
        filtered ? i18nString12(UIStrings13.copyAllListedAsFetch) : i18nString12(UIStrings13.copyAllAsFetch),
        this.#copyAllFetchCall.bind(this, 0 /* BROWSER */),
        { jslogContext: "copy-all-as-fetch" }
      );
      copyMenu.footerSection().appendItem(
        filtered ? i18nString12(UIStrings13.copyAllListedAsNodejsFetch) : i18nString12(UIStrings13.copyAllAsNodejsFetch),
        this.#copyAllFetchCall.bind(this, 1 /* NODE_JS */),
        { jslogContext: "copy-all-as-nodejs-fetch" }
      );
    }
    copyMenu.footerSection().appendItem(
      filtered ? i18nString12(UIStrings13.copyAllListedAsHarSanitized) : i18nString12(UIStrings13.copyAllAsHarSanitized),
      this.#copyAllAsHAR.bind(this, { sanitize: true }),
      { jslogContext: "copy-all-as-har" }
    );
    if (this.#networkShowOptionsToGenerateHarWithSensitiveData.get()) {
      copyMenu.footerSection().appendItem(
        filtered ? i18nString12(UIStrings13.copyAllListedAsHarWithSensitiveData) : i18nString12(UIStrings13.copyAllAsHarWithSensitiveData),
        this.#copyAllAsHAR.bind(this, { sanitize: false }),
        { jslogContext: "copy-all-as-har-with-sensitive-data" }
      );
    }
    contextMenu.overrideSection().appendItem(
      i18nString12(UIStrings13.overrideHeaders),
      this.#handleCreateResponseHeaderOverrideClick.bind(this, request),
      {
        disabled: Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(request.url()),
        jslogContext: "override-headers"
      }
    );
    contextMenu.editSection().appendAction(
      "main.clear-console-and-network",
      void 0,
      /* optional=*/
      true
    );
    contextMenu.editSection().appendItem(
      i18nString12(UIStrings13.clearBrowserCache),
      this.#clearBrowserCache.bind(this),
      { jslogContext: "clear-browser-cache" }
    );
    contextMenu.editSection().appendItem(
      i18nString12(UIStrings13.clearBrowserCookies),
      this.#clearBrowserCookies.bind(this),
      { jslogContext: "clear-browser-cookies" }
    );
    if (request) {
      let removeRequestCondition2 = function(pattern) {
        const entry = manager.requestConditions.findCondition(pattern.constructorString);
        if (entry) {
          manager.requestConditions.delete(entry);
          void UI14.ViewManager.ViewManager.instance().showView("network.blocked-urls");
        }
      }, addRequestCondition2 = function(pattern, conditions) {
        const entry = manager.requestConditions.findCondition(pattern.constructorString);
        if (entry) {
          entry.conditions = conditions;
        } else {
          manager.requestConditions.add(SDK11.NetworkManager.RequestCondition.create(pattern, conditions));
        }
        manager.requestConditions.conditionsEnabled = true;
        void UI14.ViewManager.ViewManager.instance().showView("network.blocked-urls");
      };
      var removeRequestCondition = removeRequestCondition2, addRequestCondition = addRequestCondition2;
      const maxBlockedURLLength = 20;
      const manager = SDK11.NetworkManager.MultitargetNetworkManager.instance();
      const blockingMenu = contextMenu.debugSection().appendSubMenuItem(
        i18nString12(UIStrings13.blockRequests),
        /* disabled=*/
        true
      );
      const throttlingMenu = contextMenu.debugSection().appendSubMenuItem(
        i18nString12(UIStrings13.throttleRequests),
        /* disabled=*/
        true
      );
      const parsed = request.parsedURL;
      let urlPatternString = "";
      if (parsed.isValid) {
        urlPatternString = "*://" + Platform6.StringUtilities.escapeForURLPattern(parsed.host);
        if (parsed.port) {
          urlPatternString += ":" + Platform6.StringUtilities.escapeForURLPattern(parsed.port);
        }
        urlPatternString += Platform6.StringUtilities.escapeForURLPattern(parsed.path);
        if (parsed.queryParams) {
          urlPatternString += "?" + Platform6.StringUtilities.escapeForURLPattern(parsed.queryParams);
        }
        if (parsed.fragment) {
          urlPatternString += "#" + Platform6.StringUtilities.escapeForURLPattern(parsed.fragment);
        }
      } else if (parsed.urlWithoutScheme()) {
        urlPatternString = "*://" + Platform6.StringUtilities.escapeForURLPattern(parsed.urlWithoutScheme());
      }
      const urlPattern = urlPatternString && SDK11.NetworkManager.RequestURLPattern.create(
        urlPatternString
      );
      if (urlPattern) {
        throttlingMenu.setEnabled(true);
        blockingMenu.setEnabled(true);
        const existingConditions = manager.requestConditions.findCondition(urlPattern.constructorString);
        const isBlocking = existingConditions?.conditions === SDK11.NetworkManager.BlockingConditions;
        const isThrottling = existingConditions && existingConditions.conditions !== SDK11.NetworkManager.BlockingConditions && existingConditions.conditions !== SDK11.NetworkManager.NoThrottlingConditions;
        const croppedURL = Platform6.StringUtilities.trimMiddle(urlPattern.constructorString, maxBlockedURLLength);
        blockingMenu.debugSection().appendItem(
          isBlocking ? i18nString12(UIStrings13.unblockS, { PH1: croppedURL }) : i18nString12(UIStrings13.blockRequestUrl),
          () => isBlocking ? removeRequestCondition2(urlPattern) : addRequestCondition2(urlPattern, SDK11.NetworkManager.BlockingConditions),
          { jslogContext: "block-request-url" }
        );
        throttlingMenu.debugSection().appendItem(
          isThrottling ? i18nString12(UIStrings13.unthrottleS, { PH1: croppedURL }) : i18nString12(UIStrings13.throttleRequestUrl),
          () => isThrottling ? removeRequestCondition2(urlPattern) : addRequestCondition2(urlPattern, SDK11.NetworkManager.Slow3GConditions),
          { jslogContext: "throttle-request-url" }
        );
      }
      let domainPatternString = "";
      if (parsed.isValid) {
        domainPatternString = "*://" + Platform6.StringUtilities.escapeForURLPattern(parsed.host);
        if (parsed.port) {
          domainPatternString += ":" + Platform6.StringUtilities.escapeForURLPattern(parsed.port);
        }
      } else if (parsed.domain()) {
        domainPatternString = "*://" + Platform6.StringUtilities.escapeForURLPattern(parsed.domain());
      }
      const domainPattern = domainPatternString && SDK11.NetworkManager.RequestURLPattern.create(
        domainPatternString
      );
      if (domainPattern) {
        throttlingMenu.setEnabled(true);
        blockingMenu.setEnabled(true);
        const existingConditions = manager.requestConditions.findCondition(domainPattern.constructorString);
        const isBlocking = existingConditions?.conditions === SDK11.NetworkManager.BlockingConditions;
        const isThrottling = existingConditions && existingConditions.conditions !== SDK11.NetworkManager.BlockingConditions && existingConditions.conditions !== SDK11.NetworkManager.NoThrottlingConditions;
        const croppedURL = Platform6.StringUtilities.trimMiddle(domainPattern.constructorString, maxBlockedURLLength);
        blockingMenu.debugSection().appendItem(
          isBlocking ? i18nString12(UIStrings13.unblockS, { PH1: croppedURL }) : i18nString12(UIStrings13.blockRequestDomain),
          () => isBlocking ? removeRequestCondition2(domainPattern) : addRequestCondition2(domainPattern, SDK11.NetworkManager.BlockingConditions),
          { jslogContext: "block-request-domain" }
        );
        throttlingMenu.debugSection().appendItem(
          isThrottling ? i18nString12(UIStrings13.unthrottleS, { PH1: croppedURL }) : i18nString12(UIStrings13.throttleRequestDomain),
          () => isThrottling ? removeRequestCondition2(domainPattern) : addRequestCondition2(domainPattern, SDK11.NetworkManager.Slow3GConditions),
          { jslogContext: "throttle-request-domain" }
        );
      }
      if (SDK11.NetworkManager.NetworkManager.canResendRequest(request, true)) {
        contextMenu.debugSection().appendItem(
          i18nString12(UIStrings13.resend),
          SDK11.NetworkManager.NetworkManager.replayRequest.bind(null, request),
          { jslogContext: "resend" }
        );
      }
      if (SDK11.NetworkManager.NetworkManager.canResendRequest(request, false)) {
        contextMenu.debugSection().appendItem(
          i18nString12(UIStrings13.editAndResendAsFetch),
          this.#resendFromConsole.bind(this, request),
          { jslogContext: "edit-and-resend-as-fetch" }
        );
      }
    }
  }
  #harRequests() {
    const requests = Logs5.NetworkLog.NetworkLog.instance().requests().filter((request) => this.#applyFilter(request));
    return requests.filter(_NetworkLogView.getHTTPRequestsFilter).filter((request) => {
      return request.finished || request.resourceType() === Common12.ResourceType.resourceTypes.WebSocket && request.responseReceivedTime || Boolean(request.eventSourceMessages()?.length);
    });
  }
  async #copyAllAsHAR(options) {
    const harArchive = { log: await HAR.Log.Log.build(this.#harRequests(), options) };
    Host5.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(JSON.stringify(harArchive, null, 2));
  }
  #copyAllURLs() {
    const requests = Logs5.NetworkLog.NetworkLog.instance().requests().filter((request) => this.#applyFilter(request));
    const nonBlobRequests = this.#filterOutBlobRequests(requests);
    const urls = nonBlobRequests.map((request) => request.url());
    Host5.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(urls.join("\n"));
  }
  async #copyCurlCommand(request, platform) {
    const command = await _NetworkLogView.generateCurlCommand(request, platform);
    Host5.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(command);
  }
  async #copyAllCurlCommand(platform) {
    const requests = Logs5.NetworkLog.NetworkLog.instance().requests().filter((request) => this.#applyFilter(request));
    const commands = await this.#generateAllCurlCommand(requests, platform);
    Host5.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(commands);
  }
  #copyPreloadElement(request) {
    const preloadLink = generatePreloadLink(request);
    Host5.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(preloadLink);
  }
  #appendCopyAsPreloadItem(copyMenu, request) {
    const isHttpOrHttps = request.parsedURL.scheme === "http" || request.parsedURL.scheme === "https";
    const isGetRequest = request.requestMethod === "GET";
    const networkManager = SDK11.NetworkManager.NetworkManager.forRequest(request);
    const resourceTreeModel = networkManager?.target().model(SDK11.ResourceTreeModel.ResourceTreeModel);
    const isMainDocument = Boolean(resourceTreeModel?.mainFrame && resourceTreeModel.mainFrame.id === request.frameId && request.resourceType() === Common12.ResourceType.resourceTypes.Document);
    const disablePreload = !isHttpOrHttps || request.isBlobRequest() || !isGetRequest || isMainDocument || !canPreloadRequest(request);
    copyMenu.defaultSection().appendItem(
      i18nString12(UIStrings13.copyAsPreload),
      this.#copyPreloadElement.bind(this, request),
      { disabled: disablePreload, jslogContext: "copy-as-preload" }
    );
  }
  async #copyFetchCall(request, style) {
    const command = await this.#generateFetchCall(request, style);
    Host5.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(command);
  }
  async #copyAllFetchCall(style) {
    const requests = Logs5.NetworkLog.NetworkLog.instance().requests().filter((request) => this.#applyFilter(request));
    const commands = await this.#generateAllFetchCall(requests, style);
    Host5.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(commands);
  }
  async #resendFromConsole(request) {
    Host5.userMetrics.editResendRequest(Host5.UserMetrics.resendRequestType(request.resourceType()));
    let fetchCommand = await this.#generateFetchCall(request, 0 /* BROWSER */, { commentForbiddenHeaders: true });
    if (!fetchCommand.startsWith("await ")) {
      fetchCommand = "await " + fetchCommand;
    }
    const contextDescription = NetworkRequestNode.getExecutionContextDescription(request);
    if (contextDescription) {
      const contextComments = "// " + i18nString12(UIStrings13.originallyCalledFromContext, { PH1: contextDescription }) + "\n// " + i18nString12(UIStrings13.selectExecutionContextInConsole) + "\n";
      fetchCommand = contextComments + fetchCommand;
    }
    fetchCommand += "\n// " + i18nString12(UIStrings13.editAndEnterToResend);
    UI14.InspectorView.InspectorView.instance().showDrawer({ focus: false, hasTargetDrawer: true });
    void UI14.ViewManager.ViewManager.instance().showView(
      "console-view",
      /* userGesture */
      false,
      /* omitFocus */
      true
    );
    _NetworkLogView.#logResendConsoleMessage(request);
    const consoleViewWrapper = await UI14.ViewManager.ViewManager.instance().view("console-view");
    if (!consoleViewWrapper) {
      return;
    }
    const widget11 = await consoleViewWrapper.widget();
    const consoleView = widget11;
    if (typeof consoleView.insertIntoPrompt !== "function") {
      return;
    }
    consoleView.insertIntoPrompt(fetchCommand);
  }
  static #logResendConsoleMessage(request) {
    const target = SDK11.TargetManager.TargetManager.instance().primaryPageTarget();
    if (!target) {
      return;
    }
    const runtimeModel = target.model(SDK11.RuntimeModel.RuntimeModel);
    const consoleModel = target.model(SDK11.ConsoleModel.ConsoleModel);
    if (!runtimeModel || !consoleModel) {
      return;
    }
    const method = request.requestMethod;
    const name = request.name();
    const logMessage = i18nString12(UIStrings13.resendableCopyOfRequest, { PH1: method, PH2: name });
    const requestId = request.requestId();
    const message = new SDK11.ConsoleModel.ConsoleMessage(
      runtimeModel,
      Log.LogEntrySource.Network,
      Log.LogEntryLevel.Info,
      logMessage,
      {
        affectedResources: { requestId }
      }
    );
    consoleModel.addMessage(message);
    Logs5.NetworkLog.NetworkLog.instance().associateConsoleMessageWithRequest(message, requestId);
    message.url = void 0;
    message.line = 0;
    message.column = 0;
    message.stackTrace = void 0;
  }
  async #copyPowerShellCommand(request) {
    const command = await this.#generatePowerShellCommand(request);
    Host5.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(command);
  }
  async #copyAllPowerShellCommand() {
    const requests = Logs5.NetworkLog.NetworkLog.instance().requests().filter((request) => this.#applyFilter(request));
    const commands = await this.#generateAllPowerShellCommand(requests);
    Host5.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(commands);
  }
  async exportAll(options) {
    const mainTarget = SDK11.TargetManager.TargetManager.instance().scopeTarget();
    if (!mainTarget) {
      return;
    }
    const url = mainTarget.inspectedURL();
    const parsedURL = Common12.ParsedURL.ParsedURL.fromString(url);
    const filename = parsedURL ? parsedURL.host : "network-log";
    const stream = new Bindings3.FileUtils.FileOutputStream(Workspace.FileManager.FileManager.instance());
    if (!await stream.open(Common12.ParsedURL.ParsedURL.concatenate(filename, ".har"))) {
      return;
    }
    const progressIndicator = this.#createProgressIndicator();
    try {
      await HAR.Writer.Writer.write(stream, this.#harRequests(), options, progressIndicator);
    } finally {
      progressIndicator.done = true;
      void stream.close();
    }
  }
  async #handleCreateResponseHeaderOverrideClick(request) {
    const requestLocation = NetworkForward2.UIRequestLocation.UIRequestLocation.responseHeaderMatch(request, { name: "", value: "" });
    const networkPersistenceManager = Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance();
    if (networkPersistenceManager.project()) {
      Common12.Settings.Settings.instance().resolve(Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor).set(true);
      await networkPersistenceManager.getOrCreateHeadersUISourceCodeFromUrl(request.url());
      await Common12.Revealer.reveal(requestLocation);
    } else {
      UI14.InspectorView.InspectorView.instance().displaySelectOverrideFolderInfobar(async () => {
        await Sources.SourcesNavigator.OverridesNavigatorView.setupNewWorkspace();
        await networkPersistenceManager.getOrCreateHeadersUISourceCodeFromUrl(request.url());
        await Common12.Revealer.reveal(requestLocation);
      });
    }
  }
  #clearBrowserCache() {
    if (confirm(i18nString12(UIStrings13.areYouSureYouWantToClearBrowser))) {
      SDK11.NetworkManager.MultitargetNetworkManager.instance().clearBrowserCache();
    }
  }
  #clearBrowserCookies() {
    if (confirm(i18nString12(UIStrings13.areYouSureYouWantToClearBrowserCookies))) {
      SDK11.NetworkManager.MultitargetNetworkManager.instance().clearBrowserCookies();
    }
  }
  #applyFilter(request) {
    if (this.#timeFilter && !this.#timeFilter(request)) {
      return false;
    }
    const categoryName = request.resourceType().category().name;
    if (!this.resourceCategoryFilterUI.accept(categoryName)) {
      return false;
    }
    const [hideDataURL, blockedCookies, blockedRequests, thirdParty, hideExtensionURL] = [
      this.#networkHideDataURLSetting.get(),
      this.#networkShowBlockedCookiesOnlySetting.get(),
      this.#networkOnlyBlockedRequestsSetting.get(),
      this.#networkOnlyThirdPartySetting.get(),
      this.#networkHideChromeExtensions.get()
    ];
    if (hideDataURL && (request.parsedURL.isDataURL() || request.parsedURL.isBlobURL())) {
      return false;
    }
    if (blockedCookies && !request.blockedResponseCookies().length) {
      return false;
    }
    if (blockedRequests && !request.wasBlocked() && !request.corsErrorStatus()) {
      return false;
    }
    if (thirdParty && request.isSameSite()) {
      return false;
    }
    if (hideExtensionURL && request.scheme === "chrome-extension") {
      return false;
    }
    for (let i = 0; i < this.#filters.length; ++i) {
      if (!this.#filters[i](request)) {
        return false;
      }
    }
    return true;
  }
  #isValidUrl(url) {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }
  #parseFilterQuery(query, invert) {
    const descriptors = this.#filterParser.parse(query);
    this.#filters = descriptors.map((descriptor) => {
      const key = descriptor.key;
      const text = descriptor.text || "";
      const regex = descriptor.regex;
      let filter;
      if (key) {
        const defaultText = Platform6.StringUtilities.escapeForRegExp(key + ":" + text);
        filter = this.#createSpecialFilter(key, text) || _NetworkLogView.#requestHostAndPathFilter.bind(null, new RegExp(defaultText, "i"));
      } else if (descriptor.regex) {
        filter = _NetworkLogView.#requestHostAndPathFilter.bind(null, regex);
      } else if (this.#isValidUrl(text)) {
        filter = _NetworkLogView.#requestUrlFilter.bind(null, text);
      } else {
        filter = _NetworkLogView.#requestHostAndPathFilter.bind(
          null,
          new RegExp(Platform6.StringUtilities.escapeForRegExp(text), "i")
        );
      }
      if (descriptor.negative && !invert || !descriptor.negative && invert) {
        return _NetworkLogView.#negativeFilter.bind(null, filter);
      }
      return filter;
    });
  }
  #createSpecialFilter(type, value) {
    switch (type) {
      case NetworkForward2.UIFilter.FilterType.Domain:
        return _NetworkLogView.createRequestDomainFilter(value);
      case NetworkForward2.UIFilter.FilterType.HasResponseHeader:
        return _NetworkLogView.#requestResponseHeaderFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.ResponseHeaderValueSetCookie:
        return _NetworkLogView.#requestResponseHeaderSetCookieFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.HasRequestHeader:
        return _NetworkLogView.#requestRequestHeaderFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.Is:
        if (value.toLowerCase() === NetworkForward2.UIFilter.IsFilterType.RUNNING) {
          return _NetworkLogView.#runningRequestFilter;
        }
        if (value.toLowerCase() === NetworkForward2.UIFilter.IsFilterType.FROM_CACHE) {
          return _NetworkLogView.#fromCacheRequestFilter;
        }
        if (value.toLowerCase() === NetworkForward2.UIFilter.IsFilterType.SERVICE_WORKER_INTERCEPTED) {
          return _NetworkLogView.#interceptedByServiceWorkerFilter;
        }
        if (value.toLowerCase() === NetworkForward2.UIFilter.IsFilterType.SERVICE_WORKER_INITIATED) {
          return _NetworkLogView.#initiatedByServiceWorkerFilter;
        }
        if (value.toLowerCase() === NetworkForward2.UIFilter.IsFilterType.PRELOAD) {
          return _NetworkLogView.#linkPreloadRequestFilter;
        }
        break;
      case NetworkForward2.UIFilter.FilterType.LargerThan:
        return this.#createSizeFilter(value.toLowerCase());
      case NetworkForward2.UIFilter.FilterType.Method:
        return _NetworkLogView.#requestMethodFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.MimeType:
        return _NetworkLogView.#requestMimeTypeFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.MixedContent:
        return _NetworkLogView.#requestMixedContentFilter.bind(
          null,
          value
        );
      case NetworkForward2.UIFilter.FilterType.Scheme:
        return _NetworkLogView.#requestSchemeFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.SetCookieDomain:
        return _NetworkLogView.#requestSetCookieDomainFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.SetCookieName:
        return _NetworkLogView.#requestSetCookieNameFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.SetCookieValue:
        return _NetworkLogView.#requestSetCookieValueFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.CookieDomain:
        return _NetworkLogView.#requestCookieDomainFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.CookieName:
        return _NetworkLogView.#requestCookieNameFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.CookiePath:
        return _NetworkLogView.#requestCookiePathFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.CookieValue:
        return _NetworkLogView.#requestCookieValueFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.Priority:
        return _NetworkLogView.#requestPriorityFilter.bind(
          null,
          PerfUI4.NetworkPriorities.uiLabelToNetworkPriority(value)
        );
      case NetworkForward2.UIFilter.FilterType.StatusCode:
        return _NetworkLogView.#statusCodeFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.HasOverrides:
        return _NetworkLogView.#hasOverridesFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.ResourceType:
        return _NetworkLogView.#resourceTypeFilter.bind(null, value);
      case NetworkForward2.UIFilter.FilterType.Url:
        return _NetworkLogView.#requestUrlFilter.bind(null, value);
    }
    return null;
  }
  #createSizeFilter(value) {
    let multiplier = 1;
    if (value.endsWith("k")) {
      multiplier = 1e3;
      value = value.substring(0, value.length - 1);
    } else if (value.endsWith("m")) {
      multiplier = 1e3 * 1e3;
      value = value.substring(0, value.length - 1);
    }
    const quantity = Number(value);
    if (isNaN(quantity)) {
      return null;
    }
    return _NetworkLogView.#requestSizeLargerThanFilter.bind(null, quantity * multiplier);
  }
  #filterRequests() {
    this.removeAllNodeHighlights();
    this.#invalidateAllItems();
  }
  #reveal(request) {
    this.removeAllNodeHighlights();
    const node = this.#networkRequestToNode.get(request);
    if (!node?.dataGrid) {
      return null;
    }
    if (node.parent && node.parent instanceof NetworkGroupNode) {
      node.parent.reveal();
      node.parent.expand();
    }
    node.reveal();
    return node;
  }
  revealAndHighlightRequest(request) {
    const node = this.#reveal(request);
    if (node) {
      this.#highlightNode(node);
    }
  }
  revealAndHighlightRequestWithId(requestId) {
    const request = Logs5.NetworkLog.NetworkLog.instance().requestByManagerAndId(requestId.manager, requestId.requestId);
    if (request) {
      this.revealAndHighlightRequest(request);
    }
  }
  selectRequest(request, options) {
    const defaultOptions = { clearFilter: true };
    const { clearFilter } = options || defaultOptions;
    if (clearFilter) {
      this.setTextFilterValue("");
    }
    const node = this.#reveal(request);
    if (node) {
      node.select();
    }
  }
  removeAllNodeHighlights() {
    if (this.#highlightedNode) {
      this.#highlightedNode.element().classList.remove("highlighted-row");
      this.#highlightedNode = null;
    }
  }
  #highlightNode(node) {
    UI14.UIUtils.runCSSAnimationOnce(node.element(), "highlighted-row");
    this.#highlightedNode = node;
  }
  #filterOutBlobRequests(requests) {
    return requests.filter((request) => !request.isBlobRequest());
  }
  static #getValidClipboardUrl(url) {
    if (Common12.ParsedURL.schemeIs(url, "blob:") || Common12.ParsedURL.schemeIs(url, "filesystem:") || !Common12.ParsedURL.hasWebSafeScheme(url)) {
      return null;
    }
    return url;
  }
  async #generateFetchCall(request, style, generateOptions) {
    const internalOnly = /* @__PURE__ */ new Set(["method", "path", "scheme", "version"]);
    const shouldFilterHeader = (name, value) => {
      const lowerName = name.toLowerCase();
      if (internalOnly.has(lowerName) || name.includes(":")) {
        return true;
      }
      if (generateOptions?.commentForbiddenHeaders) {
        return false;
      }
      return lowerName === "user-agent" || isForbiddenHeader(name, value);
    };
    const credentialHeaders = /* @__PURE__ */ new Set(["cookie", "authorization"]);
    const validUrl = _NetworkLogView.#getValidClipboardUrl(request.url());
    if (!validUrl) {
      return i18nString12(UIStrings13.unsupportedUrlScheme, { PH1: "//" });
    }
    const url = JSON.stringify(validUrl);
    const requestHeaders = request.requestHeaders();
    const headerData = requestHeaders.reduce((result, header) => {
      const name = header.name;
      if (!shouldFilterHeader(name, header.value)) {
        result.append(name, header.value);
      }
      return result;
    }, new Headers());
    const headers = {};
    for (const headerArray of headerData) {
      headers[headerArray[0]] = headerArray[1];
    }
    const credentials = request.includedRequestCookies().length || requestHeaders.some(({ name }) => credentialHeaders.has(name.toLowerCase())) ? "include" : "omit";
    const referrerHeader = requestHeaders.find(({ name }) => name.toLowerCase() === "referer");
    const referrer = referrerHeader ? referrerHeader.value : void 0;
    const requestBody = await request.requestFormData();
    const fetchOptions = {
      headers: Object.keys(headers).length ? headers : void 0,
      referrer,
      body: requestBody,
      method: request.requestMethod,
      mode: "cors"
    };
    if (style === 1 /* NODE_JS */) {
      const cookieHeader = requestHeaders.find((header) => header.name.toLowerCase() === "cookie");
      const extraHeaders = {};
      delete fetchOptions.mode;
      if (cookieHeader) {
        extraHeaders["cookie"] = cookieHeader.value;
      }
      if (referrer) {
        delete fetchOptions.referrer;
        extraHeaders["Referer"] = referrer;
      }
      if (Object.keys(extraHeaders).length) {
        fetchOptions.headers = {
          ...headers,
          ...extraHeaders
        };
      }
    } else {
      fetchOptions.credentials = credentials;
    }
    let options = JSON.stringify(fetchOptions, null, 2);
    if (generateOptions?.commentForbiddenHeaders) {
      options = commentForbiddenHeaders(options);
    }
    return `fetch(${url}, ${options});`;
  }
  async #generateAllFetchCall(requests, style) {
    const nonBlobRequests = this.#filterOutBlobRequests(requests);
    const commands = await Promise.all(nonBlobRequests.map((request) => this.#generateFetchCall(request, style)));
    return commands.join(" ;\n");
  }
  static async generateCurlCommand(request, platform) {
    let command = [];
    const ignoredHeaders = /* @__PURE__ */ new Set(["accept-encoding", "host", "method", "path", "scheme", "version", "authority", "protocol"]);
    function escapeStringWin(str) {
      const encapsChars = '^"';
      return encapsChars + str.replace(/\\/g, "\\\\").replace(/"/g, '""').replace(/[^a-zA-Z0-9\s_\-:=+~'\/.',?;*]/g, "^$&").replace(/%(?=[a-zA-Z0-9_])/g, "%^").replace(/[^ -~\r\n]/g, " ").replace(/\r?\n|\r/g, "^\n\n") + encapsChars;
    }
    function escapeStringPosix(str) {
      function escapeCharacter(x) {
        const code = x.charCodeAt(0);
        let hexString = code.toString(16);
        while (hexString.length < 4) {
          hexString = "0" + hexString;
        }
        return "\\u" + hexString;
      }
      if (/[\0-\x1F\x7F-\x9F!]|\'/.test(str)) {
        return "$'" + str.replace(/\\/g, "\\\\").replace(/\'/g, "\\'").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/[\0-\x1F\x7F-\x9F!]/g, escapeCharacter) + "'";
      }
      return "'" + str + "'";
    }
    const escapeString = platform === "win" ? escapeStringWin : escapeStringPosix;
    const validUrl = _NetworkLogView.#getValidClipboardUrl(request.url());
    if (!validUrl) {
      return i18nString12(UIStrings13.unsupportedUrlScheme, { PH1: "#" });
    }
    command.push("--url " + escapeString(validUrl).replace(/[[{}\]]/g, "\\$&"));
    let inferredMethod = "GET";
    const data = [];
    const formData = await request.requestFormData();
    if (formData) {
      data.push("--data-raw " + escapeString(formData));
      ignoredHeaders.add("content-length");
      inferredMethod = "POST";
    }
    if (request.requestMethod !== inferredMethod) {
      command.push("-X " + escapeString(request.requestMethod));
    }
    const requestHeaders = request.requestHeaders();
    for (let i = 0; i < requestHeaders.length; i++) {
      const header = requestHeaders[i];
      const name = header.name.replace(/^:/, "");
      if (ignoredHeaders.has(name.toLowerCase())) {
        continue;
      }
      const value = header.value;
      if (!value.trim()) {
        command.push("-H " + escapeString(name + ";"));
      } else if (name.toLowerCase() === "cookie" && value.includes("=")) {
        command.push("-b " + escapeString(value));
      } else {
        command.push("-H " + escapeString(name + ": " + value));
      }
    }
    command = command.concat(data);
    if (request.securityState() === Security.SecurityState.Insecure) {
      command.push("--insecure");
    }
    return "curl " + command.join(command.length >= 3 ? platform === "win" ? " ^\n  " : " \\\n  " : " ");
  }
  async #generateAllCurlCommand(requests, platform) {
    const nonBlobRequests = this.#filterOutBlobRequests(requests);
    const commands = await Promise.all(nonBlobRequests.map((request) => _NetworkLogView.generateCurlCommand(request, platform)));
    if (platform === "win") {
      return commands.join(" &\r\n");
    }
    return commands.join(" ;\n");
  }
  async #generatePowerShellCommand(request) {
    const command = [];
    const ignoredHeaders = /* @__PURE__ */ new Set([
      "host",
      "connection",
      "proxy-connection",
      "content-length",
      "expect",
      "range",
      "content-type",
      "user-agent",
      "cookie"
    ]);
    function escapeString(str) {
      return '"' + str.replace(/[`\$"]/g, "`$&").replace(/[^\x20-\x7E]/g, (char) => "$([char]" + char.charCodeAt(0) + ")") + '"';
    }
    function generatePowerShellSession(request2) {
      const requestHeaders2 = request2.requestHeaders();
      const props = [];
      const userAgentHeader = requestHeaders2.find(({ name }) => name.toLowerCase() === "user-agent");
      if (userAgentHeader) {
        props.push(`$session.UserAgent = ${escapeString(userAgentHeader.value)}`);
      }
      for (const includedCookie of request2.includedRequestCookies()) {
        const name = escapeString(includedCookie.cookie.name());
        const value = escapeString(includedCookie.cookie.value());
        const domain = escapeString(includedCookie.cookie.domain());
        props.push(`$session.Cookies.Add((New-Object System.Net.Cookie(${name}, ${value}, "/", ${domain})))`);
      }
      if (props.length) {
        return "$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession\n" + props.join("\n") + "\n";
      }
      return null;
    }
    const validUrl = _NetworkLogView.#getValidClipboardUrl(request.url());
    if (!validUrl) {
      return i18nString12(UIStrings13.unsupportedUrlScheme, { PH1: "#" });
    }
    command.push("-Uri " + escapeString(validUrl));
    if (request.requestMethod !== "GET") {
      command.push("-Method " + escapeString(request.requestMethod));
    }
    const session = generatePowerShellSession(request);
    if (session) {
      command.push("-WebSession $session");
    }
    const requestHeaders = request.requestHeaders();
    const headerNameValuePairs = [];
    for (const header of requestHeaders) {
      const name = header.name.replace(/^:/, "");
      if (ignoredHeaders.has(name.toLowerCase())) {
        continue;
      }
      headerNameValuePairs.push(escapeString(name) + "=" + escapeString(header.value));
    }
    if (headerNameValuePairs.length) {
      command.push("-Headers @{\n" + headerNameValuePairs.join("\n  ") + "\n}");
    }
    const contentTypeHeader = requestHeaders.find(({ name }) => name.toLowerCase() === "content-type");
    if (contentTypeHeader) {
      command.push("-ContentType " + escapeString(contentTypeHeader.value));
    }
    const formData = await request.requestFormData();
    if (formData) {
      const body = escapeString(formData);
      if (/[^\x20-\x7E]/.test(formData)) {
        command.push("-Body ([System.Text.Encoding]::UTF8.GetBytes(" + body + "))");
      } else {
        command.push("-Body " + body);
      }
    }
    const prelude = session || "";
    return prelude + "Invoke-WebRequest -UseBasicParsing " + command.join(command.length >= 3 ? " `\n" : " ");
  }
  async #generateAllPowerShellCommand(requests) {
    const nonBlobRequests = this.#filterOutBlobRequests(requests);
    const commands = await Promise.all(nonBlobRequests.map((request) => this.#generatePowerShellCommand(request)));
    return commands.join(";\r\n");
  }
  static getDCLEventColor() {
    return "--sys-color-blue";
  }
  static getLoadEventColor() {
    return "--sys-color-error";
  }
};
function computeStackTraceText(stackTrace) {
  let stackTraceText = "";
  for (const frame of stackTrace.callFrames) {
    const functionName = UI14.UIUtils.beautifyFunctionName(frame.functionName);
    stackTraceText += `${functionName} @ ${frame.url}:${frame.lineNumber + 1}
`;
  }
  if (stackTrace.parent) {
    stackTraceText += computeStackTraceText(stackTrace.parent);
  }
  return stackTraceText;
}
var filteredNetworkRequests = /* @__PURE__ */ new WeakSet();
function isRequestFilteredOut(request) {
  return filteredNetworkRequests.has(request);
}
var HTTPSchemas = {
  http: true,
  https: true,
  ws: true,
  wss: true
};
var searchKeys = Object.values(NetworkForward2.UIFilter.FilterType);
var overrideFilter = {
  yes: "yes",
  no: "no",
  content: "content",
  headers: "headers"
};
var MORE_FILTERS_DEFAULT_VIEW = (input, _output, target) => {
  const openMenu = (event) => {
    const buttonElement = event.currentTarget;
    const contextMenu = new UI14.ContextMenu.ContextMenu(event, {
      useSoftMenu: true,
      keepOpen: true,
      x: buttonElement.getBoundingClientRect().left,
      y: buttonElement.getBoundingClientRect().top + buttonElement.offsetHeight,
      onSoftMenuClosed: () => setTimeout(() => buttonElement.removeAttribute("aria-expanded"), 50)
    });
    contextMenu.defaultSection().appendCheckboxItem(i18nString12(UIStrings13.hideDataUrls), input.onHideDataURLsChange, {
      checked: input.hideDataURLs,
      tooltip: i18nString12(UIStrings13.hidesDataAndBlobUrls),
      jslogContext: "hide-data-urls"
    });
    contextMenu.defaultSection().appendCheckboxItem(
      i18nString12(UIStrings13.chromeExtensions),
      input.onHideChromeExtensionsChange,
      {
        checked: input.hideChromeExtensions,
        tooltip: i18nString12(UIStrings13.hideChromeExtension),
        jslogContext: "hide-extension-urls"
      }
    );
    contextMenu.defaultSection().appendSeparator();
    contextMenu.defaultSection().appendCheckboxItem(
      i18nString12(UIStrings13.hasBlockedCookies),
      input.onShowBlockedCookiesOnlyChange,
      {
        checked: input.showBlockedCookiesOnly,
        tooltip: i18nString12(UIStrings13.onlyShowRequestsWithBlockedCookies),
        jslogContext: "only-blocked-response-cookies"
      }
    );
    contextMenu.defaultSection().appendCheckboxItem(
      i18nString12(UIStrings13.blockedRequests),
      input.onOnlyBlockedRequestsChange,
      {
        checked: input.onlyBlockedRequests,
        tooltip: i18nString12(UIStrings13.onlyShowBlockedRequests),
        jslogContext: "only-blocked-requests"
      }
    );
    contextMenu.defaultSection().appendCheckboxItem(i18nString12(UIStrings13.thirdParty), input.onOnlyThirdPartyChange, {
      checked: input.onlyThirdParty,
      tooltip: i18nString12(UIStrings13.onlyShowThirdPartyRequests),
      jslogContext: "only-3rd-party-requests"
    });
    buttonElement.setAttribute("aria-expanded", "true");
    void contextMenu.show();
  };
  render12(html12`
    <button
      class="toolbar-button toolbar-item toolbar-has-dropdown dropdown-filterbar"
      title=${input.tooltip}
      aria-label=${input.tooltip}
      aria-haspopup="true"
      @click=${openMenu}>
      <devtools-adorner
        class="active-filters-count"
        ?hidden=${input.activeFiltersCount === 0}
        .name=${"countWrapper"}>
        <span>${input.activeFiltersCount}</span>
      </devtools-adorner>
      <div class="toolbar-text">${i18nString12(UIStrings13.moreFilters)}</div>
      <devtools-icon
        name="triangle-down"
        class="toolbar-dropdown-arrow">
      </devtools-icon>
    </button>
  `, target, {
    container: {
      attributes: {
        "aria-label": "Show only/hide requests dropdown",
        jslog: VisualLogging11.dropDown("more-filters").track({ click: true })
      }
    }
  });
};
var MoreFiltersDropDownUI = class extends Common12.ObjectWrapper.ObjectWrapper {
  #filterElement;
  #view;
  #networkHideDataURLSetting;
  #networkHideChromeExtensionsSetting;
  #networkShowBlockedCookiesOnlySetting;
  #networkOnlyBlockedRequestsSetting;
  #networkOnlyThirdPartySetting;
  constructor(view = MORE_FILTERS_DEFAULT_VIEW) {
    super();
    this.#view = view;
    this.#networkHideDataURLSetting = Common12.Settings.Settings.instance().createSetting("network-hide-data-url", false);
    this.#networkHideChromeExtensionsSetting = Common12.Settings.Settings.instance().createSetting("network-hide-chrome-extensions", false);
    this.#networkShowBlockedCookiesOnlySetting = Common12.Settings.Settings.instance().createSetting("network-show-blocked-cookies-only-setting", false);
    this.#networkOnlyBlockedRequestsSetting = Common12.Settings.Settings.instance().createSetting("network-only-blocked-requests", false);
    this.#networkOnlyThirdPartySetting = Common12.Settings.Settings.instance().createSetting("network-only-third-party-setting", false);
    this.#networkHideDataURLSetting.addChangeListener(this.#onSettingChanged, this);
    this.#networkHideChromeExtensionsSetting.addChangeListener(this.#onSettingChanged, this);
    this.#networkShowBlockedCookiesOnlySetting.addChangeListener(this.#onSettingChanged, this);
    this.#networkOnlyBlockedRequestsSetting.addChangeListener(this.#onSettingChanged, this);
    this.#networkOnlyThirdPartySetting.addChangeListener(this.#onSettingChanged, this);
    this.#filterElement = document.createElement("div");
    this.performUpdate();
  }
  /** Removes the listeners on the filter settings. */
  dispose() {
    this.#networkHideDataURLSetting.removeChangeListener(this.#onSettingChanged, this);
    this.#networkHideChromeExtensionsSetting.removeChangeListener(this.#onSettingChanged, this);
    this.#networkShowBlockedCookiesOnlySetting.removeChangeListener(this.#onSettingChanged, this);
    this.#networkOnlyBlockedRequestsSetting.removeChangeListener(this.#onSettingChanged, this);
    this.#networkOnlyThirdPartySetting.removeChangeListener(this.#onSettingChanged, this);
  }
  #onSettingChanged() {
    this.performUpdate();
    this.dispatchEventToListeners(UI14.FilterBar.FilterUIEvents.FILTER_CHANGED);
  }
  selectedFilters() {
    const filters = [
      ...this.#networkHideDataURLSetting.get() ? [i18nString12(UIStrings13.hideDataUrls)] : [],
      ...this.#networkHideChromeExtensionsSetting.get() ? [i18nString12(UIStrings13.chromeExtensions)] : [],
      ...this.#networkShowBlockedCookiesOnlySetting.get() ? [i18nString12(UIStrings13.hasBlockedCookies)] : [],
      ...this.#networkOnlyBlockedRequestsSetting.get() ? [i18nString12(UIStrings13.blockedRequests)] : [],
      ...this.#networkOnlyThirdPartySetting.get() ? [i18nString12(UIStrings13.thirdParty)] : []
    ];
    return filters;
  }
  performUpdate() {
    const selectedFilters = this.selectedFilters();
    const tooltip = selectedFilters.length ? selectedFilters.join(", ") : i18nString12(UIStrings13.showOnlyHideRequests);
    this.#view(
      {
        activeFiltersCount: selectedFilters.length,
        tooltip,
        hideDataURLs: this.#networkHideDataURLSetting.get(),
        onHideDataURLsChange: () => {
          this.#networkHideDataURLSetting.set(!this.#networkHideDataURLSetting.get());
        },
        hideChromeExtensions: this.#networkHideChromeExtensionsSetting.get(),
        onHideChromeExtensionsChange: () => {
          this.#networkHideChromeExtensionsSetting.set(!this.#networkHideChromeExtensionsSetting.get());
        },
        showBlockedCookiesOnly: this.#networkShowBlockedCookiesOnlySetting.get(),
        onShowBlockedCookiesOnlyChange: () => {
          this.#networkShowBlockedCookiesOnlySetting.set(!this.#networkShowBlockedCookiesOnlySetting.get());
        },
        onlyBlockedRequests: this.#networkOnlyBlockedRequestsSetting.get(),
        onOnlyBlockedRequestsChange: () => {
          this.#networkOnlyBlockedRequestsSetting.set(!this.#networkOnlyBlockedRequestsSetting.get());
        },
        onlyThirdParty: this.#networkOnlyThirdPartySetting.get(),
        onOnlyThirdPartyChange: () => {
          this.#networkOnlyThirdPartySetting.set(!this.#networkOnlyThirdPartySetting.get());
        }
      },
      void 0,
      this.#filterElement
    );
  }
  isActive() {
    return this.selectedFilters().length !== 0;
  }
  element() {
    return this.#filterElement;
  }
};

// gen/front_end/panels/network/networkPanel.css.js
var networkPanel_css_default = `/*
 * Copyright (C) 2006, 2007, 2008 Apple Inc.  All rights reserved.
 * Copyright (C) 2009 Anthony Ricaud <rik@webkit.org>
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 *
 * 1.  Redistributions of source code must retain the above copyright
 *     notice, this list of conditions and the following disclaimer.
 * 2.  Redistributions in binary form must reproduce the above copyright
 *     notice, this list of conditions and the following disclaimer in the
 *     documentation and/or other materials provided with the distribution.
 * 3.  Neither the name of Apple Computer, Inc. ("Apple") nor the names of
 *     its contributors may be used to endorse or promote products derived
 *     from this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY APPLE AND ITS CONTRIBUTORS "AS IS" AND ANY
 * EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL APPLE OR ITS CONTRIBUTORS BE LIABLE FOR ANY
 * DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
 * (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
 * LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
 * ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF
 * THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

@scope to (devtools-widget > *) {
  .network-details-view {
    background: var(--app-color-toolbar-background);
  }

  .network-details-view-tall-header {
    border-top: var(--sys-size-3) solid var(--app-color-toolbar-background);
  }

  #network-overview-pane {
    flex: none;
    position: relative;
  }

  #network-overview-container {
    overflow: hidden;
    flex: auto;
    display: flex;
    flex-direction: column;
    position: relative;
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  }

  #network-overview-container canvas {
    width: 100%;
    height: 100%;
  }

  .resources-dividers-label-bar {
    background-color: var(--sys-color-cdt-base-container);
  }

  #network-overview-grid .resources-dividers-label-bar {
    pointer-events: auto;
  }

  :scope.network .network-overview {
    flex: 0 0 var(--sys-size-18);
  }

  .network-overview .resources-dividers-label-bar .resources-divider {
    background-color: transparent;
  }

  .network-overview .resources-dividers {
    z-index: 250;
  }

  .network-film-strip {
    border-bottom: solid var(--sys-size-1) var(--sys-color-divider);
    /* stylelint-disable-next-line declaration-no-important */
    flex: none !important;
  }

  .network-film-strip-placeholder {
    flex-shrink: 0;
  }

  .network-tabbed-pane {
    background-color: var(--sys-color-cdt-base-container);
  }

  .network-settings-pane {
    display: grid;
    grid-template-columns: 50% 50%;
    flex: none;
    background-color: var(--sys-color-cdt-base-container);
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  }

  .network-toolbar-container {
    display: flex;
    align-items: flex-start;
    flex: none;
    background-color: var(--sys-color-cdt-base-container);
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);

    & > :first-child {
      flex: 1 1 auto;
    }
  }

  @media (forced-colors: active) {
    :scope.panel.network devtools-toolbar {
      background-color: canvas;
    }
  }

  .network-throttling-select {
    max-width: var(--sys-size-23);
  }

  :scope.panel.network devtools-split-view {
    flex: auto;
    height: 100%;
  }
}

/*# sourceURL=${import.meta.resolve("./networkPanel.css")} */`;

// ../../front_end/panels/network/NetworkSearchScope.ts
var NetworkSearchScope_exports = {};
__export(NetworkSearchScope_exports, {
  NetworkSearchResult: () => NetworkSearchResult,
  NetworkSearchScope: () => NetworkSearchScope
});
import * as i18n27 from "../../core/i18n/i18n.js";
import * as Platform7 from "../../core/platform/platform.js";
import * as TextUtils4 from "../../core/text_utils/text_utils.js";
import * as NetworkForward3 from "./forward/forward.js";
var UIStrings14 = {
  /**
   * @description Text for web URLs
   */
  url: "URL"
};
var str_14 = i18n27.i18n.registerUIStrings("panels/network/NetworkSearchScope.ts", UIStrings14);
var i18nString13 = i18n27.i18n.getLocalizedString.bind(void 0, str_14);
var NetworkSearchScope = class _NetworkSearchScope {
  #networkLog;
  constructor(networkLog) {
    this.#networkLog = networkLog;
  }
  performIndexing(progress) {
    queueMicrotask(() => {
      progress.done = true;
    });
  }
  async performSearch(searchConfig, progress, searchResultCallback, searchFinishedCallback) {
    const promises = [];
    const requests = this.#networkLog.requests().filter((request) => searchConfig.filePathMatchesFileQuery(request.url()));
    progress.totalWork = requests.length;
    for (const request of requests) {
      const promise = this.#searchRequest(searchConfig, request, progress);
      promises.push(promise);
    }
    const resultsWithNull = await Promise.all(promises);
    const results = resultsWithNull.filter((result) => result !== null);
    if (progress.canceled) {
      searchFinishedCallback(false);
      return;
    }
    for (const result of results.sort((r1, r2) => r1.label().localeCompare(r2.label()))) {
      if (result.matchesCount() > 0) {
        searchResultCallback(result);
      }
    }
    progress.done = true;
    searchFinishedCallback(true);
  }
  async #searchRequest(searchConfig, request, progress) {
    const bodyMatches = await _NetworkSearchScope.#responseBodyMatches(searchConfig, request);
    if (progress.canceled) {
      return null;
    }
    const locations = [];
    if (stringMatchesQuery(request.url())) {
      locations.push(NetworkForward3.UIRequestLocation.UIRequestLocation.urlMatch(request));
    }
    for (const header of request.requestHeaders()) {
      if (headerMatchesQuery(header)) {
        locations.push(NetworkForward3.UIRequestLocation.UIRequestLocation.requestHeaderMatch(request, header));
      }
    }
    for (const header of request.responseHeaders) {
      if (headerMatchesQuery(header)) {
        locations.push(NetworkForward3.UIRequestLocation.UIRequestLocation.responseHeaderMatch(request, header));
      }
    }
    for (const match of bodyMatches) {
      locations.push(NetworkForward3.UIRequestLocation.UIRequestLocation.bodyMatch(request, match));
    }
    ++progress.worked;
    return new NetworkSearchResult(request, locations);
    function headerMatchesQuery(header) {
      return stringMatchesQuery(`${header.name}: ${header.value}`);
    }
    function stringMatchesQuery(string) {
      const regExps = searchConfig.queries().map((query) => Platform7.StringUtilities.createSearchRegex(
        query,
        !searchConfig.ignoreCase(),
        searchConfig.isRegex()
      ));
      let pos = 0;
      for (const regExp of regExps) {
        regExp.lastIndex = pos;
        if (!regExp.exec(string)) {
          return false;
        }
        pos = regExp.lastIndex;
      }
      return true;
    }
  }
  static async #responseBodyMatches(searchConfig, request) {
    if (!request.contentType().isTextType()) {
      return [];
    }
    let matches = [];
    for (const query of searchConfig.queries()) {
      const tmpMatches = await request.searchInContent(query, !searchConfig.ignoreCase(), searchConfig.isRegex());
      if (tmpMatches.length === 0) {
        return [];
      }
      matches = Platform7.ArrayUtilities.mergeOrdered(matches, tmpMatches, TextUtils4.ContentProvider.SearchMatch.comparator);
    }
    return matches;
  }
  stopSearch() {
  }
};
var NetworkSearchResult = class {
  #request;
  #locations;
  constructor(request, locations) {
    this.#request = request;
    this.#locations = locations;
  }
  matchesCount() {
    return this.#locations.length;
  }
  label() {
    return this.#request.displayName;
  }
  description() {
    const parsedUrl = this.#request.parsedURL;
    if (!parsedUrl) {
      return this.#request.url();
    }
    return parsedUrl.urlWithoutScheme();
  }
  matchLineContent(index) {
    const location = this.#locations[index];
    if (location.isUrlMatch) {
      return this.#request.url();
    }
    const header = location?.header?.header;
    if (header) {
      return header.value;
    }
    return location.searchMatch.lineContent;
  }
  matchRevealable(index) {
    return this.#locations[index];
  }
  matchLabel(index) {
    const location = this.#locations[index];
    if (location.isUrlMatch) {
      return i18nString13(UIStrings14.url);
    }
    const header = location?.header?.header;
    if (header) {
      return `${header.name}:`;
    }
    return (location.searchMatch.lineNumber + 1).toString();
  }
  matchColumn(index) {
    const location = this.#locations[index];
    return location.searchMatch?.columnNumber;
  }
  matchLength(index) {
    const location = this.#locations[index];
    return location.searchMatch?.matchLength;
  }
};

// ../../front_end/panels/network/NetworkPanel.ts
var { bindToAction: bindToAction2, bindToSetting } = UI15.UIUtils;
var { widget: widget5, widgetRef } = UI15.Widget;
var UIStrings15 = {
  /**
   * @description Text to close something
   */
  close: "Close",
  /**
   * @description Title of a search bar or tool
   */
  search: "Search",
  /**
   * @description Tooltip text that appears on the setting to keep log when hovering over the item.
   */
  doNotClearLogOnPageReload: "Don\u2019t clear log on page reload / navigation",
  /**
   * @description Text to keep the log after refreshing.
   */
  preserveLog: "Keep log",
  /**
   * @description Text to disable cache while DevTools is open
   */
  disableCacheWhileDevtoolsIsOpen: "Disable cache while DevTools is open",
  /**
   * @description Text in Network Config View of the Network panel
   */
  disableCache: "Disable cache",
  /**
   * @description Tooltip text for settings button in Network panel.
   */
  networkSettings: "Network settings",
  /**
   * @description Tooltip for expanding network request row setting
   */
  showMoreInformationInRequestRows: "Show more information in request rows",
  /**
   * @description Text in Network Panel used to toggle the "big request rows" setting.
   */
  useLargeRequestRows: "Big request rows",
  /**
   * @description Tooltip text for network request overview setting
   */
  showOverviewOfNetworkRequests: "Show overview of network requests",
  /**
   * @description Text in Network Panel used to show the overview for a given network request.
   */
  showOverview: "Overview",
  /**
   * @description Tooltip for group by frame network setting
   */
  groupRequestsByTopLevelRequest: "Group requests by top level request frame",
  /**
   * @description Text for group by frame network setting
   */
  groupByFrame: "Group by frame",
  /**
   * @description Tooltip for capture screenshot network setting
   */
  captureScreenshotsWhenLoadingA: "Capture screenshots when loading a page",
  /**
   * @description Text to take screenshots
   */
  captureScreenshots: "Screenshots",
  /**
   * @description Tooltip text that appears when hovering over the largeicon load button in the
   * Network Panel. This action prompts the user to select a HAR file to upload to DevTools.
   */
  importHarFile: "Import `HAR` file\u2026",
  /**
   * @description Tooltip text that appears when hovering over the download button in the Network
   * panel, when the setting to allow generating HAR files with sensitive data is enabled. HAR is
   * a file format (HTTP Archive) and should not be translated. This action triggers a context
   * menu with two options, one to download HAR sanitized and one to download HAR with sensitive
   * data.
   */
  exportHar: "Export `HAR` (either sanitized or with sensitive data)",
  /**
   * @description Tooltip text that appears when hovering over the download button in the Network
   * panel, when the setting to allow generating HAR files with sensitive data is disabled. HAR is
   * a file format (HTTP Archive) and should not be translated. This action triggers the download
   * of a HAR file.
   *
   * This string is also used as the first item in the context menu for the download button in
   * the Network panel, when the setting to allow generating HAR files with sensitive data is
   * enabled.
   */
  exportHarSanitized: "Export `HAR` (sanitized)\u2026",
  /**
   * @description Context menu item in the context menu for the download button of the Network panel,
   * which is only available when the Network setting to allow generating HAR with sensitive data
   * is active. HAR is a file format (HTTP Archive) and should not be translated. This action
   * triggers the download of a HAR file with sensitive data included.
   */
  exportHarWithSensitiveData: "Export `HAR` (with sensitive data)\u2026",
  /**
   * @description Text for throttling the network
   */
  throttling: "Throttling",
  /**
   * @description Text in Network Panel to tell the user to reload the page to capture screenshots.
   * @example {Ctrl + R} PH1
   */
  hitSToReloadAndCaptureFilmstrip: "Press {PH1} to reload and capture filmstrip",
  /**
   * @description A context menu item that is shown for resources in other panels
   * to open them in the Network panel.
   */
  openInNetworkPanel: "Open in Network panel",
  /**
   * @description A context menu item that is shown for resources in other panels
   * to open them in the Network panel, but when there's no associated network
   * request. This context menu item is always disabled and only provided to give
   * the developer an idea of why they cannot open the resource in the Network
   * panel.
   */
  openInNetworkPanelMissingRequest: "Open in Network panel (missing request)",
  /**
   * @description Text in Network Panel that is displayed whilst the recording is in progress.
   */
  recordingFrames: "Recording frames\u2026",
  /**
   * @description Text in Network Panel that is displayed when frames are being fetched.
   */
  fetchingFrames: "Fetching frames\u2026",
  /**
   * @description Text of a button in the Network panel's toolbar that open Network Conditions panel in the drawer.
   */
  moreNetworkConditions: "More network conditions\u2026"
};
var str_15 = i18n29.i18n.registerUIStrings("panels/network/NetworkPanel.ts", UIStrings15);
var i18nString14 = i18n29.i18n.getLocalizedString.bind(void 0, str_15);
var networkPanelInstance;
var BACKEND_LINKING_PLACEHOLDERS = NetworkForward4.BackendLinking.BACKEND_LINKING_PLACEHOLDERS;
var backendLinkingRulesSettingDescriptor = NetworkForward4.BackendLinking.backendLinkingRulesSettingDescriptor;
var BackendLinking2 = class {
  #setting;
  rules = [];
  constructor(setting) {
    this.#setting = setting;
    this.#setting.addChangeListener(this.#rulesChanged.bind(this));
    this.#rulesChanged();
  }
  #rulesChanged() {
    const rules = this.#setting.get();
    this.rules.splice(0);
    for (const rule of rules) {
      try {
        const placeholders = BACKEND_LINKING_PLACEHOLDERS.filter((p) => rule.targetUrlTemplate.includes(p));
        if (placeholders.length > 0) {
          this.rules.push({
            urlPattern: new URLPattern(rule.urlPattern),
            label: rule.label,
            template: rule.targetUrlTemplate,
            placeholders
          });
        }
      } catch {
      }
    }
  }
  getLink(request) {
    if (!Root.Runtime.hostConfig.devToolsNetworkBackendLinking?.enabled) {
      return null;
    }
    const devtoolsDebugIdTiming = request.serverTimings?.find(
      (timing) => timing.metric.toLowerCase() === "devtools-debug-id" && timing.description
    );
    const traceParentTiming = request.serverTimings?.find((timing) => timing.metric.toLowerCase() === "traceparent" && timing.description);
    const traceParentTimingData = traceParentTiming?.description?.split("-");
    const traceParentHeader = request.responseHeaderValue("traceparent");
    const traceParentHeaderData = traceParentHeader?.split("-");
    const placeholderValues = {};
    if (traceParentTimingData && traceParentTimingData.length >= 4) {
      placeholderValues["${traceId}"] = traceParentTimingData[1];
      placeholderValues["${spanId}"] = traceParentTimingData[2];
    } else if (traceParentHeaderData && traceParentHeaderData.length >= 4) {
      placeholderValues["${traceId}"] = traceParentHeaderData[1];
      placeholderValues["${spanId}"] = traceParentHeaderData[2];
    } else {
      placeholderValues["${traceId}"] = request.responseHeaderValue("trace-id");
    }
    placeholderValues["${devtoolsDebugId}"] = devtoolsDebugIdTiming?.description ?? void 0;
    placeholderValues["${requestId}"] = request.responseHeaderValue("X-Request-ID") || request.responseHeaderValue("Request-ID");
    placeholderValues["${correlationId}"] = request.responseHeaderValue("X-Correlation-ID") || request.responseHeaderValue("Correlation-ID");
    for (const rule of this.rules) {
      if (!rule.urlPattern.test(request.url())) {
        continue;
      }
      if (rule.placeholders.some((placeholder) => !placeholderValues[placeholder])) {
        continue;
      }
      let backendLink = rule.template;
      for (const placeholder of rule.placeholders) {
        backendLink = backendLink.replaceAll(placeholder, () => encodeURIComponent(placeholderValues[placeholder]));
      }
      try {
        return { label: rule.label, url: new URL(backendLink) };
      } catch {
        continue;
      }
    }
    return null;
  }
};
function isSidebarOpenInSplitSetting(settingName) {
  const state = Common13.Settings.Settings.instance().createSetting(settingName, {}).get();
  const showMode = state.vertical?.showMode ?? state.horizontal?.showMode;
  return showMode === UI15.SplitWidget.ShowMode.BOTH;
}
function setSidebarOpenInSplitSetting(settingName, open) {
  const setting = Common13.Settings.Settings.instance().createSetting(settingName, {});
  const state = setting.get();
  const vertical = {
    size: state.vertical?.size ?? 0,
    showMode: open ? UI15.SplitWidget.ShowMode.BOTH : UI15.SplitWidget.ShowMode.ONLY_MAIN
  };
  setting.set({ ...state, vertical });
}
function renderToolbar(input, output, onFilterButtonContainer) {
  const toolbarBtn = (iconName, title, jslogContext) => ({
    variant: Buttons6.Button.Variant.TOOLBAR,
    iconName,
    title,
    accessibleLabel: title,
    jslogContext
  });
  return html13`
    <devtools-toolbar role="presentation" wrappable jslog=${VisualLogging12.toolbar("network-main")}>
      <devtools-button ${bindToAction2("network.toggle-recording")}></devtools-button>
      <devtools-button ${bindToAction2("network.clear")}></devtools-button>
      <div class="toolbar-divider"></div>
      <span style="display: contents" ${Directives11.ref(onFilterButtonContainer)}></span>
      <devtools-button
          .data=${{
    variant: Buttons6.Button.Variant.ICON_TOGGLE,
    iconName: "search",
    toggledIconName: "search",
    toggleType: Buttons6.Button.ToggleType.PRIMARY,
    toggled: input.isSidebarOpen,
    toggleOnClick: false,
    title: i18nString14(UIStrings15.search),
    accessibleLabel: i18nString14(UIStrings15.search)
  }}
          jslog=${VisualLogging12.toggle("search").track({ click: true })}
          ${Directives11.ref((el) => {
    output.focusSearchToggle = el instanceof HTMLElement ? () => el.focus() : void 0;
  })}
          @click=${input.onSearchToggleClick}></devtools-button>
      <div class="toolbar-divider"></div>
      <devtools-checkbox title=${i18nString14(UIStrings15.doNotClearLogOnPageReload)}
          ${bindToSetting(input.preserveLogSetting)}>${i18nString14(UIStrings15.preserveLog)}</devtools-checkbox>
      <div class="toolbar-divider"></div>
      <devtools-checkbox title=${i18nString14(UIStrings15.disableCacheWhileDevtoolsIsOpen)}
          ${bindToSetting(input.disableCacheSetting)}>${i18nString14(UIStrings15.disableCache)}</devtools-checkbox>
      <select class="network-throttling-select" title=${i18nString14(UIStrings15.throttling)}
          ${widget5(MobileThrottling3.NetworkThrottlingSelector.NetworkThrottlingSelect, {
    title: i18nString14(UIStrings15.throttling),
    bindToGlobalConditions: true
  })}
          ${widgetRef(MobileThrottling3.NetworkThrottlingSelector.NetworkThrottlingSelect, (select) => {
    output.focusAndHighlightThrottling = () => select.focusAndHighlight();
  })}></select>
      <devtools-button .data=${toolbarBtn("network-settings", i18nString14(UIStrings15.moreNetworkConditions), "network-conditions")}
          @click=${input.onOpenNetworkConditions}></devtools-button>
      <div class="toolbar-divider"></div>
      <devtools-button .data=${toolbarBtn("import", i18nString14(UIStrings15.importHarFile), "import-har")}
          @click=${input.onImportHarClick}></devtools-button>
      ${input.showOptionsToGenerateHarWithSensitiveData ? html13`
        <devtools-menu-button icon-name="download"
            .accessibleLabel=${i18nString14(UIStrings15.exportHar)} .jslogContext=${"export-har-menu"}
            .populateMenuCall=${input.onPopulateExportHarMenu}></devtools-menu-button>
      ` : html13`
        <devtools-button .data=${toolbarBtn("download", i18nString14(UIStrings15.exportHarSanitized), "export-har")}
            @click=${input.onExportHarSanitized}></devtools-button>
      `}
    </devtools-toolbar>
    <devtools-toolbar role="presentation">
      ${input.progress ? html13`
        <div>
          <devtools-progress
              .title=${input.progress.title}
              .worked=${input.progress.worked}
              .totalWork=${input.progress.totalWork}
              @canceled=${input.progress.onCancel}>
          </devtools-progress>
        </div>
        <div class="toolbar-divider"></div>` : nothing9}
      <devtools-button
          .data=${{
    variant: Buttons6.Button.Variant.ICON_TOGGLE,
    iconName: "gear",
    toggledIconName: "gear-filled",
    toggleType: Buttons6.Button.ToggleType.PRIMARY,
    toggled: input.showSettingsPane,
    toggleOnClick: false,
    title: i18nString14(UIStrings15.networkSettings),
    accessibleLabel: i18nString14(UIStrings15.networkSettings)
  }}
          jslog=${VisualLogging12.toggle("network-settings").track({ click: true })}
          ${bindToSetting(input.showSettingsPaneSetting, { jslog: false })}></devtools-button>
    </devtools-toolbar>`;
}
function renderSettingsPane(input, output) {
  return html13`
    <div class="network-settings-pane" ?hidden=${!input.showSettingsPane}>
      <devtools-checkbox title=${i18nString14(UIStrings15.showMoreInformationInRequestRows)}
          ${bindToSetting(input.largeRowsSetting)}>${i18nString14(UIStrings15.useLargeRequestRows)}</devtools-checkbox>
      <devtools-checkbox title=${i18nString14(UIStrings15.groupRequestsByTopLevelRequest)}
          ${bindToSetting(input.groupByFrameSetting)}>${i18nString14(UIStrings15.groupByFrame)}</devtools-checkbox>
      <devtools-checkbox title=${i18nString14(UIStrings15.showOverviewOfNetworkRequests)}
          ${bindToSetting(input.showOverviewSetting)}>${i18nString14(UIStrings15.showOverview)}</devtools-checkbox>
      <devtools-checkbox title=${i18nString14(UIStrings15.captureScreenshotsWhenLoadingA)}
          ${bindToSetting(input.recordFilmStripSetting)}>${i18nString14(UIStrings15.captureScreenshots)}</devtools-checkbox>
    </div>
    <input type="file" hidden tabindex="-1"
        ${Directives11.ref((el) => {
    output.openFileSelector = el instanceof HTMLInputElement ? () => el.click() : void 0;
  })}
        @click=${(event) => {
    if (event.target instanceof HTMLInputElement) {
      event.target.value = "";
    }
  }}
        @change=${(event) => {
    if (event.target instanceof HTMLInputElement && event.target.files?.length) {
      input.onLoadFromFile(event.target.files[0]);
    }
  }}>`;
}
var NetworkFilterBar = class extends UI15.FilterBar.FilterBar {
  constructor(element) {
    super("network-panel", true, element);
  }
};
var NetworkOverviewPane = class extends PerfUI5.TimelineOverviewPane.TimelineOverviewPane {
  #controls = [];
  #bounds = null;
  constructor(element) {
    super(element, PerfUI5.TimelineOverviewPane.DEFAULT_VIEW, "network");
  }
  set controls(controls) {
    if (this.#controls === controls) {
      return;
    }
    this.#controls = controls;
    this.setOverviewControls(controls);
  }
  set bounds(bounds) {
    if (this.#bounds === bounds) {
      return;
    }
    this.#bounds = bounds;
    if (bounds) {
      this.setBounds(bounds.min, bounds.max);
    }
  }
};
var initializedSidebarPanes = /* @__PURE__ */ new WeakSet();
var DEFAULT_VIEW12 = (input, output, target) => {
  if (!input.showRequestPanel || !input.requestDetailsConfig) {
    output.focusNetworkItemView = void 0;
  }
  if (!input.showOverview) {
    output.setOverviewWindowTimes = void 0;
    output.resetOverviewPane = void 0;
  }
  let filterButtonContainer;
  let currentFilterBar;
  let currentLogView;
  const syncFilterBar = () => {
    if (filterButtonContainer && currentFilterBar) {
      const buttonElement = currentFilterBar.filterButton().element;
      if (buttonElement.parentElement !== filterButtonContainer) {
        filterButtonContainer.replaceChildren(buttonElement);
      }
    }
    if (currentLogView && currentFilterBar) {
      currentLogView.filterBar = currentFilterBar;
    }
  };
  render13(html13`
    <style>${networkPanel_css_default}</style>
    <devtools-split-view autofocus direction="column" sidebar-position="first" name="network-panel-sidebar-state"
        sidebar-initial-size="225" show=${input.isSidebarOpen ? "both" : "main"}
        @change=${(event) => {
    if (event.target === event.currentTarget && event instanceof CustomEvent) {
      input.onSidebarSplitChange(event.detail === UI15.SplitWidget.ShowMode.BOTH);
    }
  }}>
      <devtools-tabbed-pane slot="sidebar" class="network-tabbed-pane"
          ${widgetRef(UI15.TabbedPane.TabbedPane, (tabbedPane) => {
    if (!initializedSidebarPanes.has(tabbedPane)) {
      initializedSidebarPanes.add(tabbedPane);
      tabbedPane.setMinimumSize(100, 25);
      const closeSidebar = new UI15.UIUtils.DevToolsCloseButton();
      closeSidebar.setAccessibleName(i18nString14(UIStrings15.close));
      closeSidebar.addEventListener("click", () => input.onSidebarSplitChange(false));
      tabbedPane.rightToolbar().appendToolbarItem(new UI15.Toolbar.ToolbarItem(closeSidebar));
    }
    output.createSidebarTabbedLocation = (viewManager, revealCallback) => viewManager.createTabbedLocation(revealCallback, "network-sidebar", true, void 0, {
      tabbedPaneFactory: () => tabbedPane
    });
  })}
          @keydown=${(event) => {
    if (event.key === Platform8.KeyboardUtilities.ESCAPE_KEY && !event.isComposing) {
      input.onSidebarSplitChange(
        false,
        /* fromEscape */
        true
      );
      event.consume(true);
      void VisualLogging12.logKeyDown(event.currentTarget, event, "hide-sidebar");
    }
  }}>
      </devtools-tabbed-pane>
      <div slot="main" class="vbox flex-auto" autofocus ${widget5(UI15.Widget.VBox)}>
        <div class="network-toolbar-container" role="toolbar">
          ${renderToolbar(input, output, (el) => {
    filterButtonContainer = el instanceof HTMLElement ? el : void 0;
    syncFilterBar();
  })}
        </div>
        <devtools-widget autofocus
            ${widget5(NetworkFilterBar)}
            @Changed=${input.onFilterChanged}
            ${widgetRef(NetworkFilterBar, (filterBar) => {
    currentFilterBar = filterBar;
    output.focusFilterBar = () => filterBar.focus();
    syncFilterBar();
  })}>
        </devtools-widget>
        ${renderSettingsPane(input, output)}
        <div class="network-film-strip-placeholder">
          ${input.showFilmStrip ? html13`
            <devtools-widget class="network-film-strip"
                jslog=${VisualLogging12.section("film-strip")}
                ${widget5(PerfUI5.FilmStripView.FilmStripView, {
    model: input.filmStripModel,
    statusText: input.filmStripStatusText
  })}
                @FrameSelected=${(event) => input.onFilmFrameSelected(event.detail)}
                @FrameEnter=${(event) => input.onFilmFrameEnter(event.detail)}
                @FrameExit=${() => input.onFilmFrameExit()}>
            </devtools-widget>` : nothing9}
        </div>
        ${input.showOverview ? html13`
          <div
              ${widget5(NetworkOverviewPane, {
    controls: input.overviewControls,
    bounds: input.overviewBounds
  })}
              ${widgetRef(NetworkOverviewPane, (overviewPane) => {
    output.setOverviewWindowTimes = (startTime, endTime) => overviewPane.setWindowTimes(startTime, endTime);
    output.resetOverviewPane = () => overviewPane.reset();
  })}
              @OverviewPaneWindowChanged=${(event) => input.onOverviewWindowChanged(event.detail.startTime, event.detail.endTime)}>
          </div>` : nothing9}
        <devtools-split-view direction="column" sidebar-position="first"
            name="network-panel-split-view-state" show=${input.showRequestPanel ? "both" : "sidebar"}>
          <devtools-widget slot="sidebar" id="network-container"
              ${widget5(NetworkLogView, {
    createProgressIndicator: input.createProgressIndicator,
    recordingState: input.recording,
    compactMode: input.showRequestPanel
  })}
              ${widgetRef(NetworkLogView, (logView) => {
    currentLogView = logView;
    output.setTextFilterValue = (val) => logView.setTextFilterValue(val);
    output.setNetworkLogWindow = (start, end) => logView.setWindow(start, end);
    output.addFilmStripFrames = (timestamps) => logView.addFilmStripFrames(timestamps);
    output.selectFilmStripFrame = (time) => logView.selectFilmStripFrame(time);
    output.clearFilmStripFrame = () => logView.clearFilmStripFrame();
    output.resetFilter = () => logView.resetFilter();
    output.resetNetworkLogFocus = () => logView.resetFocus();
    output.selectRequest = (req, opts) => logView.selectRequest(req, opts);
    output.revealAndHighlightRequest = (req) => logView.revealAndHighlightRequest(req);
    output.revealAndHighlightRequestWithId = (id) => logView.revealAndHighlightRequestWithId(id);
    output.importHarFile = (file) => logView.onLoadFromFile(file);
    output.exportHar = (opts) => logView.exportAll(opts);
    output.getScrollableElements = () => logView.elementsToRestoreScrollPositionsFor();
    output.getTimeCalculator = () => logView.timeCalculator();
    syncFilterBar();
  })}
              @RequestSelected=${(event) => input.onRequestSelected(event.detail)}
              @RequestActivated=${(event) => input.onRequestActivated(event.detail)}>
          </devtools-widget>
          <devtools-widget slot="main"
              class="network-details-view ${input.largeRows ? "network-details-view-tall-header" : ""}"
              ${widget5(UI15.Widget.VBox)}>
            ${input.showRequestPanel && input.requestDetailsConfig ? html13`
              <devtools-widget
                  ${widget5(NetworkItemView, {
    config: input.requestDetailsConfig
  })}
                  ${widgetRef(NetworkItemView, (itemView) => {
    output.focusNetworkItemView = () => itemView.focus();
  })}>
              </devtools-widget>` : nothing9}
          </devtools-widget>
        </devtools-split-view>
      </div>
    </devtools-split-view>
  `, target);
};
var NetworkPanel = class _NetworkPanel extends UI15.Panel.Panel {
  #networkLogShowOverviewSetting;
  #networkLogLargeRowsSetting;
  // TODO(bmeurer): Still accessed in web_tests.
  networkRecordFilmStripSetting;
  #showSettingsPaneSetting;
  #groupByFrameSetting;
  #disableCacheSetting;
  #showOptionsToGenerateHarWithSensitiveDataSetting;
  #preserveLogSetting;
  #toggleRecordAction;
  #pendingStopTimer;
  #filmStripRecorder = null;
  #filmStripModel = null;
  #filmStripStatusText = "";
  #showFilmStrip = false;
  #currentRequest = null;
  #initialRequestTab;
  #requestSelectionRevision = 0;
  #networkOverview;
  #overviewControls;
  #overviewBounds = null;
  #calculator;
  #sidebarLocation;
  #exportProgress = null;
  #fallbackNetworkLogView;
  recordLogSetting;
  #recording = false;
  #displayScreenshotDelay;
  backendLinking;
  #isSidebarOpen;
  #showRequestPanel = false;
  #hasRenderedOnce = false;
  #hasPendingViewSync = false;
  #view;
  #viewOutput = {};
  #createProgressIndicatorBound = () => this.#createExportProgress();
  #onRecordLogSettingChanged = ({ data }) => {
    this.toggleRecord(data);
  };
  // TODO(bmeurer): Revisit once Blink web_tests are migrated. Web tests synchronously inspect
  // these legacy child-widget getters immediately after mutating settings or calling
  // showRequestPanel()/hideRequestPanel() without awaiting updateComplete.
  #flushPendingUpdateForWebTests() {
    if (this.#hasPendingViewSync && this.isShowing()) {
      this.performUpdate();
    }
  }
  // Accessed in web_tests.
  get networkItemView() {
    this.#flushPendingUpdateForWebTests();
    const el = this.contentElement.querySelector(
      ".network-details-view > devtools-widget"
    );
    return el?.getWidget() ?? null;
  }
  // Accessed in web_tests.
  get filmStripView() {
    this.#flushPendingUpdateForWebTests();
    const el = this.contentElement.querySelector(
      ".network-film-strip"
    );
    return el?.getWidget() ?? null;
  }
  // Accessed in web_tests.
  get overviewPane() {
    this.#flushPendingUpdateForWebTests();
    const el = this.contentElement.querySelector("#network-overview-pane");
    return (el ? UI15.Widget.Widget.get(el) : void 0) ?? null;
  }
  // Accessed in web_tests.
  get networkLogView() {
    const mounted = this.#mountedNetworkLogView();
    if (mounted) {
      return mounted;
    }
    if (!this.#fallbackNetworkLogView) {
      this.#fallbackNetworkLogView = new NetworkLogView(
        new UI15.FilterBar.FilterBar("network-panel", true),
        this.#createProgressIndicatorBound,
        this.#networkLogLargeRowsSetting
      );
      this.#fallbackNetworkLogView.setRecording(this.#recording);
      this.#fallbackNetworkLogView.addEventListener("RequestSelected" /* RequestSelected */, this.onRequestSelected, this);
      this.#fallbackNetworkLogView.addEventListener("RequestActivated" /* RequestActivated */, this.#onRequestActivated, this);
    }
    return this.#fallbackNetworkLogView;
  }
  constructor(displayScreenshotDelay = 1e3, view = DEFAULT_VIEW12) {
    super("network");
    this.#view = view;
    const backendLinkingSetting = Common13.Settings.Settings.instance().maybeResolve(backendLinkingRulesSettingDescriptor);
    this.backendLinking = "setting" in backendLinkingSetting ? new BackendLinking2(backendLinkingSetting.setting) : null;
    this.#displayScreenshotDelay = displayScreenshotDelay;
    this.#networkLogShowOverviewSetting = Common13.Settings.Settings.instance().createSetting("network-log-show-overview", true);
    this.#networkLogLargeRowsSetting = Common13.Settings.Settings.instance().createSetting("network-log-large-rows", false);
    this.networkRecordFilmStripSetting = Common13.Settings.Settings.instance().createSetting("network-record-film-strip-setting", false);
    this.#toggleRecordAction = UI15.ActionRegistry.ActionRegistry.instance().getAction("network.toggle-recording");
    this.#disableCacheSetting = Common13.Settings.Settings.instance().resolve(SDK12.SDKSettings.cacheDisabledSettingDescriptor);
    this.#showOptionsToGenerateHarWithSensitiveDataSetting = Common13.Settings.Settings.instance().resolve(
      Settings12.NetworkSettings.showOptionsToGenerateHarWithSensitiveDataSettingDescriptor
    );
    this.#groupByFrameSetting = Common13.Settings.Settings.instance().resolve(Settings12.NetworkSettings.groupByFrameSettingDescriptor);
    this.#showSettingsPaneSetting = Common13.Settings.Settings.instance().createSetting("network-show-settings-toolbar", false);
    this.#networkOverview = new NetworkOverview();
    this.#overviewControls = [this.#networkOverview];
    this.#calculator = new NetworkTimeCalculator5.NetworkTransferTimeCalculator();
    this.#isSidebarOpen = isSidebarOpenInSplitSetting("network-panel-sidebar-state");
    this.#preserveLogSetting = Common13.Settings.Settings.instance().resolve(SDK12.SDKSettings.preserveNetworkLogSettingDescriptor);
    this.recordLogSetting = Common13.Settings.Settings.instance().resolve(Logs6.NetworkLog.recordNetworkLogSettingDescriptor);
    this.toggleRecord(this.recordLogSetting.get());
    this.#toggleRecordFilmStrip();
    this.#updateUI();
    SDK12.TargetManager.TargetManager.instance().addModelListener(
      SDK12.ResourceTreeModel.ResourceTreeModel,
      SDK12.ResourceTreeModel.Events.WillReloadPage,
      this.#willReloadPage,
      this,
      { scoped: true }
    );
    SDK12.TargetManager.TargetManager.instance().addModelListener(
      SDK12.ResourceTreeModel.ResourceTreeModel,
      SDK12.ResourceTreeModel.Events.Load,
      this.#load,
      this,
      { scoped: true }
    );
    Logs6.NetworkLog.NetworkLog.instance().addEventListener(
      Logs6.NetworkLog.Events.RequestAdded,
      this.#onUpdateRequest,
      this
    );
    Logs6.NetworkLog.NetworkLog.instance().addEventListener(
      Logs6.NetworkLog.Events.RequestUpdated,
      this.#onUpdateRequest,
      this
    );
    Logs6.NetworkLog.NetworkLog.instance().addEventListener(Logs6.NetworkLog.Events.Reset, this.#onNetworkLogReset, this);
  }
  static instance(opts) {
    if (!networkPanelInstance || opts?.forceNew) {
      networkPanelInstance = new _NetworkPanel(opts?.displayScreenshotDelay ?? 1e3);
    }
    return networkPanelInstance;
  }
  static async revealAndFilter(filters) {
    const panel3 = _NetworkPanel.instance();
    let filterString = "";
    for (const filter of filters) {
      if (filter.filterType) {
        filterString += `${filter.filterType}:${filter.filterValue} `;
      } else {
        filterString += `${filter.filterValue} `;
      }
    }
    await UI15.ViewManager.ViewManager.instance().showView("network");
    await panel3.updateComplete;
    if (panel3.#viewOutput.setTextFilterValue) {
      panel3.#viewOutput.setTextFilterValue(filterString);
    } else {
      panel3.networkLogView.setTextFilterValue(filterString);
    }
    Common13.Settings.Settings.instance().createSetting("filter-bar-network-panel-toggled", true).set(true);
    panel3.#viewOutput.focusFilterBar?.();
  }
  revealNetworkThrottling() {
    this.#viewOutput.focusAndHighlightThrottling?.();
  }
  async #setSidebarOpen(isOpen) {
    if (this.#isSidebarOpen === isOpen) {
      return;
    }
    this.#isSidebarOpen = isOpen;
    setSidebarOpenInSplitSetting("network-panel-sidebar-state", isOpen);
    this.requestUpdate();
    if (!isOpen) {
      await this.updateComplete;
      this.#viewOutput.focusSearchToggle?.();
    }
  }
  #createExportProgress() {
    const delegate = new Common13.Progress.Progress();
    const progress = new Common13.Progress.ProgressProxy(
      delegate,
      () => {
        if (this.#exportProgress === delegate) {
          this.#exportProgress = null;
          this.requestUpdate();
        }
      },
      () => this.requestUpdate()
    );
    this.#exportProgress = delegate;
    this.requestUpdate();
    return progress;
  }
  #populateExportHarMenu(contextMenu) {
    contextMenu.defaultSection().appendItem(
      i18nString14(UIStrings15.exportHarSanitized),
      () => {
        void this.#exportHar({ sanitize: true });
      },
      { jslogContext: "export-har" }
    );
    contextMenu.defaultSection().appendItem(
      i18nString14(UIStrings15.exportHarWithSensitiveData),
      () => {
        void this.#exportHar({ sanitize: false });
      },
      { jslogContext: "export-har-with-sensitive-data" }
    );
  }
  async #exportHar(options) {
    if (this.#viewOutput.exportHar) {
      await this.#viewOutput.exportHar(options);
    } else {
      await this.networkLogView.exportAll(options);
    }
  }
  #updateNetworkLogWindow(startTimeMs, endTimeMs) {
    const startTime = Math.max(this.#calculator.minimumBoundary(), startTimeMs / 1e3);
    const endTime = Math.min(this.#calculator.maximumBoundary(), endTimeMs / 1e3);
    const setWindow = (start, end) => {
      if (this.#viewOutput.setNetworkLogWindow) {
        this.#viewOutput.setNetworkLogWindow(start, end);
      } else {
        this.networkLogView.setWindow(start, end);
      }
    };
    if (startTime === this.#calculator.minimumBoundary() && endTime === this.#calculator.maximumBoundary()) {
      setWindow(0, 0);
    } else {
      setWindow(startTime, endTime);
    }
  }
  async #searchToggleClick() {
    const action3 = UI15.ActionRegistry.ActionRegistry.instance().getAction("network.search");
    await action3.execute();
  }
  toggleRecord(toggled) {
    this.#toggleRecordAction.setToggled(toggled);
    if (this.recordLogSetting.get() !== toggled) {
      this.recordLogSetting.set(toggled);
    }
    this.#recording = toggled;
    this.#fallbackNetworkLogView?.setRecording(toggled);
    if (!toggled && this.#filmStripRecorder) {
      this.#filmStripRecorder.stopRecording(this.#filmStripAvailable.bind(this));
    }
    this.requestUpdate();
  }
  #filmStripAvailable(filmStrip) {
    this.#filmStripModel = filmStrip;
    const timestamps = filmStrip.frames.map((frame) => {
      return Trace2.Helpers.Timing.microToSeconds(frame.screenshotEvent.ts);
    });
    if (this.#viewOutput.addFilmStripFrames) {
      this.#viewOutput.addFilmStripFrames(timestamps);
    } else {
      this.networkLogView.addFilmStripFrames(timestamps);
    }
    this.requestUpdate();
  }
  #onNetworkLogReset(event) {
    const { clearIfPreserved } = event.data;
    if (!this.#preserveLogSetting.get() || clearIfPreserved) {
      this.#calculator.reset();
      this.#overviewBounds = null;
      this.#viewOutput.resetOverviewPane?.();
    }
    if (this.#showFilmStrip) {
      this.#resetFilmStripState();
    }
    this.requestUpdate();
  }
  #willReloadPage() {
    if (this.#pendingStopTimer) {
      clearTimeout(this.#pendingStopTimer);
      this.#pendingStopTimer = void 0;
    }
    if (this.isShowing() && this.#filmStripRecorder) {
      this.#filmStripRecorder.startRecording();
    }
  }
  #load() {
    if (this.#filmStripRecorder?.isRecording()) {
      if (this.#pendingStopTimer) {
        window.clearTimeout(this.#pendingStopTimer);
      }
      this.#pendingStopTimer = window.setTimeout(this.#stopFilmStripRecording.bind(this), this.#displayScreenshotDelay);
    }
  }
  #stopFilmStripRecording() {
    if (this.#filmStripRecorder) {
      this.#filmStripRecorder.stopRecording(this.#filmStripAvailable.bind(this));
    }
    this.#pendingStopTimer = void 0;
  }
  #toggleLargerRequests() {
    this.#updateUI();
  }
  async #toggleShowOverview() {
    this.requestUpdate();
    await this.updateComplete;
    this.doResize();
  }
  #toggleRecordFilmStrip() {
    const toggled = this.networkRecordFilmStripSetting.get();
    if (toggled && !this.#filmStripRecorder) {
      this.#showFilmStrip = true;
      this.#filmStripRecorder = new FilmStripRecorder(
        () => this.#viewOutput.getTimeCalculator?.() ?? this.#calculator,
        (statusText, reset) => {
          if (reset) {
            this.#filmStripModel = null;
          }
          this.#filmStripStatusText = statusText;
          this.requestUpdate();
        }
      );
      this.#resetFilmStripState();
      this.requestUpdate();
    } else if (!toggled && this.#filmStripRecorder) {
      this.#showFilmStrip = false;
      this.#filmStripModel = null;
      this.#filmStripRecorder = null;
      this.requestUpdate();
    }
  }
  #resetFilmStripState() {
    const reloadShortcut = UI15.ShortcutRegistry.ShortcutRegistry.instance().shortcutsForAction("inspector-main.reload")[0];
    this.#filmStripModel = null;
    this.#filmStripStatusText = reloadShortcut ? i18nString14(UIStrings15.hitSToReloadAndCaptureFilmstrip, { PH1: reloadShortcut.title() }) : "";
  }
  elementsToRestoreScrollPositionsFor() {
    return this.#viewOutput.getScrollableElements?.() ?? this.networkLogView.elementsToRestoreScrollPositionsFor();
  }
  requestUpdate() {
    this.#hasPendingViewSync = true;
    super.requestUpdate();
  }
  performUpdate() {
    this.#hasPendingViewSync = false;
    const showOverview = this.#networkLogShowOverviewSetting.get();
    const requestDetailsConfig = this.#showRequestPanel && this.#currentRequest ? {
      request: this.#currentRequest,
      calculator: this.#viewOutput.getTimeCalculator?.() ?? this.#calculator,
      initialTab: this.#initialRequestTab,
      selectionRevision: this.#requestSelectionRevision
    } : null;
    this.#view(
      {
        recording: this.#recording,
        isSidebarOpen: this.#isSidebarOpen,
        showSettingsPane: this.#showSettingsPaneSetting.get(),
        showOverview,
        overviewControls: this.#overviewControls,
        overviewBounds: this.#overviewBounds,
        showFilmStrip: this.#showFilmStrip,
        filmStripModel: this.#filmStripModel,
        filmStripStatusText: this.#filmStripStatusText,
        showRequestPanel: this.#showRequestPanel,
        requestDetailsConfig,
        largeRows: this.#networkLogLargeRowsSetting.get(),
        showOptionsToGenerateHarWithSensitiveData: this.#showOptionsToGenerateHarWithSensitiveDataSetting.get(),
        preserveLogSetting: this.#preserveLogSetting,
        disableCacheSetting: this.#disableCacheSetting,
        showSettingsPaneSetting: this.#showSettingsPaneSetting,
        largeRowsSetting: this.#networkLogLargeRowsSetting,
        groupByFrameSetting: this.#groupByFrameSetting,
        showOverviewSetting: this.#networkLogShowOverviewSetting,
        recordFilmStripSetting: this.networkRecordFilmStripSetting,
        createProgressIndicator: this.#createProgressIndicatorBound,
        onSidebarSplitChange: (isOpen, fromEscape) => {
          void this.#setSidebarOpen(isOpen);
          if (!isOpen && fromEscape) {
            UI15.InspectorView.InspectorView.maybeGetInspectorViewInstance()?.suppressEscapeDrawerToggle();
          }
        },
        onFilterChanged: () => this.#handleFilterChanged(),
        onOverviewWindowChanged: (startTimeMs, endTimeMs) => this.#updateNetworkLogWindow(startTimeMs, endTimeMs),
        onFilmFrameSelected: (timestampMs) => this.#onFilmFrameSelected(timestampMs),
        onFilmFrameEnter: (timestampMs) => this.#onFilmFrameEnter(timestampMs),
        onFilmFrameExit: () => this.#onFilmFrameExit(),
        onRequestSelected: (request) => this.#handleRequestSelected(request),
        onRequestActivated: (event) => this.#handleRequestActivated(event),
        onSearchToggleClick: () => {
          void this.#searchToggleClick();
        },
        onOpenNetworkConditions: () => {
          void UI15.ViewManager.ViewManager.instance().showView("network.config");
        },
        onImportHarClick: () => {
          this.#viewOutput.openFileSelector?.();
        },
        onLoadFromFile: (file) => {
          if (this.#viewOutput.importHarFile) {
            void this.#viewOutput.importHarFile(file);
          } else {
            void this.networkLogView.onLoadFromFile(file);
          }
        },
        onExportHarSanitized: () => {
          void this.#exportHar({ sanitize: true });
        },
        onPopulateExportHarMenu: this.#populateExportHarMenu.bind(this),
        progress: this.#exportProgress ? {
          title: this.#exportProgress.title ?? "",
          worked: this.#exportProgress.worked,
          totalWork: this.#exportProgress.totalWork,
          onCancel: () => {
            if (this.#exportProgress) {
              this.#exportProgress.canceled = true;
              this.requestUpdate();
            }
          }
        } : null
      },
      this.#viewOutput,
      this.contentElement
    );
    this.#hasRenderedOnce = true;
    this.#disposeFallbackNetworkLogView();
  }
  #mountedNetworkLogView() {
    const el = this.contentElement.querySelector("#network-container");
    return el?.getWidget() ?? null;
  }
  /** Stops the fallback network log view once the view has mounted the real one. */
  #disposeFallbackNetworkLogView() {
    if (!this.#fallbackNetworkLogView || !this.#mountedNetworkLogView()) {
      return;
    }
    this.#fallbackNetworkLogView.removeEventListener("RequestSelected" /* RequestSelected */, this.onRequestSelected, this);
    this.#fallbackNetworkLogView.removeEventListener("RequestActivated" /* RequestActivated */, this.#onRequestActivated, this);
    this.#fallbackNetworkLogView.dispose();
    this.#fallbackNetworkLogView = void 0;
  }
  wasShown() {
    super.wasShown();
    UI15.Context.Context.instance().setFlavor(_NetworkPanel, this);
    this.#networkLogShowOverviewSetting.addChangeListener(this.#toggleShowOverview, this);
    this.#networkLogLargeRowsSetting.addChangeListener(this.#toggleLargerRequests, this);
    this.networkRecordFilmStripSetting.addChangeListener(this.#toggleRecordFilmStrip, this);
    this.#showSettingsPaneSetting.addChangeListener(this.requestUpdate, this);
    this.#showOptionsToGenerateHarWithSensitiveDataSetting.addChangeListener(this.requestUpdate, this);
    this.recordLogSetting.addChangeListener(this.#onRecordLogSettingChanged);
    this.toggleRecord(this.recordLogSetting.get());
    this.#toggleRecordFilmStrip();
    if (!this.#hasRenderedOnce) {
      this.performUpdate();
    }
    this.#updateUI();
    UI15.UIUserMetrics.UIUserMetrics.instance().panelLoaded("network", "DevTools.Launch.Network");
  }
  willHide() {
    this.#networkLogShowOverviewSetting.removeChangeListener(this.#toggleShowOverview, this);
    this.#networkLogLargeRowsSetting.removeChangeListener(this.#toggleLargerRequests, this);
    this.networkRecordFilmStripSetting.removeChangeListener(this.#toggleRecordFilmStrip, this);
    this.#showSettingsPaneSetting.removeChangeListener(this.requestUpdate, this);
    this.#showOptionsToGenerateHarWithSensitiveDataSetting.removeChangeListener(this.requestUpdate, this);
    this.recordLogSetting.removeChangeListener(this.#onRecordLogSettingChanged);
    UI15.Context.Context.instance().setFlavor(_NetworkPanel, null);
    super.willHide();
  }
  revealAndHighlightRequest(request) {
    this.hideRequestPanel();
    if (request) {
      if (this.#viewOutput.revealAndHighlightRequest) {
        this.#viewOutput.revealAndHighlightRequest(request);
      } else {
        this.networkLogView.revealAndHighlightRequest(request);
      }
    }
  }
  revealAndHighlightRequestWithId(request) {
    this.hideRequestPanel();
    if (request) {
      if (this.#viewOutput.revealAndHighlightRequestWithId) {
        this.#viewOutput.revealAndHighlightRequestWithId(request);
      } else {
        this.networkLogView.revealAndHighlightRequestWithId(request);
      }
    }
  }
  async selectAndActivateRequest(request, shownTab, options) {
    await UI15.ViewManager.ViewManager.instance().showView("network");
    await this.updateComplete;
    if (this.#viewOutput.selectRequest) {
      this.#viewOutput.selectRequest(request, options);
    } else {
      this.networkLogView.selectRequest(request, options);
    }
    this.showRequestPanel(shownTab);
    await this.updateComplete;
    if (this.#viewOutput.revealAndHighlightRequest) {
      this.#viewOutput.revealAndHighlightRequest(request);
    } else {
      this.networkLogView.revealAndHighlightRequest(request);
    }
    return this.networkItemView;
  }
  #handleFilterChanged() {
    this.hideRequestPanel();
  }
  // Used by legacy Blink web tests.
  onRequestSelected(event) {
    this.#handleRequestSelected(event.data);
  }
  #handleRequestSelected(request) {
    this.#currentRequest = request;
    this.#networkOverview.setHighlightedRequest(request);
    if (this.#showRequestPanel) {
      this.#initialRequestTab = void 0;
      this.#requestSelectionRevision++;
      this.#updateUI();
    }
    UI15.Context.Context.instance().setFlavor(SDK12.NetworkRequest.NetworkRequest, request);
  }
  #onRequestActivated(event) {
    this.#handleRequestActivated(event.data);
  }
  #handleRequestActivated(data) {
    const { showPanel, tab, takeFocus } = data;
    if (showPanel === "ShowPanel" /* ShowPanel */) {
      this.showRequestPanel(tab, takeFocus);
    } else if (showPanel === "HidePanel" /* HidePanel */) {
      this.hideRequestPanel();
    }
  }
  // Accessed in web_tests.
  showRequestPanel(shownTab, takeFocus) {
    if (this.#showRequestPanel && !shownTab && !takeFocus) {
      return;
    }
    this.#initialRequestTab = shownTab;
    this.#requestSelectionRevision++;
    this.#showRequestPanel = Boolean(this.#currentRequest);
    this.#updateUI();
    if (this.#showRequestPanel && takeFocus) {
      void this.updateComplete.then(() => this.#viewOutput.focusNetworkItemView?.());
    }
  }
  isRequestPanelShown() {
    return this.#showRequestPanel;
  }
  resetNetworkLogFocus() {
    if (this.#viewOutput.resetNetworkLogFocus) {
      this.#viewOutput.resetNetworkLogFocus();
    } else {
      this.networkLogView.resetFocus();
    }
  }
  hideRequestPanel() {
    this.#initialRequestTab = void 0;
    this.#showRequestPanel = false;
    this.#updateUI();
  }
  #updateUI() {
    this.#fallbackNetworkLogView?.switchViewMode(!this.#showRequestPanel);
    this.requestUpdate();
  }
  appendApplicableItems(event, contextMenu, target) {
    const resetFilter = () => {
      if (this.#viewOutput.resetFilter) {
        return this.#viewOutput.resetFilter();
      }
      return this.networkLogView.resetFilter();
    };
    const appendRevealItem = (request) => {
      contextMenu.revealSection().appendItem(
        i18nString14(UIStrings15.openInNetworkPanel),
        () => UI15.ViewManager.ViewManager.instance().showView("network").then(() => this.updateComplete).then(resetFilter).then(this.revealAndHighlightRequest.bind(this, request)),
        { jslogContext: "reveal-in-network" }
      );
    };
    const appendRevealItemMissingData = () => {
      contextMenu.revealSection().appendItem(i18nString14(UIStrings15.openInNetworkPanelMissingRequest), () => {
      }, {
        disabled: true,
        jslogContext: "reveal-in-network"
      });
    };
    const appendRevealItemAndSelect = (request) => {
      contextMenu.revealSection().appendItem(
        i18nString14(UIStrings15.openInNetworkPanel),
        () => UI15.ViewManager.ViewManager.instance().showView("network").then(() => this.updateComplete).then(resetFilter).then(this.selectAndActivateRequest.bind(
          this,
          request.networkRequest,
          NetworkForward4.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT,
          /* FilterOptions= */
          void 0
        )),
        { jslogContext: "timeline.reveal-in-network" }
      );
    };
    if (event.target.isSelfOrDescendant(this.element)) {
      return;
    }
    if (target instanceof SDK12.Resource.Resource) {
      if (target.request) {
        appendRevealItem(target.request);
      } else {
        appendRevealItemMissingData();
      }
      return;
    }
    if (target instanceof Workspace2.UISourceCode.UISourceCode) {
      const resource = SDK12.ResourceTreeModel.ResourceTreeModel.resourceForURL(
        SDK12.TargetManager.TargetManager.instance(),
        target.url()
      );
      if (resource?.request) {
        appendRevealItem(resource.request);
      } else {
        appendRevealItemMissingData();
      }
      return;
    }
    if (target instanceof SDK12.TraceObject.RevealableNetworkRequest) {
      appendRevealItemAndSelect(target);
      return;
    }
    const activeItemView = this.networkItemView;
    if (activeItemView && activeItemView.isShowing() && activeItemView.request() === target) {
      return;
    }
    appendRevealItem(target);
  }
  #onFilmFrameSelected(timestamp) {
    this.#viewOutput.setOverviewWindowTimes?.(Trace2.Types.Timing.Milli(0), Trace2.Types.Timing.Milli(timestamp));
    this.#updateNetworkLogWindow(0, timestamp);
  }
  #onFilmFrameEnter(timestamp) {
    this.#networkOverview.selectFilmStripFrame(timestamp);
    if (this.#viewOutput.selectFilmStripFrame) {
      this.#viewOutput.selectFilmStripFrame(timestamp / 1e3);
    } else {
      this.networkLogView.selectFilmStripFrame(timestamp / 1e3);
    }
  }
  #onFilmFrameExit() {
    this.#networkOverview.clearFilmStripFrame();
    if (this.#viewOutput.clearFilmStripFrame) {
      this.#viewOutput.clearFilmStripFrame();
    } else {
      this.networkLogView.clearFilmStripFrame();
    }
  }
  #onUpdateRequest(event) {
    const { request } = event.data;
    this.#calculator.updateBoundaries(request);
    this.#overviewBounds = {
      min: Trace2.Types.Timing.Milli(this.#calculator.minimumBoundary() * 1e3),
      max: Trace2.Types.Timing.Milli(this.#calculator.maximumBoundary() * 1e3)
    };
    this.#networkOverview.updateRequest(request);
    this.requestUpdate();
  }
  resolveLocation(locationName) {
    if (locationName === "network-sidebar") {
      if (!this.#sidebarLocation) {
        if (!this.#hasRenderedOnce) {
          this.performUpdate();
        }
        const viewManager = UI15.ViewManager.ViewManager.instance();
        const revealCallback = () => {
          void viewManager.showView("network");
          if (!this.#isSidebarOpen) {
            this.#isSidebarOpen = true;
            setSidebarOpenInSplitSetting("network-panel-sidebar-state", true);
            this.performUpdate();
          }
        };
        this.#sidebarLocation = this.#viewOutput.createSidebarTabbedLocation ? this.#viewOutput.createSidebarTabbedLocation(viewManager, revealCallback) : viewManager.createTabbedLocation(revealCallback, "network-sidebar", true);
      }
      return this.#sidebarLocation;
    }
    return null;
  }
};
var RequestRevealer = class {
  reveal(request) {
    const panel3 = NetworkPanel.instance();
    return UI15.ViewManager.ViewManager.instance().showView("network").then(
      panel3.revealAndHighlightRequest.bind(panel3, request)
    );
  }
};
var RequestIdRevealer = class {
  reveal(requestId) {
    const panel3 = NetworkPanel.instance();
    return UI15.ViewManager.ViewManager.instance().showView("network").then(
      panel3.revealAndHighlightRequestWithId.bind(panel3, requestId)
    );
  }
};
var NetworkLogWithFilterRevealer = class {
  reveal(request) {
    if ("filters" in request) {
      return NetworkPanel.revealAndFilter(request.filters);
    }
    return NetworkPanel.revealAndFilter(request.filter ? [{ filterType: null, filterValue: request.filter }] : []);
  }
};
var FilmStripRecorder = class {
  #tracingManager = null;
  #resourceTreeModel = null;
  #getTimeCalculator;
  #onStatusUpdate;
  #callback = null;
  // Used to fetch screenshots of the page load and show them in the panel.
  #traceEngine = Trace2.TraceModel.Model.createWithSubsetOfHandlers({
    Screenshots: Trace2.Handlers.ModelHandlers.Screenshots
  });
  #collectedTraceEvents = [];
  constructor(timeCalculatorOrGetter, filmStripViewOrCallback) {
    this.#getTimeCalculator = typeof timeCalculatorOrGetter === "function" ? timeCalculatorOrGetter : () => timeCalculatorOrGetter;
    this.#onStatusUpdate = typeof filmStripViewOrCallback === "function" ? filmStripViewOrCallback : (statusText, reset) => {
      if (reset) {
        filmStripViewOrCallback.reset();
      }
      filmStripViewOrCallback.setStatusText(statusText);
    };
  }
  traceEventsCollected(events) {
    this.#collectedTraceEvents.push(...events);
  }
  async tracingComplete() {
    if (!this.#tracingManager) {
      return;
    }
    this.#tracingManager = null;
    const events = this.#collectedTraceEvents;
    this.#collectedTraceEvents = [];
    await this.#traceEngine.parse(events);
    const data = this.#traceEngine.parsedTrace(this.#traceEngine.size() - 1)?.data;
    if (!data) {
      return;
    }
    const zeroTimeInSeconds = Trace2.Types.Timing.Seconds(this.#getTimeCalculator().minimumBoundary());
    const filmStrip = Trace2.Extras.FilmStrip.fromHandlerData(data, Trace2.Helpers.Timing.secondsToMicro(zeroTimeInSeconds));
    this.#traceEngine.deleteTraceByIndex(this.#traceEngine.size() - 1);
    this.#traceEngine.resetProcessor();
    if (this.#callback) {
      this.#callback(filmStrip);
    }
    this.#callback = null;
    if (this.#resourceTreeModel) {
      this.#resourceTreeModel.resumeReload();
    }
    this.#resourceTreeModel = null;
  }
  tracingBufferUsage() {
  }
  eventsRetrievalProgress(_progress) {
  }
  startRecording() {
    this.#collectedTraceEvents = [];
    this.#onStatusUpdate(i18nString14(UIStrings15.recordingFrames), true);
    const tracingManager = SDK12.TargetManager.TargetManager.instance().scopeTarget()?.model(Tracing2.TracingManager.TracingManager);
    if (this.#tracingManager || !tracingManager) {
      return;
    }
    this.#tracingManager = tracingManager;
    this.#resourceTreeModel = this.#tracingManager.target().model(SDK12.ResourceTreeModel.ResourceTreeModel);
    void this.#tracingManager.start(this, ["-*", ...Trace2.Types.Events.OptionalCategories.Screenshot].join(","));
    Host6.userMetrics.actionTaken(Host6.UserMetrics.Action.FilmStripStartedRecording);
  }
  isRecording() {
    return Boolean(this.#tracingManager);
  }
  stopRecording(callback) {
    if (!this.#tracingManager) {
      return;
    }
    this.#tracingManager.stop();
    if (this.#resourceTreeModel) {
      this.#resourceTreeModel.suspendReload();
    }
    this.#callback = callback;
    this.#onStatusUpdate(i18nString14(UIStrings15.fetchingFrames), false);
  }
};
var ActionDelegate2 = class {
  handleAction(context, actionId, opts) {
    const panel3 = context.flavor(NetworkPanel);
    if (panel3 === null) {
      return false;
    }
    switch (actionId) {
      case "network.toggle-recording": {
        panel3.toggleRecord(!panel3.recordLogSetting.get());
        return true;
      }
      case "network.hide-request-details": {
        if (!panel3.isRequestPanelShown()) {
          return false;
        }
        panel3.hideRequestPanel();
        panel3.resetNetworkLogFocus();
        const keyboardEvent = opts?.["keyboardEvent"];
        if (keyboardEvent instanceof KeyboardEvent && Platform8.KeyboardUtilities.isEscKey(keyboardEvent)) {
          UI15.InspectorView.InspectorView.maybeGetInspectorViewInstance()?.suppressEscapeDrawerToggle();
        }
        return true;
      }
      case "network.search": {
        const selection = UI15.InspectorView.InspectorView.instance().element.window().getSelection();
        if (!selection) {
          return false;
        }
        let queryCandidate = "";
        if (selection.rangeCount) {
          queryCandidate = selection.toString().replace(/\r?\n.*/, "");
        }
        void SearchNetworkView.openSearch(queryCandidate);
        return true;
      }
      case "network.clear": {
        Logs6.NetworkLog.NetworkLog.instance().reset(true);
        return true;
      }
    }
    return false;
  }
};
var RequestLocationRevealer = class {
  async reveal(location) {
    const view = await NetworkPanel.instance().selectAndActivateRequest(location.request, location.tab, location.filterOptions);
    if (!view) {
      return;
    }
    if (location.searchMatch) {
      const { lineNumber, columnNumber, matchLength } = location.searchMatch;
      const revealPosition = {
        from: { lineNumber, columnNumber },
        to: { lineNumber, columnNumber: columnNumber + matchLength }
      };
      await view.revealResponseBody(revealPosition);
    }
    if (location.header) {
      view.revealHeader(location.header.section, location.header.header?.name);
    }
  }
};
var NetworkThrottlingRevealer = class {
  async reveal() {
    const panel3 = NetworkPanel.instance();
    await UI15.ViewManager.ViewManager.instance().showView("network");
    await panel3.updateComplete;
    panel3.revealNetworkThrottling();
  }
};
var searchNetworkViewInstance;
var SearchNetworkView = class _SearchNetworkView extends Search.SearchView.SearchView {
  constructor() {
    super("network");
  }
  static instance(opts = { forceNew: null }) {
    const { forceNew } = opts;
    if (!searchNetworkViewInstance || forceNew) {
      searchNetworkViewInstance = new _SearchNetworkView();
    }
    return searchNetworkViewInstance;
  }
  static async openSearch(query, searchImmediately) {
    await UI15.ViewManager.ViewManager.instance().showView("network.search-network-tab");
    const searchView = _SearchNetworkView.instance();
    searchView.toggle(query, Boolean(searchImmediately));
    return searchView;
  }
  createScope() {
    return new NetworkSearchScope(Logs6.NetworkLog.NetworkLog.instance());
  }
};

// ../../front_end/panels/network/ShowMoreDetailsWidget.ts
var ShowMoreDetailsWidget_exports = {};
__export(ShowMoreDetailsWidget_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW13,
  ShowMoreDetailsWidget: () => ShowMoreDetailsWidget
});
import * as i18n31 from "../../core/i18n/i18n.js";
import * as Buttons7 from "../../ui/components/buttons/buttons.js";
import * as UI16 from "../../ui/legacy/legacy.js";
import * as Lit2 from "../../ui/lit/lit.js";
var UIStrings16 = {
  /**
   * @description Text to show more content
   */
  showMore: "Show more",
  /**
   * @description Context menu item to copy the shown text to the clipboard
   */
  copy: "Copy"
};
var str_16 = i18n31.i18n.registerUIStrings("panels/network/ShowMoreDetailsWidget.ts", UIStrings16);
var i18nString15 = i18n31.i18n.getLocalizedString.bind(void 0, str_16);
var { render: render14, html: html14 } = Lit2;
var MAX_LENGTH = 3e3;
var DEFAULT_VIEW13 = (input, output, target) => {
  const isTruncated = !input.showMore && input.text.length > MAX_LENGTH;
  const onContextMenu = (event) => {
    if (!input.copy && !isTruncated) {
      return;
    }
    const contextMenu = new UI16.ContextMenu.ContextMenu(event);
    if (input.copy) {
      contextMenu.clipboardSection().appendItem(i18nString15(UIStrings16.copy), input.copy, { jslogContext: "copy" });
    }
    if (isTruncated) {
      contextMenu.newSection().appendItem(i18nString15(UIStrings16.showMore), input.onToggle, { jslogContext: "show-more" });
    }
    void contextMenu.show();
  };
  render14(
    html14`<span
            @contextmenu=${onContextMenu}
            >${input.showMore ? input.text : input.text.substr(0, MAX_LENGTH)}</span>
          ${isTruncated ? html14`<devtools-button
            .variant=${Buttons7.Button.Variant.OUTLINED}
            .jslogContext=${"show-more"}
            @click=${input.onToggle}>
            ${i18nString15(UIStrings16.showMore)}
          </devtools-button>` : Lit2.nothing}`,
    target
  );
};
var ShowMoreDetailsWidget = class extends UI16.Widget.Widget {
  #view;
  #text = "";
  #showMore = false;
  #copy = null;
  constructor(target, view = DEFAULT_VIEW13) {
    super(target);
    this.#view = view;
  }
  get text() {
    return this.#text;
  }
  set text(text) {
    this.#text = text;
    this.requestUpdate();
  }
  get copy() {
    return this.#copy;
  }
  set copy(copy) {
    this.#copy = copy;
    this.requestUpdate();
  }
  performUpdate() {
    this.#view(
      {
        copy: this.#copy,
        text: this.#text,
        showMore: this.#showMore,
        onToggle: () => {
          this.#showMore = true;
          this.requestUpdate();
        }
      },
      void 0,
      this.contentElement
    );
  }
};

// ../../front_end/panels/network/RequestHeadersView.ts
var { render: render15, html: html15 } = Lit3;
var { widget: widget6 } = UI17.Widget;
var UIStrings17 = {
  /**
   * @description Text in Request Headers View of the Network panel
   */
  fromDiskCache: "(from disk cache)",
  /**
   * @description Text in Request Headers View of the Network panel
   */
  fromMemoryCache: "(from memory cache)",
  /**
   * @description Text in Request Headers View of the Network panel
   */
  fromEarlyHints: "(from early hints)",
  /**
   * @description Text in Request Headers View of the Network panel
   */
  fromPrefetchCache: "(from prefetch cache)",
  /**
   * @description Text in Request Headers View of the Network panel
   */
  fromServiceWorker: "(from `service worker`)",
  /**
   * @description Text in Request Headers View of the Network panel
   */
  fromSignedexchange: "(from signed-exchange)",
  /**
   * @description Section header for a list of the main aspects of a http request
   */
  general: "General",
  /**
   * @description Label for a checkbox to switch between raw and parsed headers
   */
  raw: "Raw",
  /**
   * @description Text in Request Headers View of the Network panel
   */
  referrerPolicy: "Referrer policy",
  /**
   * @description Text in Network Log View Columns of the Network panel
   */
  remoteAddress: "Remote address",
  /**
   * @description Text in Request Headers View of the Network panel
   */
  requestHeaders: "Request headers",
  /**
   * @description The HTTP method of a request
   */
  requestMethod: "Request method",
  /**
   * @description The URL of a request
   */
  requestUrl: "Request URL",
  /**
   * @description A context menu item in the Network Log View Columns of the Network panel
   */
  responseHeaders: "Response headers",
  /**
   * @description A context menu item in the Network Log View Columns of the Network panel
   */
  earlyHintsHeaders: "Early hints headers",
  /**
   * @description Warning in the Early hints headers section when the Disable cache setting prevents Early Hints preloads.
   */
  earlyPreloadsIgnoredCacheDisabledWarning: "Early Hints preloads were ignored because cache is disabled. Enable cache and reload the page to use them.",
  /**
   * @description Title text for a link to the Sources panel to the file containing the header override definitions
   */
  revealHeaderOverrides: "Reveal header override definitions",
  /**
   * @description HTTP response code
   */
  statusCode: "Status code",
  /**
   * @description Text in Request Headers View of the Network panel for opening a backend link with a named service
   * @example {Dashboard} PH1
   */
  openWith: "Open with {PH1}"
};
var str_17 = i18n33.i18n.registerUIStrings("panels/network/RequestHeadersView.ts", UIStrings17);
var i18nString16 = i18n33.i18n.getLocalizedString.bind(void 0, str_17);
function renderGeneralRows(input) {
  const statusClasses = ["status"];
  if (input.request.statusCode < 300 || input.request.statusCode === 304) {
    statusClasses.push("green-circle");
  } else if (input.request.statusCode < 400) {
    statusClasses.push("yellow-circle");
  } else {
    statusClasses.push("red-circle");
  }
  let comment = "";
  if (input.request.cachedInMemory()) {
    comment = i18nString16(UIStrings17.fromMemoryCache);
  } else if (input.request.fromEarlyHints()) {
    comment = i18nString16(UIStrings17.fromEarlyHints);
  } else if (input.request.fetchedViaServiceWorker) {
    comment = i18nString16(UIStrings17.fromServiceWorker);
  } else if (input.request.redirectSourceSignedExchangeInfoHasNoErrors()) {
    comment = i18nString16(UIStrings17.fromSignedexchange);
  } else if (input.request.fromPrefetchCache()) {
    comment = i18nString16(UIStrings17.fromPrefetchCache);
  } else if (input.request.cached()) {
    comment = i18nString16(UIStrings17.fromDiskCache);
  }
  if (comment) {
    statusClasses.push("status-with-comment");
  }
  const statusText = [input.request.statusCode, input.request.getInferredStatusText(), comment].join(" ");
  return html15`<div jslog=${VisualLogging13.section("general")}>
    ${renderGeneralRow(input, i18nString16(UIStrings17.requestUrl), input.request.url(), "request-url")}
    ${input.request.statusCode ? renderGeneralRow(input, i18nString16(UIStrings17.requestMethod), input.request.requestMethod, "request-method") : Lit3.nothing}
    ${input.request.statusCode ? renderGeneralRow(input, i18nString16(UIStrings17.statusCode), statusText, "status-code", statusClasses) : Lit3.nothing}
    ${input.request.remoteAddress() ? renderGeneralRow(input, i18nString16(UIStrings17.remoteAddress), input.request.remoteAddress(), "remote-address") : Lit3.nothing}
    ${input.request.referrerPolicy() ? renderGeneralRow(input, i18nString16(UIStrings17.referrerPolicy), String(input.request.referrerPolicy()), "referrer-policy") : Lit3.nothing}
  </div>`;
}
function renderGeneralSection(input, forceOpen) {
  return renderCategory({
    name: "general",
    title: i18nString16(UIStrings17.general),
    forceOpen,
    loggingContext: "general",
    contents: renderGeneralRows(input)
  });
}
var DEFAULT_VIEW14 = (input, _output, target) => {
  const requestHeadersText = input.request.requestHeadersText();
  render15(
    html15`
        <style>${RequestHeadersView_css_default}</style>
        ${renderGeneralSection(input, input.toReveal?.section === NetworkForward5.UIRequestLocation.UIHeaderSection.GENERAL)}
        ${!input.request?.earlyHintsHeaders || input.request.earlyHintsHeaders.length === 0 ? Lit3.nothing : renderCategory({
      name: "early-hints-headers",
      onToggleRawHeaders: input.toggleShowRawResponseHeaders,
      title: i18nString16(UIStrings17.earlyHintsHeaders),
      headerCount: input.request.earlyHintsHeaders.length,
      checked: void 0,
      additionalContent: void 0,
      forceOpen: input.toReveal?.section === NetworkForward5.UIRequestLocation.UIHeaderSection.EARLY_HINTS,
      loggingContext: "early-hints-headers",
      contents: html15`
              ${input.cacheDisabled && hasEarlyHintsPreload(input.request.earlyHintsHeaders) ? renderEarlyHintsWarning() : Lit3.nothing}
              ${input.showResponseHeadersText ? renderRawHeaders(input.request.responseHeadersText) : html15`
            <devtools-early-hints-header-section .data=${{
        request: input.request,
        toReveal: input.toReveal
      }}></devtools-early-hints-header-section>
                `}
              `
    })}
        ${renderCategory({
      name: "response-headers",
      onToggleRawHeaders: input.toggleShowRawResponseHeaders,
      title: i18nString16(UIStrings17.responseHeaders),
      headerCount: input.request.sortedResponseHeaders.length,
      checked: input.request.responseHeadersText ? input.showResponseHeadersText : void 0,
      additionalContent: html15`<div>${renderHeaderOverridesLink(input)}${renderBackendLinkButton(input)}</div>`,
      forceOpen: input.toReveal?.section === NetworkForward5.UIRequestLocation.UIHeaderSection.RESPONSE,
      loggingContext: "response-headers",
      contents: input.showResponseHeadersText ? renderRawHeaders(input.request.responseHeadersText) : html15`
          <devtools-response-header-section .data=${{
        request: input.request,
        toReveal: input.toReveal
      }} jslog=${VisualLogging13.section("response-headers")}></devtools-response-header-section>
            `
    })}
        ${renderCategory({
      name: "request-headers",
      onToggleRawHeaders: input.toggleShowRawRequestHeaders,
      title: i18nString16(UIStrings17.requestHeaders),
      headerCount: input.request.requestHeaders().length,
      checked: requestHeadersText ? input.showRequestHeadersText : void 0,
      forceOpen: input.toReveal?.section === NetworkForward5.UIRequestLocation.UIHeaderSection.REQUEST,
      loggingContext: "request-headers",
      contents: input.showRequestHeadersText && requestHeadersText ? renderRawHeaders(requestHeadersText) : html15`
          <devtools-widget ${widget6(NetworkComponents.RequestHeaderSection.RequestHeaderSection, {
        request: input.request,
        toReveal: input.toReveal
      })} jslog=${VisualLogging13.section("request-headers")}></devtools-widget>`
    })}
      `,
    // clang-format on
    target,
    { container: { attributes: { jslog: `${VisualLogging13.pane("headers").track({ resize: true })}` } } }
  );
};
var GENERAL_HEADERS_ONLY_VIEW = (input, _output, target) => {
  render15(
    html15`
        <style>${RequestHeadersView_css_default}</style>
        ${renderGeneralRows(input)}
      `,
    target,
    { container: { attributes: { jslog: `${VisualLogging13.pane("headers").track({ resize: true })}` } } }
  );
};
var RequestHeadersView = class _RequestHeadersView extends UI17.Widget.Widget {
  #request;
  #showResponseHeadersText = false;
  #showRequestHeadersText = false;
  #toReveal = void 0;
  #workspace = Workspace3.Workspace.WorkspaceImpl.instance();
  #view;
  get request() {
    return this.#request;
  }
  set request(val) {
    this.#removeEventListeners();
    this.#request = val;
    if (this.isShowing()) {
      this.#addEventListeners();
      this.requestUpdate();
    }
  }
  constructor(target, view = DEFAULT_VIEW14) {
    super(target);
    this.#view = view;
  }
  static createGeneralHeadersView(request) {
    const view = new _RequestHeadersView(void 0, GENERAL_HEADERS_ONLY_VIEW);
    view.request = request;
    return view;
  }
  #addEventListeners() {
    this.#request?.addEventListener(SDK13.NetworkRequest.Events.REMOTE_ADDRESS_CHANGED, this.#refreshHeadersView, this);
    this.#request?.addEventListener(SDK13.NetworkRequest.Events.FINISHED_LOADING, this.#refreshHeadersView, this);
    this.#request?.addEventListener(SDK13.NetworkRequest.Events.REQUEST_HEADERS_CHANGED, this.#refreshHeadersView, this);
    this.#request?.addEventListener(
      SDK13.NetworkRequest.Events.RESPONSE_HEADERS_CHANGED,
      this.#resetAndRefreshHeadersView,
      this
    );
    this.#workspace.addEventListener(
      Workspace3.Workspace.Events.UISourceCodeAdded,
      this.#uiSourceCodeAddedOrRemoved,
      this
    );
    this.#workspace.addEventListener(
      Workspace3.Workspace.Events.UISourceCodeRemoved,
      this.#uiSourceCodeAddedOrRemoved,
      this
    );
    Common14.Settings.Settings.instance().resolve(Persistence2.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor).addChangeListener(this.requestUpdate, this);
  }
  wasShown() {
    super.wasShown();
    this.#addEventListeners();
    this.#toReveal = void 0;
    this.#refreshHeadersView();
  }
  willHide() {
    super.willHide();
    this.#removeEventListeners();
  }
  #removeEventListeners() {
    this.#request?.removeEventListener(
      SDK13.NetworkRequest.Events.REMOTE_ADDRESS_CHANGED,
      this.#refreshHeadersView,
      this
    );
    this.#request?.removeEventListener(SDK13.NetworkRequest.Events.FINISHED_LOADING, this.#refreshHeadersView, this);
    this.#request?.removeEventListener(
      SDK13.NetworkRequest.Events.REQUEST_HEADERS_CHANGED,
      this.#refreshHeadersView,
      this
    );
    this.#request?.removeEventListener(
      SDK13.NetworkRequest.Events.RESPONSE_HEADERS_CHANGED,
      this.#resetAndRefreshHeadersView,
      this
    );
    this.#workspace.removeEventListener(
      Workspace3.Workspace.Events.UISourceCodeAdded,
      this.#uiSourceCodeAddedOrRemoved,
      this
    );
    this.#workspace.removeEventListener(
      Workspace3.Workspace.Events.UISourceCodeRemoved,
      this.#uiSourceCodeAddedOrRemoved,
      this
    );
    Common14.Settings.Settings.instance().resolve(Persistence2.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor).removeChangeListener(this.requestUpdate, this);
  }
  #resetAndRefreshHeadersView() {
    this.#request?.deleteAssociatedData(NetworkComponents.ResponseHeaderSection.RESPONSE_HEADER_SECTION_DATA_KEY);
    this.requestUpdate();
  }
  #refreshHeadersView() {
    this.requestUpdate();
  }
  revealHeader(section4, header) {
    this.#toReveal = { section: section4, header };
    this.requestUpdate();
  }
  #uiSourceCodeAddedOrRemoved(event) {
    if (this.#getHeaderOverridesFileUrl() === event.data.url()) {
      this.requestUpdate();
    }
  }
  performUpdate() {
    if (!this.#request) {
      return;
    }
    let revealHeadersFile;
    const uiSourceCode = this.#workspace.uiSourceCodeForURL(this.#getHeaderOverridesFileUrl());
    if (uiSourceCode) {
      revealHeadersFile = () => {
        void Sources2.SourcesPanel.SourcesPanel.instance().showUISourceCode(uiSourceCode);
        void Sources2.SourcesPanel.SourcesPanel.instance().revealInNavigator(uiSourceCode);
      };
    }
    const input = {
      toggleShowRawResponseHeaders: () => {
        this.#showResponseHeadersText = !this.#showResponseHeadersText;
        this.requestUpdate();
      },
      toggleShowRawRequestHeaders: () => {
        this.#showRequestHeadersText = !this.#showRequestHeadersText;
        this.requestUpdate();
      },
      revealHeadersFile,
      request: this.#request,
      toReveal: this.#toReveal,
      cacheDisabled: this.#request.cacheDisabled(),
      showResponseHeadersText: this.#showResponseHeadersText,
      showRequestHeadersText: this.#showRequestHeadersText,
      backendLink: Root2.Runtime.hostConfig.devToolsNetworkBackendLinking?.enabled ? NetworkPanel.instance().backendLinking?.getLink(this.#request) ?? null : null
    };
    this.#view(input, void 0, this.contentElement);
  }
  #getHeaderOverridesFileUrl() {
    if (!this.#request) {
      return Platform9.DevToolsPath.EmptyUrlString;
    }
    const fileUrl = Persistence2.NetworkPersistenceManager.NetworkPersistenceManager.instance().fileUrlFromNetworkUrl(
      this.#request.url(),
      /* ignoreInactive */
      true
    );
    return fileUrl.substring(0, fileUrl.lastIndexOf("/")) + "/" + Persistence2.NetworkPersistenceManager.HEADERS_FILENAME;
  }
};
function hasEarlyHintsPreload(headers) {
  const relationParameter = /(?:^|[,;])\s*rel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^,;\s]+))/gi;
  return headers.some((header) => {
    if (Platform9.StringUtilities.toLowerCaseString(header.name) !== "link") {
      return false;
    }
    for (const match of header.value.matchAll(relationParameter)) {
      const relations = (match[1] ?? match[2] ?? match[3] ?? "").toLowerCase().trim().split(/[ \t]+/);
      if (relations.includes("preload") || relations.includes("modulepreload")) {
        return true;
      }
    }
    return false;
  });
}
function renderEarlyHintsWarning() {
  return html15`
    <div class="early-hints-warning">
      <devtools-icon class="medium" name="warning-filled"></devtools-icon>
      <div>${i18nString16(UIStrings17.earlyPreloadsIgnoredCacheDisabledWarning)}</div>
    </div>
  `;
}
function renderBackendLinkButton({ backendLink }) {
  if (!backendLink) {
    return Lit3.nothing;
  }
  return html15`
    <devtools-button
      class="backend-link-button"
      .variant=${Buttons8.Button.Variant.PRIMARY}
      .size=${Buttons8.Button.Size.SMALL}
      jslog=${VisualLogging13.action("open-backend-link").track({ click: true })}
      title=${backendLink.url}
      @click=${(event) => {
    event.consume(true);
    Host7.InspectorFrontendHost.InspectorFrontendHostInstance.openInNewTab(
      Platform9.DevToolsPath.urlString`${backendLink.url}`
    );
  }}>
        ${i18nString16(UIStrings17.openWith, { PH1: backendLink.label })}
    </devtools-button>
  `;
}
function renderHeaderOverridesLink(input) {
  if (!input.revealHeadersFile) {
    return Lit3.nothing;
  }
  const revealHeadersFile = (event) => {
    event.preventDefault();
    input.revealHeadersFile?.();
  };
  const overridesSetting = Common14.Settings.Settings.instance().resolve(
    Persistence2.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor
  );
  const fileIcon = html15`
      <devtools-icon name="document" class=${"medium" + overridesSetting.get() ? "inline-icon dot purple" : "inline-icon"}>
      </devtools-icon>`;
  return html15`
      <devtools-link
          href="https://goo.gle/devtools-override"
          class="link devtools-link hide-when-closed"
          jslogcontext="devtools-override"
      >
        <devtools-icon name="help" class="inline-icon">
        </devtools-icon>
      </devtools-link>
      <devtools-link
          @click=${revealHeadersFile}
          class="link devtools-link hide-when-closed"
          title=${UIStrings17.revealHeaderOverrides}
          jslogcontext="reveal-header-overrides"
      >
        ${fileIcon}${Persistence2.NetworkPersistenceManager.HEADERS_FILENAME}
      </devtools-link>
    `;
}
function renderRawHeaders(text) {
  return html15`<div class="row raw-headers-row"><devtools-widget  class=raw-headers
      ${widget6(ShowMoreDetailsWidget, { text })}></devtools-widget></div>`;
}
function renderGeneralRow(input, name, value, id, classNames) {
  const isHighlighted = input.toReveal?.section === NetworkForward5.UIRequestLocation.UIHeaderSection.GENERAL && name.toLowerCase() === input.toReveal?.header?.toLowerCase();
  return html15`
      <div class="row ${isHighlighted ? "header-highlight" : ""}">
        <div class="header-name">${name}</div>
        <div
          id=${id}
          class="header-value ${classNames?.join(" ")}"
          @copy=${() => Host7.userMetrics.actionTaken(Host7.UserMetrics.Action.NetworkPanelCopyValue)}
        >${value}</div>
      </div>
    `;
}
function renderCategory(data) {
  const expandedSetting = Common14.Settings.Settings.instance().createSetting("request-info-" + data.name + "-category-expanded", true);
  const isOpen = (expandedSetting ? expandedSetting.get() : true) || data.forceOpen;
  return html15`
      <details ?open=${isOpen} @toggle=${onToggle} aria-label=${data.title}>
        <summary
          class="header"
          @keydown=${onSummaryKeyDown}
          jslog=${VisualLogging13.sectionHeader().track({ click: true }).context(data.loggingContext)}
        >
          <div class="header-grid-container">
            <div>
              ${data.title}${data.headerCount !== void 0 ? html15`<span class="header-count"> (${data.headerCount})</span>` : Lit3.nothing}
            </div>
            <div class="hide-when-closed">
              ${data.checked !== void 0 ? html15`
                <devtools-checkbox .checked=${data.checked} @change=${data.onToggleRawHeaders}
                         jslog=${VisualLogging13.toggle("raw-headers").track({ change: true })}>
                  ${i18nString16(UIStrings17.raw)}
              </devtools-checkbox>` : Lit3.nothing}
            </div>
            ${data.additionalContent}
          </div>
        </summary>
        ${data.contents}
      </details>
    `;
  function onSummaryKeyDown(event) {
    if (!event.target) {
      return;
    }
    const summaryElement = event.target;
    const detailsElement = summaryElement.parentElement;
    if (!detailsElement) {
      throw new Error("<details> element is not found for a <summary> element");
    }
    switch (event.key) {
      case "ArrowLeft":
        detailsElement.open = false;
        break;
      case "ArrowRight":
        detailsElement.open = true;
        break;
    }
  }
  function onToggle(event) {
    expandedSetting?.set(event.target.open);
  }
}

// ../../front_end/panels/network/RequestPayloadView.ts
var RequestPayloadView_exports = {};
__export(RequestPayloadView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW15,
  RequestPayloadView: () => RequestPayloadView
});
import * as Common15 from "../../core/common/common.js";
import * as Host8 from "../../core/host/host.js";
import * as i18n35 from "../../core/i18n/i18n.js";
import * as Platform10 from "../../core/platform/platform.js";
import * as SDK14 from "../../core/sdk/sdk.js";
import * as TextUtils5 from "../../core/text_utils/text_utils.js";
import * as Buttons9 from "../../ui/components/buttons/buttons.js";
import * as ObjectUI2 from "../../ui/legacy/components/object_ui/object_ui.js";

// gen/front_end/ui/legacy/components/object_ui/objectPropertiesSection.css.js
var objectPropertiesSection_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.object-properties-section-dimmed {
  opacity: 60%;
}

:host {
  display: block;
}

:host(devtools-tree[hide-overflow]) {
  display: block;
  max-width: 100%;
}

.object-properties-section {
  padding: 0;
  margin: 0;
  color: var(--sys-color-on-surface);
  display: flex;
  flex-direction: column;
  overflow: auto hidden;
}

.object-properties-section li,
li.object-properties-section  {
  user-select: text;

  &::before {
    flex-shrink: 0;
    margin-right: var(--sys-size-2);
    align-self: flex-start;
  }

  &.parent::before {
    /* Align the chevron center to 0.5ex above the first line's baseline
       (matching braces and lowercase text across fonts) instead of the
       font-box center, while fitting inside the 16px row. */
    align-self: first baseline;
    height: var(--sys-size-6);
    align-content: center;
    text-box: trim-both ex alphabetic;
  }

  &.parent > .tree-element-title {
    align-self: first baseline;
    min-height: var(--sys-size-8);
    align-content: center;
  }
}

.tree-outline ol.title-less-mode {
  padding-left: 0;
}

.object-properties-section .own-property {
  font-weight: bold;
}

.object-properties-section .synthetic-property {
  color: var(--sys-color-token-subtle);
}

.object-properties-section .private-property-hash {
  color: var(--sys-color-on-surface);
}

.object-properties-section-root-element {
  display: flex;
  flex-direction: row;
}

.name-and-value {
  line-height: var(--sys-size-8);
  display: flex;
  white-space: nowrap;
}

.name-and-value .separator {
  white-space: pre;
  flex-shrink: 0;
}

.tree-outline li.object-properties-filter-item .selection {
  display: none;
}

.object-properties-filter-toolbar {
  padding: 0;
  margin: var(--sys-size-2) 0;
}

.object-properties-filter-toolbar .object-properties-filter-input {
  width: var(--sys-size-28);
  margin-left: 0;
}

.tree-outline.hide-selection-when-blurred .selected:focus-visible {
  background: none;
  outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
  outline-offset: calc(-1 * var(--sys-size-2));
}

.tree-outline.hide-selection-when-blurred .selected:focus-visible ::slotted(*),
.tree-outline.hide-selection-when-blurred .selected:focus-visible .tree-element-title:not(:has(.name-and-value, .gray-info-message)),
.tree-outline.hide-selection-when-blurred .selected:focus-visible .name-and-value,
.tree-outline.hide-selection-when-blurred .selected:focus-visible .gray-info-message {
  background: var(--sys-color-state-focus-highlight);
  border-radius: var(--sys-size-2);
}

@media (forced-colors: active) {
  .object-properties-section-dimmed {
    opacity: 100%;
  }

  .tree-outline.hide-selection-when-blurred .selected:focus-visible {
    background: Highlight;
  }

  .tree-outline li:hover .tree-element-title,
  .tree-outline li.selected .tree-element-title {
    color: ButtonText;
  }

  .tree-outline.hide-selection-when-blurred .selected:focus-visible .tree-element-title {
    background: transparent;
    box-shadow: none;
  }

  .tree-outline.hide-selection-when-blurred .selected:focus-visible span,
  .tree-outline.hide-selection-when-blurred .selected:focus-visible .gray-info-message {
    color: HighlightText;
  }

  .tree-outline-disclosure:hover li.parent::before {
    background-color: ButtonText;
  }
}

/*# sourceURL=${import.meta.resolve("./objectPropertiesSection.css")} */`;

// gen/front_end/ui/legacy/components/object_ui/objectValue.css.js
var objectValue_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.value.object-value-node:hover {
  background-color: var(--sys-color-state-hover-on-subtle);
}

.object-value-function-prefix {
  color: var(--sys-color-token-attribute-value);
}

.object-value-function {
  font-style: italic;
}

.object-value-function.linkified:hover {
  background-color: var(--app-color-object-function-hover-background);
  cursor: pointer;
}

.object-value-number,
.object-value-boolean {
  color: var(--app-color-object-primitive);
}

.object-value-bigint {
  color: var(--sys-color-token-comment);
}

.object-value-string,
.object-value-regexp,
.object-value-symbol {
  white-space: pre;
  unicode-bidi: isolate;
  color: var(--sys-color-token-property-special);
}

.object-value-node {
  position: relative;
  vertical-align: baseline;
  color: var(--sys-color-token-variable);
  white-space: nowrap;
}

.object-value-null,
.object-value-undefined {
  color: var(--sys-color-state-disabled);
}

.object-value-unavailable {
  color: var(--sys-color-token-tag);
}

.object-value-calculate-value-button:hover {
  text-decoration: underline;
}

.object-properties-section-custom-section {
  display: inline-flex;
  flex-direction: column;
}

.object-properties-section .object-description {
  color: var(--sys-color-token-subtle);
}

.value .object-properties-preview {
  white-space: nowrap;
}

.name {
  color: var(--sys-color-token-tag);
  flex-shrink: 0;
  unicode-bidi: isolate;
}

.object-properties-preview .name {
  color: var(--sys-color-token-subtle);
}

@media (forced-colors: active) {
  .object-value-calculate-value-button:hover {
    forced-color-adjust: none;
    color: Highlight;
  }
}

/*# sourceURL=${import.meta.resolve("./objectValue.css")} */`;

// ../../front_end/panels/network/RequestPayloadView.ts
import * as UI18 from "../../ui/legacy/legacy.js";
import { Directives as Directives12, html as html16, nothing as nothing12, render as render16 } from "../../ui/lit/lit.js";
import * as VisualLogging14 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/network/requestPayloadTree.css.js
var requestPayloadTree_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.tree-outline {
  padding-left: 0;
}

.tree-outline > ol {
  padding-bottom: var(--sys-size-3);
  border-bottom: solid var(--sys-size-1) var(--sys-color-divider);
}

.tree-outline > .parent {
  user-select: none;
  font-weight: bold;
  color: var(--sys-color-on-surface);
  margin-top: calc(-1 * var(--sys-size-1));
  display: flex;
  align-items: center;
  height: var(--sys-size-13);
}

.tree-outline li {
  padding-left: var(--sys-size-3);
  line-height: var(--sys-size-9);
}

.tree-outline li.parent::before {
  /* Dense trees center the arrow with a 4px right inset, so drop the extra
   * margin from objectPropertiesSection.css. */
  margin-right: 0;
}

.tree-outline li:not(.parent) {
  /* Match the 4px left inset of the centered disclosure triangle. */
  margin-left: var(--sys-size-3);
  display: block;

  &:has(.payload-name) {
    margin: var(--sys-size-3) 0;

    .tree-element-title {
      display: grid;
      grid-template-columns: min-content 1fr;
      gap: var(--sys-size-6);
    }
  }
}

.tree-outline li:not(.parent)::before {
  display: none;
}

.tree-outline li.expanded .payload-count {
  display: none;
}

.tree-outline li .payload-toggle,
.tree-outline li .payload-find-button {
  display: none;
}

.tree-outline li.expanded .payload-toggle {
  display: inline;
  margin-left: var(--sys-size-12);
  font-weight: normal;
}

.tree-outline li.expanded .payload-find-button {
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
  margin-left: var(--sys-size-4);
}

.tree-outline li.expanded .payload-toggle:focus-visible {
  border: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
  border-radius: var(--sys-shape-corner-extra-small);
}

.tree-outline li .header-toggle:hover {
  color: var(--sys-color-token-subtle);
}

.tree-outline .payload-name {
  color: var(--sys-color-on-surface-subtle);
  font: var(--sys-typescale-body5-medium);
  white-space: pre-wrap;
  align-self: start;
  min-width: var(--sys-size-23);
  line-height: var(--sys-typescale-body3-5-line-height);
}

.tree-outline .payload-value {
  display: inline;
  white-space: pre-wrap;
  word-break: break-all;
  font: var(--sys-typescale-body4-regular);
  line-height: var(--sys-typescale-body3-5-line-height);
}

.tree-outline .empty-request-payload {
  color: var(--sys-color-state-disabled);
}

@media (forced-colors: active) {
  :host-context(.request-payload-tree) ol.tree-outline:not(.hide-selection-when-blurred) li.selected:focus {
    background: Highlight;
  }

  :host-context(.request-payload-tree) ol.tree-outline:not(.hide-selection-when-blurred) li::before {
    background-color: ButtonText;
  }

  :host-context(.request-payload-tree) ol.tree-outline:not(.hide-selection-when-blurred) li.selected.parent::before {
    background-color: HighlightText;
  }

  :host-context(.request-payload-tree) ol.tree-outline:not(.hide-selection-when-blurred) li.selected *,
  :host-context(.request-payload-tree) ol.tree-outline:not(.hide-selection-when-blurred) li.selected.parent,
  :host-context(.request-payload-tree) ol.tree-outline:not(.hide-selection-when-blurred) li.selected.parent span {
    color: HighlightText;
  }
}

.payload-decode-error {
  color: var(--sys-color-error);
}

/*# sourceURL=${import.meta.resolve("./requestPayloadTree.css")} */`;

// gen/front_end/panels/network/requestPayloadView.css.js
var requestPayloadView_css_default = `/*
 * Copyright 2014 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope {
    user-select: text;
    overflow: auto;
    display: flex;
    flex-direction: column;
  }

  .raw-payload-section {
    flex: 1 1 auto;
    min-height: var(--sys-size-25);
    display: flex;
    flex-direction: column;
    border-top: var(--sys-size-1) solid var(--sys-color-divider);
  }

  .request-payload-tree {
    display: block;
    flex-grow: 1;
    overflow-y: auto;
    margin: 0;
  }
}

/*# sourceURL=${import.meta.resolve("./requestPayloadView.css")} */`;

// ../../front_end/panels/network/RequestPayloadView.ts
var { classMap: classMap4 } = Directives12;
var { widget: widget7 } = UI18.Widget;
var { ifExpanded } = UI18.TreeOutline;
var UIStrings18 = {
  /**
   * @description A context menu item Payload View of the Network panel to copy a parsed value.
   */
  copyValue: "Copy value",
  /**
   * @description A context menu item Payload View of the Network panel to copy the payload.
   */
  copyPayload: "Copy",
  /**
   * @description Text in Request Payload View of the Network panel. This is a noun-phrase meaning the
   * payload of a network request.
   */
  requestPayload: "Request payload",
  /**
   * @description Text in Request Payload View of the Network panel
   */
  unableToDecodeValue: "(unable to decode value)",
  /**
   * @description Text in Request Payload View of the Network panel
   */
  queryStringParameters: "Query string parameters",
  /**
   * @description Text in Request Payload View of the Network panel
   */
  formData: "Form data",
  /**
   * @description Text for toggling the view of payload data (e.g. query string parameters) from source to parsed in the payload tab
   */
  viewParsed: "View parsed",
  /**
   * @description Text to show an item is empty
   */
  empty: "(empty)",
  /**
   * @description Text for toggling the view of payload data (e.g. query string parameters) from parsed to source in the payload tab
   */
  viewSource: "View source",
  /**
   * @description Text for toggling payload data (e.g. query string parameters) from decoded to
   * encoded in the payload tab or in the cookies preview. URL-encoded is a different data format for
   * the same data, which the user sees when they click this command.
   */
  viewUrlEncoded: "View URL-encoded",
  /**
   * @description Text for toggling payload data (e.g. query string parameters) from encoded to decoded in the payload tab or in the cookies preview
   */
  viewDecoded: "View decoded",
  /**
   * @description Placeholder text for the search input in the request payload section of the Network panel.
   */
  find: "Find key, value, or path (e.g. `a.b[0]`)",
  /**
   * @description Tooltip and accessible label for the button that opens the
   * search bar in the request payload section of the Network panel.
   */
  findInPayload: "Find in payload"
};
var str_18 = i18n35.i18n.registerUIStrings("panels/network/RequestPayloadView.ts", UIStrings18);
var i18nString17 = i18n35.i18n.getLocalizedString.bind(void 0, str_18);
var DEFAULT_VIEW15 = (input, output, target) => {
  const createViewSourceToggle = (viewSource, callback) => html16`<devtools-button
      class="payload-toggle"
      jslog=${VisualLogging14.action().track({ click: true }).context("source-parse")}
      .variant=${Buttons9.Button.Variant.OUTLINED}
      @click=${(e) => {
    e.consume();
    callback(!viewSource);
  }}>
      ${viewSource ? i18nString17(UIStrings18.viewParsed) : i18nString17(UIStrings18.viewSource)}
    </devtools-button>`;
  const copyValueContextmenu = (title, value, jslogContext) => (e) => {
    e.consume(true);
    const contextMenu = new UI18.ContextMenu.ContextMenu(e);
    const copyValueHandler = () => input.copyValue(value());
    contextMenu.clipboardSection().appendItem(title, copyValueHandler, { jslogContext });
    void contextMenu.show();
  };
  const createSourceText = (text) => {
    const copy = () => input.copyValue(text);
    return html16`<li role=treeitem
      @contextmenu=${copyValueContextmenu(i18nString17(UIStrings18.copyPayload), () => text, "copy-payload")}>
        <devtools-widget class='payload-value source-code' ${widget7(ShowMoreDetailsWidget, { text, copy })}>
        </devtools-widget>
      </li>`;
  };
  const createParsedParams = (params, decodeParameters) => params.map((param) => {
    return html16`
        <li role=treeitem
            @contextmenu=${copyValueContextmenu(
      i18nString17(UIStrings18.copyValue),
      () => {
        const { value, errorDecoding } = RequestPayloadView.decodeParameter(param.value, decodeParameters);
        return errorDecoding ? param.value : value;
      },
      "copy-value"
    )}>
          ${param.name !== "" ? html16`
            ${RequestPayloadView.formatParameter(param.name, "payload-name", decodeParameters)}
            ${RequestPayloadView.formatParameter(param.value, "payload-value source-code", decodeParameters)}
          ` : RequestPayloadView.formatParameter(
      i18nString17(UIStrings18.empty),
      "empty-request-payload",
      decodeParameters
    )}
        </li>
      `;
  });
  const createPayload = (objectTree) => {
    const onPayloadContextMenu = (event) => {
      event.consume(true);
      const contextMenu = new UI18.ContextMenu.ContextMenu(event);
      input.onPayloadContextMenu(contextMenu);
      void contextMenu.show();
    };
    return html16`
      <li role=treeitem class="source-code object-properties-section-root-element object-properties-section"
          toggle-on-click
          ?open=${objectTree.expanded}
          @expand=${(e) => input.onPayloadToggle(e.detail.expanded, e.detail.recursively)}
          @contextmenu=${onPayloadContextMenu}>
        ${objectTree.object.description}
        ${objectTree.object.hasChildren ? ObjectUI2.ObjectPropertiesSection.renderObjectTree(objectTree) : nothing12}
      </li>
    `;
  };
  const onContextMenu = (viewSource, setViewSource, decoding) => (event) => {
    const contextMenu = new UI18.ContextMenu.ContextMenu(event);
    const section4 = contextMenu.newSection();
    if (viewSource) {
      section4.appendItem(
        i18nString17(UIStrings18.viewParsed),
        () => setViewSource(!viewSource),
        { jslogContext: "view-parsed" }
      );
    } else {
      section4.appendItem(
        i18nString17(UIStrings18.viewSource),
        () => setViewSource(!viewSource),
        { jslogContext: "view-source" }
      );
      if (decoding) {
        const viewURLEncodedText = decoding.decode ? i18nString17(UIStrings18.viewUrlEncoded) : i18nString17(UIStrings18.viewDecoded);
        section4.appendItem(viewURLEncodedText, () => decoding.toggleDecode(), { jslogContext: "toggle-url-decoding" });
      }
    }
    void contextMenu.show();
  };
  const content = html16`
   <devtools-tree dense show-selection-on-keyboard-focus class=request-payload-tree .template=${html16`
     <style>${objectValue_css_default}</style>
     <style>${objectPropertiesSection_css_default}</style>
     <style>${requestPayloadTree_css_default}</style>
     <ul role=tree>
      <li
          role=treeitem
          toggle-on-click
          ?hidden=${!input.queryParameters}
          jslog=${VisualLogging14.section().context("query-string")}
          @contextmenu=${onContextMenu(
    input.viewQueryParamSource,
    input.setViewQueryParamSource,
    {
      decode: input.decodeQueryParameters,
      toggleDecode: () => input.setDecodeQueryParameters(!input.decodeQueryParameters)
    }
  )}
          @expand=${(e) => input.setQueryStringExpanded(e.detail.expanded)}
          ?open=${input.queryStringExpanded}
        >
        <div class="selection fill"></div>${i18nString17(UIStrings18.queryStringParameters)}<span
          class=payload-count>${`\xA0(${input.queryParameters?.length ?? 0})`}</span>${createViewSourceToggle(input.viewQueryParamSource, input.setViewQueryParamSource)}
        <devtools-button
            class=payload-toggle
            ?hidden=${input.viewQueryParamSource}
            jslog=${VisualLogging14.action().track({ click: true }).context("decode-encode")}
            .variant=${Buttons9.Button.Variant.OUTLINED}
            @click=${(e) => {
    e.consume();
    input.setDecodeQueryParameters(!input.decodeQueryParameters);
  }}>
          ${input.decodeQueryParameters ? i18nString17(UIStrings18.viewUrlEncoded) : i18nString17(UIStrings18.viewDecoded)}
        </devtools-button>
        <ul role=group>
          ${ifExpanded(input.viewQueryParamSource ? createSourceText(input.queryString ?? "") : createParsedParams(input.queryParameters ?? [], input.decodeQueryParameters))}
        </ul>
      </li>
      <li
          role=treeitem
          toggle-on-click
          ?hidden=${!input.formData || !input.formParameters}
          jslog=${VisualLogging14.section().context("form-data")}
          @contextmenu=${onContextMenu(
    input.viewFormParamSource,
    input.setViewFormParamSource,
    {
      decode: input.decodeFormParameters,
      toggleDecode: () => input.setDecodeFormParameters(!input.decodeFormParameters)
    }
  )}
          @expand=${(e) => input.setFormDataExpanded(e.detail.expanded)}
          ?open=${input.formDataExpanded}
        >
        <div class="selection fill"></div>${i18nString17(UIStrings18.formData)}<span
          class=payload-count>${`\xA0(${input.formParameters?.length ?? 0})`}</span>${createViewSourceToggle(input.viewFormParamSource, input.setViewFormParamSource)}
        <devtools-button
            class=payload-toggle
            ?hidden=${input.viewFormParamSource}
            jslog=${VisualLogging14.action().track({ click: true }).context("decode-encode")}
            .variant=${Buttons9.Button.Variant.OUTLINED}
            @click=${(e) => {
    e.consume();
    input.setDecodeFormParameters(!input.decodeFormParameters);
  }}>
          ${input.decodeFormParameters ? i18nString17(UIStrings18.viewUrlEncoded) : i18nString17(UIStrings18.viewDecoded)}
        </devtools-button>
        <ul role=group>
          ${ifExpanded(input.viewFormParamSource ? createSourceText(input.formData ?? "") : createParsedParams(input.formParameters ?? [], input.decodeFormParameters))}
        </ul>
      </li>
      <li
          role=treeitem
          toggle-on-click
          ?hidden=${!input.formData || Boolean(input.formParameters) || Boolean(input.binaryPayloadContentData)}
          jslog=${VisualLogging14.section().context("request-payload")}
          @contextmenu=${onContextMenu(
    input.viewJSONPayloadSource,
    input.setViewJSONPayloadSource
  )}
          @expand=${(e) => input.setRequestPayloadExpanded(e.detail.expanded)}
          ?open=${input.requestPayloadExpanded}
        >
        <div class="selection fill"></div>${i18nString17(UIStrings18.requestPayload)}${createViewSourceToggle(input.viewJSONPayloadSource, input.setViewJSONPayloadSource)}${input.searchProvider ? html16`<devtools-button
                class="payload-find-button"
                .iconName=${"search"}
                .size=${Buttons9.Button.Size.SMALL}
                .variant=${Buttons9.Button.Variant.ICON}
                .title=${i18nString17(UIStrings18.findInPayload)}
                .accessibleLabel=${i18nString17(UIStrings18.findInPayload)}
                jslog=${VisualLogging14.action("search").track({ click: true })}
                @click=${(e) => {
    e.consume();
    input.onOpenSearch?.();
  }}></devtools-button>` : nothing12}
        <ul role=group>
          ${ifExpanded(!input.objectTree || input.viewJSONPayloadSource ? createSourceText(input.formData ?? "") : createPayload(input.objectTree))}
        </ul>
      </li>
     </ul>
     `}></devtools-tree>
   ${input.binaryPayloadContentData ? html16`
     <div class="raw-payload-section"
          jslog=${VisualLogging14.section().context("binary-request-payload")}>
       ${widget7((element) => {
    const streamingContent = TextUtils5.StreamingContentData.StreamingContentData.from(
      input.binaryPayloadContentData
    );
    return new BinaryResourceView(
      streamingContent,
      input.requestUrl,
      Common15.ResourceType.resourceTypes.XHR,
      element
    );
  })}
     </div>` : nothing12}
  `;
  render16(html16`<style>${requestPayloadView_css_default}</style>
   <div class="vbox flex-auto" tabindex="-1"
        ${widget7(UI18.SearchableView.SearchableView, {
    searchProvider: input.searchProvider ?? null,
    searchTarget: input.searchTarget ?? null,
    placeholder: i18nString17(UIStrings18.find),
    searchAriaLabel: i18nString17(UIStrings18.findInPayload)
  })}>
     ${content}
   </div>
   `, target, {
    container: {
      classes: ["request-payload-view"],
      attributes: {
        jslog: `${VisualLogging14.pane("payload").track({ resize: true })}`
      }
    }
  });
};
var RequestPayloadView = class _RequestPayloadView extends UI18.Widget.VBox {
  #request;
  #decodeQueryParameters = true;
  #decodeFormParameters = true;
  #formData;
  #formParameters;
  #objectTree = null;
  #objectTreeRequest;
  #objectTreeFormData;
  #binaryPayloadContentData = null;
  #view;
  #viewJSONPayloadSource = false;
  #viewFormParamSource = false;
  #viewQueryParamSource = false;
  #queryStringExpandedSetting;
  #formDataExpandedSetting;
  #requestPayloadExpandedSetting;
  #refreshFormDataPromiseForTest = Promise.resolve();
  #search = new UI18.TreeOutline.TreeSearch();
  #searchableView = null;
  #autoExpandCanceled = false;
  #hasJumpedToMatch = false;
  #searchGeneration = 0;
  #refreshGeneration = 0;
  constructor(target, view = DEFAULT_VIEW15) {
    super(target);
    this.#view = view;
    this.#queryStringExpandedSetting = Common15.Settings.Settings.instance().createSetting("request-info-query-string-category-expanded", true);
    this.#formDataExpandedSetting = Common15.Settings.Settings.instance().createSetting("request-info-form-data-category-expanded", true);
    this.#requestPayloadExpandedSetting = Common15.Settings.Settings.instance().createSetting("request-info-request-payload-category-expanded", true);
  }
  set request(request) {
    if (this.#request) {
      this.#request.removeEventListener(SDK14.NetworkRequest.Events.REQUEST_HEADERS_CHANGED, this.#refreshFormData, this);
    }
    this.#request = request;
    this.#autoExpandCanceled = true;
    this.onSearchCanceled();
    this.#decodeQueryParameters = true;
    this.#decodeFormParameters = true;
    const contentType = request.requestContentType();
    if (contentType) {
      this.#decodeFormParameters = Boolean(contentType.match(/^application\/x-www-form-urlencoded\s*(;.*)?$/i));
    }
    if (this.isShowing()) {
      this.#request?.addEventListener(SDK14.NetworkRequest.Events.REQUEST_HEADERS_CHANGED, this.#refreshFormData, this);
    }
    this.requestUpdate();
    this.#refreshFormData();
  }
  get request() {
    return this.#request;
  }
  get refreshFormDataPromiseForTest() {
    return this.#refreshFormDataPromiseForTest;
  }
  wasShown() {
    super.wasShown();
    this.request?.addEventListener(SDK14.NetworkRequest.Events.REQUEST_HEADERS_CHANGED, this.#refreshFormData, this);
    this.#refreshFormData();
  }
  willHide() {
    super.willHide();
    this.request?.removeEventListener(SDK14.NetworkRequest.Events.REQUEST_HEADERS_CHANGED, this.#refreshFormData, this);
  }
  performUpdate() {
    if (!this.request) {
      return;
    }
    const input = {
      queryString: this.request.queryString(),
      queryParameters: this.request.queryParameters,
      formData: this.#formData,
      formParameters: this.#formParameters,
      decodeQueryParameters: this.#decodeQueryParameters,
      setDecodeQueryParameters: (value) => {
        this.#decodeQueryParameters = value;
        this.requestUpdate();
      },
      decodeFormParameters: this.#decodeFormParameters,
      setDecodeFormParameters: (value) => {
        this.#decodeFormParameters = value;
        this.requestUpdate();
      },
      viewQueryParamSource: this.#viewQueryParamSource,
      setViewQueryParamSource: (value) => {
        this.#viewQueryParamSource = value;
        this.requestUpdate();
      },
      viewFormParamSource: this.#viewFormParamSource,
      setViewFormParamSource: (value) => {
        this.#viewFormParamSource = value;
        this.requestUpdate();
      },
      viewJSONPayloadSource: this.#viewJSONPayloadSource,
      setViewJSONPayloadSource: (value) => {
        this.#viewJSONPayloadSource = value;
        if (value) {
          this.onSearchCanceled();
        }
        this.requestUpdate();
      },
      queryStringExpanded: this.#queryStringExpandedSetting.get(),
      setQueryStringExpanded: (value) => {
        this.#queryStringExpandedSetting.set(value);
        this.requestUpdate();
      },
      formDataExpanded: this.#formDataExpandedSetting.get(),
      setFormDataExpanded: (value) => {
        this.#formDataExpandedSetting.set(value);
        this.requestUpdate();
      },
      requestPayloadExpanded: this.#requestPayloadExpandedSetting.get(),
      setRequestPayloadExpanded: (value) => {
        this.#requestPayloadExpandedSetting.set(value);
        this.requestUpdate();
      },
      copyValue: (value) => {
        Host8.userMetrics.actionTaken(Host8.UserMetrics.Action.NetworkPanelCopyValue);
        Host8.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(value);
      },
      objectTree: this.#objectTree,
      onPayloadContextMenu: (contextMenu) => {
        if (!this.#objectTree) {
          return;
        }
        const objectTree = this.#objectTree;
        ObjectUI2.ObjectPropertiesSection.populateObjectTreeContextMenu(
          contextMenu,
          objectTree,
          {
            expandRecursively: async () => {
              await objectTree.expandRecursively(ObjectUI2.ObjectPropertiesSection.EXPANDABLE_MAX_DEPTH);
              this.requestUpdate();
            },
            collapseChildren: () => {
              this.#autoExpandCanceled = true;
              objectTree.collapseRecursively();
              this.requestUpdate();
            },
            sortPropertiesAlphabetically: () => {
              objectTree.sortPropertiesAlphabetically = !objectTree.sortPropertiesAlphabetically;
              this.requestUpdate();
            },
            onShowAllToggled: () => {
              objectTree.includeNullOrUndefinedValues = !objectTree.includeNullOrUndefinedValues;
              this.requestUpdate();
            }
          }
        );
      },
      onPayloadToggle: (expanded, recursively = false) => {
        if (!this.#objectTree) {
          return;
        }
        if (!expanded) {
          this.#autoExpandCanceled = true;
        }
        if (expanded && recursively) {
          void this.#objectTree.expandRecursively();
          return;
        }
        this.#objectTree.expanded = expanded;
      },
      binaryPayloadContentData: this.#binaryPayloadContentData,
      requestUrl: this.request?.url() ?? Platform10.DevToolsPath.EmptyUrlString,
      searchProvider: this.#hasSearchableJsonPayload() ? this : null,
      searchTarget: this.#hasSearchableJsonPayload() ? this : null,
      onOpenSearch: () => {
        this.#searchableView?.showSearchField();
      }
    };
    this.#view(input, void 0, this.element);
  }
  #hasSearchableJsonPayload() {
    return Boolean(this.#objectTree && !this.#viewJSONPayloadSource);
  }
  setSearchableView(view) {
    this.#searchableView = view instanceof UI18.SearchableView.SearchableView ? view : null;
  }
  #jumpToMatch() {
    this.#hasJumpedToMatch = true;
    if (this.#searchableView) {
      this.#search.updateSearchableView(this.#searchableView);
    }
    const currentMatch = this.#search.currentMatch();
    if (currentMatch) {
      this.#requestPayloadExpandedSetting.set(true);
      ObjectUI2.ObjectPropertiesSection.revealObjectTreeNode(currentMatch.node);
      this.requestUpdate();
    }
  }
  onSearchCanceled() {
    this.#searchGeneration++;
    this.#hasJumpedToMatch = false;
    this.#search.reset();
    if (this.#searchableView) {
      this.#search.updateSearchableView(this.#searchableView);
    }
  }
  async performSearch(searchConfig, shouldJump, jumpBackwards) {
    this.#autoExpandCanceled = true;
    this.onSearchCanceled();
    const generation = this.#searchGeneration;
    const tree2 = this.#objectTree;
    if (!tree2 || this.#viewJSONPayloadSource) {
      return;
    }
    const completed = await ObjectUI2.ObjectPropertiesSection.searchObjectTree(tree2, this.#search, searchConfig, {
      jumpBackwards,
      isCanceled: () => this.#objectTree !== tree2 || this.#searchGeneration !== generation || this.#viewJSONPayloadSource
    });
    if (!completed) {
      return;
    }
    if (shouldJump) {
      this.#jumpToMatch();
    } else if (this.#searchableView) {
      this.#search.updateSearchableView(this.#searchableView);
      this.#searchableView.updateCurrentMatchIndex(-1);
    }
  }
  jumpToNextSearchResult() {
    if (!this.#search.currentMatch()) {
      return;
    }
    if (this.#hasJumpedToMatch) {
      this.#search.next();
    }
    this.#jumpToMatch();
  }
  jumpToPreviousSearchResult() {
    if (!this.#search.currentMatch()) {
      return;
    }
    this.#search.prev();
    this.#jumpToMatch();
  }
  supportsMatchCounts() {
    return true;
  }
  supportsCaseSensitiveSearch() {
    return true;
  }
  supportsWholeWordSearch() {
    return true;
  }
  supportsRegexSearch() {
    return true;
  }
  #refreshFormData() {
    this.#refreshFormDataPromiseForTest = this.#doRefreshFormData();
  }
  async #doRefreshFormData() {
    const generation = ++this.#refreshGeneration;
    const request = this.#request;
    const formData = await request?.requestFormData() ?? void 0;
    if (this.#refreshGeneration !== generation) {
      return;
    }
    const formParameters = formData ? await request?.formParameters() ?? void 0 : void 0;
    if (this.#refreshGeneration !== generation) {
      return;
    }
    this.#formData = formData;
    this.#formParameters = formParameters;
    if (this.#objectTree && this.#objectTreeRequest === request && this.#objectTreeFormData === formData && !this.#formParameters) {
      this.requestUpdate();
      return;
    }
    if (this.#objectTree) {
      this.#objectTree.removeEventListener(
        ObjectUI2.ObjectPropertiesSection.ObjectTreeNodeBase.Events.CHILDREN_CHANGED,
        this.requestUpdate,
        this
      );
      this.#objectTree.removeEventListener(
        ObjectUI2.ObjectPropertiesSection.ObjectTreeNodeBase.Events.EXPANDED_CHANGED,
        this.requestUpdate,
        this
      );
      this.#objectTree = null;
      this.#objectTreeRequest = void 0;
      this.#objectTreeFormData = void 0;
      this.onSearchCanceled();
    }
    if (this.#formData && !this.#formParameters) {
      try {
        const parsedFormData = JSON.parse(this.#formData);
        const object = new SDK14.RemoteObject.LocalJSONObject(parsedFormData);
        const objectTree = new ObjectUI2.ObjectPropertiesSection.ObjectTree(object, {
          readOnly: true,
          propertiesMode: ObjectUI2.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
          search: this.#search
        });
        this.#objectTree = objectTree;
        this.#autoExpandCanceled = false;
        objectTree.expanded = true;
        objectTree.addEventListener(
          ObjectUI2.ObjectPropertiesSection.ObjectTreeNodeBase.Events.CHILDREN_CHANGED,
          this.requestUpdate,
          this
        );
        objectTree.addEventListener(
          ObjectUI2.ObjectPropertiesSection.ObjectTreeNodeBase.Events.EXPANDED_CHANGED,
          this.requestUpdate,
          this
        );
        await ObjectUI2.ObjectPropertiesSection.autoExpandObjectTree(objectTree, {
          isCanceled: () => this.#objectTree !== objectTree || this.#autoExpandCanceled
        });
        if (this.#refreshGeneration !== generation) {
          return;
        }
        this.#objectTreeRequest = request;
        this.#objectTreeFormData = formData;
      } catch {
      }
    }
    this.#binaryPayloadContentData = null;
    if (request && !this.#formParameters) {
      const contentData = await request.requestFormDataContentData();
      if (this.#refreshGeneration !== generation) {
        return;
      }
      if (!TextUtils5.ContentData.ContentData.isError(contentData) && !contentData.isTextContent && contentData.createdFromBase64) {
        this.#binaryPayloadContentData = contentData;
      }
    }
    this.requestUpdate();
    this.#searchableView?.refreshSearch();
  }
  static decodeParameter(value, decodeParameters) {
    if (!decodeParameters) {
      return { value, errorDecoding: false };
    }
    value = value.replace(/\+/g, " ");
    if (value.indexOf("%") >= 0) {
      try {
        return { value: decodeURIComponent(value), errorDecoding: false };
      } catch {
        return { value, errorDecoding: true };
      }
    }
    return { value, errorDecoding: false };
  }
  static formatParameter(value, className, decodeParameters) {
    const { value: decoded, errorDecoding } = _RequestPayloadView.decodeParameter(value, decodeParameters);
    const classes = classMap4({ [className]: !!className, "empty-value": decoded === "" });
    return html16`<div class=${classes}>
      ${errorDecoding ? html16`<span class=payload-decode-error>${i18nString17(UIStrings18.unableToDecodeValue)}</span>` : decoded}
    </div>`;
  }
};

// ../../front_end/panels/network/RequestPreviewView.ts
var RequestPreviewView_exports = {};
__export(RequestPreviewView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW18,
  RequestPreviewView: () => RequestPreviewView
});
import "../../ui/legacy/legacy.js";
import * as Common17 from "../../core/common/common.js";
import * as i18n39 from "../../core/i18n/i18n.js";
import * as TextUtils6 from "../../core/text_utils/text_utils.js";
import * as SourceFrame2 from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI21 from "../../ui/legacy/legacy.js";
import { Directives as Directives14, html as html19, render as render19 } from "../../ui/lit/lit.js";
import * as VisualLogging15 from "../../ui/visual_logging/visual_logging.js";

// ../../front_end/panels/network/RequestHTMLView.ts
var RequestHTMLView_exports = {};
__export(RequestHTMLView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW16,
  RequestHTMLView: () => RequestHTMLView
});
import * as UI19 from "../../ui/legacy/legacy.js";
import { html as html17, nothing as nothing13, render as render17 } from "../../ui/lit/lit.js";

// gen/front_end/panels/network/requestHTMLView.css.js
var requestHTMLView_css_default = `/*
 * Copyright 2018 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */
@scope to (devtools-widget > *) {
  .html-preview-frame {
    box-shadow: var(--drop-shadow);
    /* We always want a white background, even in dark mode */
    background: var(--ref-palette-neutral100);
    color-scheme: light;
    flex-grow: 1;
    margin: var(--sys-size-9);
  }
}

/*# sourceURL=${import.meta.resolve("./requestHTMLView.css")} */`;

// ../../front_end/panels/network/RequestHTMLView.ts
var DEFAULT_VIEW16 = (input, _output, target) => {
  render17(
    html17`
    <style>${requestHTMLView_css_default}</style>
    <div class="html request-view widget vbox">
      ${input.dataURL ? html17`
        <!-- @ts-ignore -->
        <iframe class="html-preview-frame" sandbox
          csp="default-src 'none';img-src data:;style-src 'unsafe-inline'" src=${input.dataURL}
          tabindex="-1" role="presentation"></iframe>` : nothing13}
    </div>`,
    target
  );
};
var RequestHTMLView = class _RequestHTMLView extends UI19.Widget.VBox {
  #dataURL = "";
  #view;
  constructor(element, view = DEFAULT_VIEW16) {
    super(element, { useShadowDom: true });
    this.#view = view;
  }
  static create(contentData) {
    const dataURL = contentData.asDataUrl();
    if (!dataURL) {
      return null;
    }
    const view = new _RequestHTMLView();
    view.dataURL = dataURL;
    return view;
  }
  get dataURL() {
    return this.#dataURL;
  }
  set dataURL(dataURL) {
    const safeURL = dataURL.startsWith("data:") ? dataURL : "";
    if (this.#dataURL === safeURL) {
      return;
    }
    this.#dataURL = safeURL;
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  willHide() {
    super.willHide();
    this.requestUpdate();
  }
  performUpdate() {
    this.#view({ dataURL: this.#dataURL }, void 0, this.contentElement);
  }
};

// ../../front_end/panels/network/SignedExchangeInfoView.ts
var SignedExchangeInfoView_exports = {};
__export(SignedExchangeInfoView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW17,
  SignedExchangeInfoView: () => SignedExchangeInfoView
});
import "../../ui/kit/kit.js";
import * as Common16 from "../../core/common/common.js";
import * as Host9 from "../../core/host/host.js";
import * as i18n37 from "../../core/i18n/i18n.js";
import * as UI20 from "../../ui/legacy/legacy.js";
import { Directives as Directives13, html as html18, nothing as nothing14, render as render18 } from "../../ui/lit/lit.js";

// gen/front_end/panels/network/signedExchangeInfoTree.css.js
var signedExchangeInfoTree_css_default = `/*
 * Copyright 2018 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.tree-outline {
  padding-left: 0;
}

.tree-outline > ol {
  padding-bottom: var(--sys-size-3);
  border-bottom: solid var(--sys-size-1) var(--sys-color-divider);
}

.tree-outline > .parent {
  user-select: none;
  font-weight: bold;
  color: var(--sys-color-on-surface);
  margin-top: calc(-1 * var(--sys-size-1));
  display: flex;
  align-items: center;
  height: var(--sys-size-12);
}

.tree-outline li {
  padding-left: var(--sys-size-3);
  line-height: var(--sys-size-9);
}

.tree-outline li:not(.parent) {
  display: block;
  /* Match the 4px left inset of the centered disclosure triangle. */
  margin-left: var(--sys-size-3);
}

.tree-outline li:not(.parent)::before {
  display: none;
}

.tree-outline .header-name {
  color: var(--sys-color-token-subtle);
  display: inline-block;
  margin-right: 0.25em;
  font-weight: bold;
  vertical-align: top;
  white-space: pre-wrap;
}

.tree-outline .header-separator {
  user-select: none;
}

.tree-outline .header-value {
  display: inline;
  margin-right: 1em;
  white-space: pre-wrap;
  word-break: break-all;
  margin-top: var(--sys-size-1);
}

.tree-outline .header-toggle {
  display: inline;
  margin-left: var(--sys-size-12);
  font-weight: normal;
  color: var(--sys-color-state-disabled);
}

.tree-outline .header-toggle:hover {
  color: var(--sys-color-state-hover-on-subtle);
}

.tree-outline .error-log {
  color: var(--sys-color-error);
  display: inline-block;
  margin-right: 0.25em;
  margin-left: 0.25em;
  font-weight: bold;
  vertical-align: top;
  white-space: pre-wrap;
}

.tree-outline .hex-data {
  display: block;
  word-break: normal;
  overflow-wrap: anywhere;
  margin-left: var(--sys-size-9);
}

.tree-outline .error-field {
  color: var(--sys-color-error);
}

.prompt-icon {
  margin-top: var(--sys-size-2);
}

/*# sourceURL=${import.meta.resolve("./signedExchangeInfoTree.css")} */`;

// gen/front_end/panels/network/signedExchangeInfoView.css.js
var signedExchangeInfoView_css_default = `/*
 * Copyright 2018 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope,
  .signed-exchange-info-view {
    user-select: text;
    overflow: auto;
  }

  .signed-exchange-info-tree {
    display: block;
    flex-grow: 1;
    overflow-y: auto;
    margin: 0;
  }
}

/*# sourceURL=${import.meta.resolve("./signedExchangeInfoView.css")} */`;

// ../../front_end/panels/network/SignedExchangeInfoView.ts
var { classMap: classMap5 } = Directives13;
var UIStrings19 = {
  /**
   * @description Text for errors
   */
  errors: "Errors",
  /**
   * @description Text in Signed Exchange Info View of the Network panel
   */
  signedHttpExchange: "Signed HTTP exchange",
  /**
   * @description Text for an option to learn more about something
   */
  learnmore: "Learn\xA0more",
  /**
   * @description Text in Request Headers View of the Network panel
   */
  requestUrl: "Request URL",
  /**
   * @description Text in Signed Exchange Info View of the Network panel
   */
  responseCode: "Response code",
  /**
   * @description Text in Signed Exchange Info View of the Network panel
   */
  headerIntegrityHash: "Header integrity hash",
  /**
   * @description Text in Signed Exchange Info View of the Network panel
   */
  responseHeaders: "Response headers",
  /**
   * @description Text in Signed Exchange Info View of the Network panel
   */
  signature: "Signature",
  /**
   * @description Text in Signed Exchange Info View of the Network panel
   */
  label: "Label",
  /**
   * @description Text in Signed Exchange Info View of the Network panel
   */
  certificateUrl: "Certificate URL",
  /**
   * @description Text to view a security certificate
   */
  viewCertificate: "View certificate",
  /**
   * @description Text in Signed Exchange Info View of the Network panel
   */
  integrity: "Integrity",
  /**
   * @description Text in Signed Exchange Info View of the Network panel
   */
  certificateSha: "Certificate SHA256",
  /**
   * @description Text in Signed Exchange Info View of the Network panel
   */
  validityUrl: "Validity URL",
  /**
   * @description Text in Signed Exchange Info View of the Network panel
   */
  date: "Date",
  /**
   * @description Text in Signed Exchange Info View of the Network panel
   */
  expires: "Expires",
  /**
   * @description Text for a security certificate
   */
  certificate: "Certificate",
  /**
   * @description Text that refers to the subject of a security certificate
   */
  subject: "Subject",
  /**
   * @description Text to show since when an item is valid
   */
  validFrom: "Valid from",
  /**
   * @description Text to indicate the expiry date
   */
  validUntil: "Valid until",
  /**
   * @description Text for the issuer of an item
   */
  issuer: "Issuer"
};
var str_19 = i18n37.i18n.registerUIStrings("panels/network/SignedExchangeInfoView.ts", UIStrings19);
var i18nString18 = i18n37.i18n.getLocalizedString.bind(void 0, str_19);
var DEFAULT_VIEW17 = (input, _output, target) => {
  if (!input) {
    render18(nothing14, target);
    return;
  }
  const { formatHeader, formatHeaderForHexData } = SignedExchangeInfoView;
  const renderLeaf = (content) => html18`<li role="treeitem" selectable="false">${content}</li>`;
  const renderCategory2 = (title, children) => html18`
    <li role="treeitem" toggle-on-click open selectable="false">
      ${title}
      <ul role="group">${children}</ul>
    </li>`;
  render18(
    html18`
        <style>${signedExchangeInfoView_css_default}</style>
        <devtools-tree dense class="signed-exchange-info-tree" .template=${html18`
          <style>${signedExchangeInfoTree_css_default}</style>
          <ul role="tree">
            ${input.errors.length ? renderCategory2(
      i18nString18(UIStrings19.errors),
      input.errors.map((errorMessage) => renderLeaf(html18`
                  <devtools-icon name="cross-circle-filled" class="prompt-icon small"></devtools-icon><div
                      class="error-log">${errorMessage}</div>`))
    ) : nothing14}
            ${renderCategory2(
      html18`<div class="header-name">${i18nString18(UIStrings19.signedHttpExchange)}</div><devtools-link
                    href="https://github.com/WICG/webpackage"
                    class="header-toggle devtools-link"
                    jslogcontext="learn-more">${i18nString18(UIStrings19.learnmore)}</devtools-link>`,
      input.header ? html18`
                  ${renderLeaf(html18`${formatHeader(i18nString18(UIStrings19.requestUrl), input.header.requestUrl)}${input.header.hasRedirectDestination ? html18`<devtools-link
                          class="header-toggle devtools-link"
                          jslogcontext="redirect-destination-request"
                          @click=${input.onViewRequest}>${i18n37.i18n.lockedString("View request")}</devtools-link>` : nothing14}`)}
                  ${renderLeaf(formatHeader(i18nString18(UIStrings19.responseCode), input.header.responseCode))}
                  ${renderLeaf(formatHeader(i18nString18(UIStrings19.headerIntegrityHash), input.header.headerIntegrity))}
                  <li role="treeitem" open selectable="false">
                    ${formatHeader(i18nString18(UIStrings19.responseHeaders), "")}
                    ${input.header.responseHeaders.length ? html18`
                      <ul role="group">
                        ${input.header.responseHeaders.map((header) => renderLeaf(formatHeader(header.name, header.value)))}
                      </ul>
                    ` : nothing14}
                  </li>
                ` : nothing14
    )}
            ${(input.header?.signatures ?? []).map((signature) => renderCategory2(
      i18nString18(UIStrings19.signature),
      html18`
                  ${renderLeaf(formatHeader(i18nString18(UIStrings19.label), signature.label))}
                  ${renderLeaf(formatHeaderForHexData(i18nString18(UIStrings19.signature), signature.signature, signature.hasSignatureError))}
                  ${signature.certUrl ? renderLeaf(html18`
                    ${formatHeader(i18nString18(UIStrings19.certificateUrl), signature.certUrl, signature.hasCertUrlError)}${signature.certificates ? html18`<devtools-link
                          class="devtools-link header-toggle"
                          jslogcontext="view-certificate"
                          @click=${() => input.onViewCertificate(signature.certificates ?? [])}>${i18nString18(UIStrings19.viewCertificate)}</devtools-link>` : nothing14}`) : nothing14}
                  ${renderLeaf(formatHeader(i18nString18(UIStrings19.integrity), signature.integrity, signature.hasIntegrityError))}
                  ${signature.certSha256 ? renderLeaf(formatHeaderForHexData(
        i18nString18(UIStrings19.certificateSha),
        signature.certSha256,
        signature.hasCertSha256Error
      )) : nothing14}
                  ${renderLeaf(formatHeader(i18nString18(UIStrings19.validityUrl), signature.validityUrl, signature.hasValidityUrlError))}
                  ${renderLeaf(formatHeader(i18nString18(UIStrings19.date), signature.date, signature.hasTimestampsError))}
                  ${renderLeaf(formatHeader(i18nString18(UIStrings19.expires), signature.expires, signature.hasTimestampsError))}
                `
    ))}
            ${input.securityDetails ? renderCategory2(
      i18nString18(UIStrings19.certificate),
      html18`
                  ${renderLeaf(formatHeader(i18nString18(UIStrings19.subject), input.securityDetails.subjectName))}
                  ${renderLeaf(formatHeader(i18nString18(UIStrings19.validFrom), input.securityDetails.validFrom))}
                  ${renderLeaf(formatHeader(i18nString18(UIStrings19.validUntil), input.securityDetails.validUntil))}
                  ${renderLeaf(formatHeader(i18nString18(UIStrings19.issuer), input.securityDetails.issuer))}
                `
    ) : nothing14}
          </ul>
        `}></devtools-tree>
      `,
    target,
    { container: { classes: ["signed-exchange-info-view"] } }
  );
};
var SignedExchangeInfoView = class extends UI20.Widget.VBox {
  #request;
  #view;
  constructor(requestOrElement, elementOrView, view = DEFAULT_VIEW17) {
    super(
      requestOrElement instanceof HTMLElement ? requestOrElement : elementOrView instanceof HTMLElement ? elementOrView : void 0
    );
    this.#view = typeof elementOrView === "function" ? elementOrView : view;
    if (requestOrElement && !(requestOrElement instanceof HTMLElement)) {
      this.#request = requestOrElement;
    }
  }
  get request() {
    return this.#request;
  }
  set request(request) {
    if (this.#request === request) {
      return;
    }
    this.#request = request;
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  performUpdate() {
    const signedExchangeInfo = this.#request?.signedExchangeInfo();
    if (!this.#request || !signedExchangeInfo) {
      this.#view(null, void 0, this.contentElement);
      return;
    }
    const request = this.#request;
    const errorFieldSetMap = /* @__PURE__ */ new Map();
    const errors = [];
    for (const error of signedExchangeInfo.errors ?? []) {
      errors.push(error.message);
      if (error.errorField) {
        const errorFieldSet = errorFieldSetMap.get(error.signatureIndex) ?? /* @__PURE__ */ new Set();
        errorFieldSet.add(error.errorField);
        errorFieldSetMap.set(error.signatureIndex, errorFieldSet);
      }
    }
    const headerInfo = signedExchangeInfo.header ? {
      requestUrl: signedExchangeInfo.header.requestUrl,
      hasRedirectDestination: Boolean(request.redirectDestination()),
      responseCode: String(signedExchangeInfo.header.responseCode),
      headerIntegrity: signedExchangeInfo.header.headerIntegrity,
      responseHeaders: Object.entries(signedExchangeInfo.header.responseHeaders).map(([name, value]) => ({ name, value })),
      signatures: signedExchangeInfo.header.signatures.map((signature, i) => {
        const errorFieldSet = errorFieldSetMap.get(i) ?? /* @__PURE__ */ new Set();
        return {
          label: signature.label,
          signature: signature.signature,
          hasSignatureError: errorFieldSet.has(Network.SignedExchangeErrorField.SignatureSig),
          certUrl: signature.certUrl,
          hasCertUrlError: errorFieldSet.has(Network.SignedExchangeErrorField.SignatureCertUrl),
          certificates: signature.certificates,
          integrity: signature.integrity,
          hasIntegrityError: errorFieldSet.has(Network.SignedExchangeErrorField.SignatureIntegrity),
          certSha256: signature.certSha256,
          hasCertSha256Error: errorFieldSet.has(Network.SignedExchangeErrorField.SignatureCertSha256),
          validityUrl: signature.validityUrl,
          hasValidityUrlError: errorFieldSet.has(Network.SignedExchangeErrorField.SignatureValidityUrl),
          date: new Date(1e3 * signature.date).toUTCString(),
          expires: new Date(1e3 * signature.expires).toUTCString(),
          hasTimestampsError: errorFieldSet.has(Network.SignedExchangeErrorField.SignatureTimestamps)
        };
      })
    } : null;
    const securityDetails = signedExchangeInfo.securityDetails ? {
      subjectName: signedExchangeInfo.securityDetails.subjectName,
      validFrom: new Date(1e3 * signedExchangeInfo.securityDetails.validFrom).toUTCString(),
      validUntil: new Date(1e3 * signedExchangeInfo.securityDetails.validTo).toUTCString(),
      issuer: signedExchangeInfo.securityDetails.issuer
    } : null;
    this.#view(
      {
        errors,
        header: headerInfo,
        securityDetails,
        onViewRequest: () => {
          const redirectDestination = request.redirectDestination();
          if (redirectDestination) {
            void Common16.Revealer.reveal(redirectDestination);
          }
        },
        onViewCertificate: (certificates) => Host9.InspectorFrontendHost.InspectorFrontendHostInstance.showCertificateViewer(certificates)
      },
      void 0,
      this.contentElement
    );
  }
  static formatHeader(name, value, highlighted) {
    return html18`<div class=${classMap5({ "header-name": true, "error-field": Boolean(highlighted) })}>${name}: </div><span
        class="header-separator"></span><div
        class=${classMap5({ "header-value": true, "source-code": true, "error-field": Boolean(highlighted) })}>${value}</div>`;
  }
  static formatHeaderForHexData(name, value, highlighted) {
    return html18`<div class=${classMap5({ "header-name": true, "error-field": Boolean(highlighted) })}>${name}: </div><span
        class="header-separator"></span><div
        class=${classMap5({ "header-value": true, "source-code": true, "hex-data": true, "error-field": Boolean(highlighted) })}>${value.replace(/(.{2})/g, "$1 ")}</div>`;
  }
};

// ../../front_end/panels/network/RequestPreviewView.ts
var { widget: widget8 } = UI21.Widget;
var { repeat: repeat4 } = Directives14;
var UIStrings20 = {
  /**
   * @description Text in Request Preview View of the Network panel
   */
  failedToLoadResponseData: "Failed to load response data",
  /**
   * @description Text in Request Preview View of the Network panel
   */
  previewNotAvailable: "Preview not available",
  /**
   * @description Text shown in the empty widget when there is no content to
   * preview in the Request Preview View of the Network panel.
   */
  nothingToPreview: "Nothing to preview"
};
var str_20 = i18n39.i18n.registerUIStrings("panels/network/RequestPreviewView.ts", UIStrings20);
var i18nString19 = i18n39.i18n.getLocalizedString.bind(void 0, str_20);
var DEFAULT_VIEW18 = (input, _output, target) => {
  let previewTemplate;
  if (input.hasSignedExchange) {
    previewTemplate = html19`${widget8(SignedExchangeInfoView, { request: input.request })}`;
  } else if (input.error !== null) {
    previewTemplate = html19`${widget8(UI21.EmptyWidget.EmptyWidget, {
      header: i18nString19(UIStrings20.failedToLoadResponseData),
      text: input.error
    })}`;
  } else if (input.parsedJSON) {
    previewTemplate = html19`${widget8(SourceFrame2.JSONView.SearchableJsonView, { parsedJSON: input.parsedJSON })}`;
  } else if (input.htmlDataURL) {
    previewTemplate = html19`${widget8(RequestHTMLView, { dataURL: input.htmlDataURL })}`;
  } else if (input.resourceType === Common17.ResourceType.resourceTypes.Image) {
    previewTemplate = html19`${widget8(
      (element) => new SourceFrame2.ImageView.ImageView(input.mimeType, input.request, element),
      { showToolbar: true }
    )}`;
  } else if (input.resourceType === Common17.ResourceType.resourceTypes.Font) {
    previewTemplate = html19`${widget8(
      (element) => new SourceFrame2.FontView.FontView(input.mimeType, input.request, element),
      { showToolbar: true }
    )}`;
  } else if (!input.isTextContent) {
    previewTemplate = html19`${widget8(UI21.EmptyWidget.EmptyWidget, {
      header: i18nString19(UIStrings20.previewNotAvailable),
      text: ""
    })}`;
  } else if (!input.hasTextContent) {
    previewTemplate = html19`${widget8(UI21.EmptyWidget.EmptyWidget, {
      header: i18nString19(UIStrings20.nothingToPreview),
      text: ""
    })}`;
  } else if (input.parsedXML) {
    const parsedXML = input.parsedXML;
    previewTemplate = html19`${widget8((element) => SourceFrame2.XMLView.XMLView.createSearchableView(parsedXML, element))}`;
  } else {
    previewTemplate = html19`${widget8(
      (element) => new SourceFrame2.ResourceSourceFrame.SearchableContainer(
        input.request,
        input.highlighterType,
        element
      )
    )}`;
  }
  render19(
    html19`${repeat4([input.request], (request) => request, () => previewTemplate)}`,
    target,
    {
      container: {
        attributes: {
          jslog: `${VisualLogging15.pane("preview").track({ resize: true })}`
        }
      }
    }
  );
};
var RequestPreviewView = class extends UI21.Widget.VBox {
  #request;
  #view;
  #error = null;
  #htmlDataURL = null;
  #parsedJSON = null;
  #parsedXML = null;
  #isTextContent = false;
  #hasTextContent = false;
  constructor(request, view = DEFAULT_VIEW18) {
    super(request instanceof HTMLElement ? request : void 0);
    this.#view = view;
    if (request && !(request instanceof HTMLElement)) {
      this.#request = request;
    }
  }
  get request() {
    return this.#request;
  }
  set request(request) {
    if (this.#request === request) {
      return;
    }
    this.#request = request;
    this.#resetState();
    this.requestUpdate();
  }
  // Used by layout test
  // http/tests/devtools/network/network-choose-preview-view.js
  get contentViewPromise() {
    return this.updateComplete.then(() => this.children().at(-1) ?? null);
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  async performUpdate() {
    if (!this.#request) {
      return;
    }
    const request = this.#request;
    await this.#loadPreviewData(request);
    if (this.#request !== request) {
      return;
    }
    let resourceType = Common17.ResourceType.ResourceType.fromMimeType(request.mimeType);
    if (resourceType === Common17.ResourceType.resourceTypes.Other) {
      resourceType = request.contentType();
    }
    const highlighterType = request.mimeType.replace(/;.*/, "") || request.contentType().canonicalMimeType();
    this.#view(
      {
        request,
        resourceType,
        mimeType: request.mimeType,
        highlighterType,
        hasSignedExchange: Boolean(request.signedExchangeInfo()),
        error: this.#error,
        htmlDataURL: this.#htmlDataURL,
        parsedJSON: this.#parsedJSON,
        parsedXML: this.#parsedXML,
        isTextContent: this.#isTextContent,
        hasTextContent: this.#hasTextContent
      },
      void 0,
      this.contentElement
    );
  }
  #resetState() {
    this.#error = null;
    this.#htmlDataURL = null;
    this.#parsedJSON = null;
    this.#parsedXML = null;
    this.#isTextContent = false;
    this.#hasTextContent = false;
  }
  async #loadPreviewData(request) {
    this.#resetState();
    if (request.signedExchangeInfo()) {
      return;
    }
    const contentData = await request.requestContentData();
    if (this.#request !== request) {
      return;
    }
    if (TextUtils6.ContentData.ContentData.isError(contentData)) {
      this.#error = contentData.error;
      return;
    }
    const allowlist = /* @__PURE__ */ new Set(["text/html", "text/plain", "application/xhtml+xml"]);
    if (allowlist.has(request.mimeType)) {
      const parsedJSON = await SourceFrame2.JSONView.JSONView.parseJSON(contentData.text);
      if (this.#request !== request) {
        return;
      }
      if (parsedJSON && typeof parsedJSON.data === "object") {
        this.#parsedJSON = parsedJSON;
        return;
      }
      const dataURL = contentData.asDataUrl();
      if (dataURL) {
        this.#htmlDataURL = dataURL;
        return;
      }
    }
    this.#isTextContent = contentData.isTextContent;
    this.#hasTextContent = Boolean(contentData.isTextContent && contentData.text);
    if (this.#hasTextContent) {
      this.#parsedXML = SourceFrame2.XMLView.XMLView.parseXML(contentData.text, contentData.mimeType);
      if (!this.#parsedXML) {
        const parsedJSON = await SourceFrame2.JSONView.JSONView.parseJSON(contentData.text);
        if (this.#request !== request) {
          return;
        }
        if (parsedJSON && typeof parsedJSON.data === "object") {
          this.#parsedJSON = parsedJSON;
        }
      }
    }
  }
};

// ../../front_end/panels/network/RequestResponseView.ts
var RequestResponseView_exports = {};
__export(RequestResponseView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW19,
  RequestResponseView: () => RequestResponseView
});
import * as Common18 from "../../core/common/common.js";
import * as Host10 from "../../core/host/host.js";
import * as i18n41 from "../../core/i18n/i18n.js";
import * as TextUtils7 from "../../core/text_utils/text_utils.js";
import * as SourceFrame3 from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI22 from "../../ui/legacy/legacy.js";
import * as Lit4 from "../../ui/lit/lit.js";
import * as VisualLogging16 from "../../ui/visual_logging/visual_logging.js";
var { html: html20, render: render20 } = Lit4;
var UIStrings21 = {
  /**
   * @description Text in Request Response View of the Network panel if no preview can be shown
   */
  noPreview: "Nothing to preview",
  /**
   * @description Text in Request Response View of the Network panel
   */
  thisRequestHasNoResponseData: "This request has no response data available",
  /**
   * @description Text in Request Preview View of the Network panel
   */
  failedToLoadResponseData: "Failed to load response data"
};
var str_21 = i18n41.i18n.registerUIStrings("panels/network/RequestResponseView.ts", UIStrings21);
var i18nString20 = i18n41.i18n.getLocalizedString.bind(void 0, str_21);
var { widgetRef: widgetRef2, widget: widget9 } = UI22.Widget;
var DEFAULT_VIEW19 = (input, output, target) => {
  let widgetTemplate;
  if (TextUtils7.StreamingContentData.isError(input.contentData)) {
    widgetTemplate = html20`${widget9((element) => new UI22.EmptyWidget.EmptyWidget(
      i18nString20(UIStrings21.failedToLoadResponseData),
      input.contentData.error,
      element
    ))}`;
  } else if (input.request.statusCode === 204 || input.request.failed) {
    widgetTemplate = html20`${widget9((element) => new UI22.EmptyWidget.EmptyWidget(
      i18nString20(UIStrings21.noPreview),
      i18nString20(UIStrings21.thisRequestHasNoResponseData),
      element
    ))}`;
  } else if (input.renderAsText) {
    widgetTemplate = html20`<devtools-widget ${widget9((element) => new SourceFrame3.ResourceSourceFrame.SearchableContainer(
      input.request,
      input.mimeType,
      element
    ))}
                    ${widgetRef2(SourceFrame3.ResourceSourceFrame.SearchableContainer, (widget11) => {
      output.revealPosition = widget11.revealPosition.bind(widget11);
    })}></devtools-widget>`;
  } else {
    widgetTemplate = html20`${widget9((element) => new BinaryResourceView(
      input.contentData,
      input.request.url(),
      input.request.resourceType(),
      element
    ))}`;
  }
  render20(widgetTemplate, target, {
    container: {
      attributes: {
        jslog: `${VisualLogging16.pane("response").track({ resize: true })}`
      }
    }
  });
};
var RequestResponseView = class extends UI22.Widget.VBox {
  #request;
  #view;
  #revealPosition;
  constructor(request, view = DEFAULT_VIEW19) {
    super(request instanceof HTMLElement ? request : void 0);
    if (request && !(request instanceof HTMLElement)) {
      this.#request = request;
    }
    this.#view = view;
  }
  get request() {
    return this.#request;
  }
  set request(request) {
    if (this.#request === request) {
      return;
    }
    this.#request = request;
    if (this.isShowing()) {
      this.requestUpdate();
    }
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  async performUpdate() {
    if (!this.request) {
      return;
    }
    const contentData = await this.request.requestStreamingContent();
    let renderAsText = false;
    const mimeType = this.getMimeTypeForDisplay();
    if (!TextUtils7.StreamingContentData.isError(contentData)) {
      const isWasm = contentData.mimeType === "application/wasm";
      renderAsText = contentData.isTextContent || isWasm;
      const isMinified = isWasm || !contentData.isTextContent ? false : TextUtils7.TextUtils.isMinified(contentData.content().text);
      const mediaType = Common18.ResourceType.ResourceType.mediaTypeForMetrics(
        mimeType,
        this.request.resourceType().isFromSourceMap(),
        isMinified,
        false,
        false
      );
      Host10.userMetrics.networkPanelResponsePreviewOpened(mediaType);
    }
    const viewInput = { request: this.request, contentData, mimeType, renderAsText };
    const that = this;
    const viewOutput = {
      set revealPosition(reveal) {
        that.#revealPosition = reveal;
      }
    };
    this.#view(viewInput, viewOutput, this.contentElement);
  }
  getMimeTypeForDisplay() {
    if (Common18.ResourceType.ResourceType.simplifyContentType(this.request.mimeType) === "application/json") {
      return this.request.mimeType;
    }
    return this.request.resourceType().canonicalMimeType() || this.request.mimeType;
  }
  async revealPosition(position) {
    this.requestUpdate();
    await this.updateComplete;
    await this.#revealPosition?.(position);
  }
};

// ../../front_end/panels/network/ResourceDirectSocketChunkView.ts
var ResourceDirectSocketChunkView_exports = {};
__export(ResourceDirectSocketChunkView_exports, {
  ResourceDirectSocketChunkView: () => ResourceDirectSocketChunkView
});
import * as Common20 from "../../core/common/common.js";
import * as i18n45 from "../../core/i18n/i18n.js";
import * as Platform12 from "../../core/platform/platform.js";
import * as SDK15 from "../../core/sdk/sdk.js";
import * as TextUtils10 from "../../core/text_utils/text_utils.js";
import * as DataGrid8 from "../../ui/legacy/components/data_grid/data_grid.js";
import * as Lit6 from "../../ui/lit/lit.js";
import * as VisualLogging18 from "../../ui/visual_logging/visual_logging.js";

// ../../front_end/panels/network/ResourceChunkView.ts
import * as Common19 from "../../core/common/common.js";
import * as Host11 from "../../core/host/host.js";
import * as i18n43 from "../../core/i18n/i18n.js";
import * as Platform11 from "../../core/platform/platform.js";
import * as TextUtils9 from "../../core/text_utils/text_utils.js";
import * as Buttons10 from "../../ui/components/buttons/buttons.js";
import * as DataGrid6 from "../../ui/legacy/components/data_grid/data_grid.js";
import * as SourceFrame4 from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI23 from "../../ui/legacy/legacy.js";
import * as Lit5 from "../../ui/lit/lit.js";
import * as VisualLogging17 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/network/resourceChunkView.css.js
var resourceChunkView_css_default = `/*
 * Copyright 2014 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope {
    overflow: auto;
    height: 100%;
  }

  .resource-chunk-view {
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    user-select: text;
  }

  devtools-split-view {
    flex: auto;
    height: 100%;
  }

  .data-grid .data-container table.data {
    tr.data-grid-data-grid-node {
      td.resource-chunk-view-td {
        border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
      }

      &.resource-chunk-view-row-send td:first-child::before {
        content: "\\2B06";
        color: var(--sys-color-tertiary);
        padding-right: var(--sys-size-3);
      }

      &.resource-chunk-view-row-receive td:first-child::before {
        content: "\\2B07";
        color: var(--sys-color-error);
        padding-right: var(--sys-size-3);
      }

      &.resource-chunk-view-row-send {
        background-color: color-mix(in srgb, var(--sys-color-tertiary-container), transparent 50%);
      }

      &.resource-chunk-view-row-error {
        background-color: var(--sys-color-surface-error);
        color: var(--sys-color-on-surface-error);
      }
    }
  }
}

/*# sourceURL=${import.meta.resolve("./resourceChunkView.css")} */`;

// ../../front_end/panels/network/ResourceChunkView.ts
var { html: html21, render: render21, Directives: { ifDefined: ifDefined5 } } = Lit5;
var UIStrings22 = {
  /**
   * @description Text in Event Source Messages View of the Network panel
   */
  data: "Data",
  /**
   * @description Text in Messages View of the Network panel
   */
  length: "Length",
  /**
   * @description Text that refers to the time
   */
  time: "Time",
  /**
   * @description Text to clear everything
   */
  clearAll: "Clear all",
  /**
   * @description Text to filter result items
   */
  filter: "Filter",
  /**
   * @description Text in Messages View of the Network panel that shows if no message is selected for viewing its content
   */
  noMessageSelected: "No message selected",
  /**
   * @description Text in Messages View of the Network panel
   */
  selectMessageToBrowseItsContent: "Select message to browse its content",
  /**
   * @description Text in Messages View of the Network panel
   */
  copyMessageD: "Copy message\u2026",
  /**
   * @description A context menu item in the Messages View of the Network panel
   */
  copyMessage: "Copy message",
  /**
   * @description Text for everything
   */
  all: "All",
  /**
   * @description Text in Messages View of the Network panel
   */
  send: "Send",
  /**
   * @description Text in Messages View of the Network panel
   */
  receive: "Receive"
};
var str_22 = i18n43.i18n.registerUIStrings("panels/network/ResourceChunkView.ts", UIStrings22);
var i18nString21 = i18n43.i18n.getLocalizedString.bind(void 0, str_22);
var i18nLazyString3 = i18n43.i18n.getLazilyComputedLocalizedString.bind(void 0, str_22);
function defaultHeaderTemplate() {
  return html21`
    <tr>
      <th id="data" weight="88">${i18nString21(UIStrings22.data)}</th>
      <th id="length" align="right" weight="5">${i18nString21(UIStrings22.length)}</th>
      <th id="time" sortable sort="ascending" weight="7">${i18nString21(UIStrings22.time)}</th>
    </tr>`;
}
var DEFAULT_VIEW20 = (input, _output, target) => {
  render21(
    html21`
      <style>${resourceChunkView_css_default}</style>
      <div class="resource-chunk-view vbox">
        <devtools-toolbar class="resource-chunk-view-toolbar" jslog=${VisualLogging17.toolbar()}>
          <devtools-button
              .data=${{
      variant: Buttons10.Button.Variant.TOOLBAR,
      iconName: "clear",
      title: i18nString21(UIStrings22.clearAll),
      jslogContext: "network.clear-all"
    }}
              aria-label=${i18nString21(UIStrings22.clearAll)}
              @click=${input.onClear}>
          </devtools-button>
          <select
              class="chrome-select"
              aria-label=${i18nString21(UIStrings22.filter)}
              @change=${input.onFilterTypeChange}>
            ${FILTER_TYPES.map((item4) => html21`
              <option
                  value=${item4.name}
                  .selected=${input.selectedFilterType === item4.name}
                  jslog=${VisualLogging17.item(item4.name).track({ click: true })}
                  aria-label=${item4.label()}>
                ${item4.label()}
              </option>
            `)}
          </select>
          <devtools-toolbar-input type="filter"
              placeholder=${input.filterUsingRegexHint}
              .value=${input.filterText}
              @change=${input.onFilterTextChange}
              style="flex-grow: 0.4">
          </devtools-toolbar-input>
        </devtools-toolbar>
        <devtools-split-view direction="row" sidebar-position="second"
            name=${input.splitWidgetSettingKey}>
          <div slot="main" class="vbox flex-auto">
            <devtools-data-grid autoscroll name=${input.dataGridDisplayName} striped autofocus
                resize="last"
                @deselect=${input.onDeselect}
                .template=${html21`
                  <style>${resourceChunkView_css_default}</style>
                  <table>
                    ${input.headerTemplate}
                    ${Lit5.Directives.repeat(input.rows, (row) => row.chunk, (row) => html21`
                      <tr class=${ifDefined5(row.cssClass)}
                          ?selected=${row.selected}
                          data-index=${row.index}
                          @select=${input.onSelect}
                          @contextmenu=${(e) => {
      if (e instanceof CustomEvent && e.detail) {
        input.onContextMenu(row.item, e.detail);
      }
    }}>
                        ${input.columns.map((col) => {
      if (col.id === "time") {
        return html21`
                              <td class="resource-chunk-view-td" title=${row.timeTooltip}
                                  data-value=${row.item.getTime()}>
                                ${row.timeText}
                              </td>`;
      }
      const value = row.item.data[col.id] ?? "";
      return html21`
                            <td class="resource-chunk-view-td"
                                data-value=${ifDefined5(typeof value === "string" ? value : void 0)}>
                              ${value}
                            </td>`;
    })}
                      </tr>
                    `)}
                  </table>
                `}>
            </devtools-data-grid>
          </div>
          <div slot="sidebar" class="vbox flex-auto" jslog=${VisualLogging17.pane("preview").track({ resize: true })}>
            ${input.sidebarWidget ? html21`
              <devtools-widget class="vbox flex-auto">
                ${input.sidebarWidget.element}
              </devtools-widget>` : html21`
              <devtools-widget
                  ${UI23.Widget.widget(UI23.EmptyWidget.EmptyWidget, {
      header: i18nString21(UIStrings22.noMessageSelected),
      text: i18nString21(UIStrings22.selectMessageToBrowseItsContent)
    })}>
              </devtools-widget>
            `}
          </div>
        </devtools-split-view>
      </div>`,
    target
  );
};
var ResourceChunkView = class extends UI23.Widget.VBox {
  #view;
  filterType = null;
  #filterText = "";
  filterRegex = null;
  #selectedChunk = null;
  #currentSelectedNode;
  #request;
  #messageFilterSetting;
  #sidebarWidget = null;
  #splitWidgetSettingKey;
  #dataGridDisplayName;
  #filterUsingRegexHint;
  get headerTemplate() {
    return defaultHeaderTemplate();
  }
  constructor(request, messageFilterSettingKey, splitWidgetSettingKey, dataGridDisplayName, filterUsingRegexHint, opts, view = DEFAULT_VIEW20) {
    super(request instanceof HTMLElement ? request : void 0, opts);
    this.#view = view;
    this.#messageFilterSetting = Common19.Settings.Settings.instance().createSetting(messageFilterSettingKey, "");
    this.#splitWidgetSettingKey = splitWidgetSettingKey;
    this.#dataGridDisplayName = dataGridDisplayName;
    this.#filterUsingRegexHint = filterUsingRegexHint;
    if (request && !(request instanceof HTMLElement)) {
      this.#request = request;
    }
    const initialFilter = this.#messageFilterSetting.get();
    if (initialFilter) {
      this.#applyFilter(initialFilter);
    }
  }
  get request() {
    return this.#request;
  }
  set request(request) {
    if (this.#request === request) {
      return;
    }
    this.#request = request;
    if (this.isShowing()) {
      this.requestUpdate();
    }
  }
  #onRowContextMenu(contextMenu, node) {
    const binaryView = node.binaryView();
    if (binaryView) {
      binaryView.addCopyToContextMenu(contextMenu, i18nString21(UIStrings22.copyMessageD));
    } else {
      contextMenu.clipboardSection().appendItem(
        i18nString21(UIStrings22.copyMessage),
        Host11.InspectorFrontendHost.InspectorFrontendHostInstance.copyText.bind(
          Host11.InspectorFrontendHost.InspectorFrontendHostInstance,
          node.dataText()
        ),
        { jslogContext: "copy" }
      );
    }
    contextMenu.footerSection().appendItem(
      i18nString21(UIStrings22.clearAll),
      this.#clearChunks.bind(this),
      { jslogContext: "clear-all" }
    );
  }
  getColumns() {
    return [
      { id: "data", title: i18nString21(UIStrings22.data), sortable: false, weight: 88 },
      {
        id: "length",
        title: i18nString21(UIStrings22.length),
        sortable: false,
        align: DataGrid6.DataGrid.Align.RIGHT,
        weight: 5
      },
      { id: "time", title: i18nString21(UIStrings22.time), sortable: true, weight: 7 }
    ];
  }
  chunkAdded(chunk) {
    if (!this.chunkFilter(chunk)) {
      return;
    }
    this.requestUpdate();
  }
  #clearChunks() {
    clearChunkOffsets.set(this.request, this.getRequestChunks().length);
    this.requestUpdate();
  }
  #onFilterTypeChanged(event) {
    const select = event.target;
    this.filterType = select.value === "all" ? null : select.value;
    this.requestUpdate();
  }
  #onFilterTextChanged(event) {
    const target = event.target;
    const text = target.value;
    this.#messageFilterSetting.set(text);
    this.#applyFilter(text);
  }
  #applyFilter(text) {
    this.#filterText = text;
    if (text) {
      try {
        this.filterRegex = new RegExp(text, "i");
      } catch {
        this.filterRegex = new RegExp(Platform11.StringUtilities.escapeForRegExp(text), "i");
      }
    } else {
      this.filterRegex = null;
    }
    this.requestUpdate();
  }
  async #onChunkSelected(chunk, item4) {
    if (this.#selectedChunk === chunk && this.#currentSelectedNode === item4 && this.#sidebarWidget) {
      return;
    }
    this.#selectedChunk = chunk;
    this.#currentSelectedNode = item4;
    await this.updateSidebar();
  }
  #onChunkDeselected() {
    if (this.#selectedChunk === null && this.#currentSelectedNode === null && this.#sidebarWidget === null) {
      return;
    }
    this.#selectedChunk = null;
    this.#currentSelectedNode = null;
    void this.updateSidebar();
  }
  async updateSidebar() {
    const selectedNode = this.#currentSelectedNode;
    if (!selectedNode) {
      this.#sidebarWidget = null;
      this.requestUpdate();
      return;
    }
    const binaryView = selectedNode.binaryView();
    if (binaryView) {
      this.#sidebarWidget = binaryView;
      this.requestUpdate();
      return;
    }
    const content = selectedNode.dataText();
    const jsonView = await SourceFrame4.JSONView.JSONView.createView(content);
    if (this.#currentSelectedNode !== selectedNode) {
      return;
    }
    if (jsonView) {
      this.#sidebarWidget = jsonView;
      this.requestUpdate();
      return;
    }
    this.#sidebarWidget = new SourceFrame4.ResourceSourceFrame.ResourceSourceFrame(
      TextUtils9.StaticContentProvider.StaticContentProvider.fromString(
        this.request.url(),
        this.request.resourceType(),
        content
      ),
      ""
    );
    this.requestUpdate();
  }
  performUpdate() {
    if (this.isHidden() || !this.#request) {
      return;
    }
    let chunks = this.getRequestChunks();
    const offset = clearChunkOffsets.get(this.request) || 0;
    chunks = chunks.slice(offset).filter(this.chunkFilter.bind(this));
    const rows = chunks.map((chunk, index) => {
      const item4 = this.createGridItem(chunk);
      const time = new Date(item4.getTime() * 1e3);
      const timeText = ("0" + time.getHours()).slice(-2) + ":" + ("0" + time.getMinutes()).slice(-2) + ":" + ("0" + time.getSeconds()).slice(-2) + "." + ("00" + time.getMilliseconds()).slice(-3);
      return {
        chunk,
        item: item4,
        selected: chunk === this.#selectedChunk,
        cssClass: item4.cssClass,
        index,
        timeTooltip: time.toLocaleString(),
        timeText
      };
    });
    const input = {
      onClear: this.#clearChunks.bind(this),
      selectedFilterType: this.filterType ?? "all",
      onFilterTypeChange: this.#onFilterTypeChanged.bind(this),
      filterUsingRegexHint: this.#filterUsingRegexHint,
      filterText: this.#filterText,
      onFilterTextChange: this.#onFilterTextChanged.bind(this),
      splitWidgetSettingKey: this.#splitWidgetSettingKey,
      dataGridDisplayName: this.#dataGridDisplayName,
      columns: this.getColumns(),
      headerTemplate: this.headerTemplate,
      rows,
      onSelect: (e) => {
        const target = e.target;
        const index = target?.dataset.index;
        if (index !== void 0) {
          const row = rows[Number(index)];
          if (row) {
            void this.#onChunkSelected(row.chunk, row.item);
          }
        }
      },
      onDeselect: this.#onChunkDeselected.bind(this),
      onContextMenu: (item4, menu) => {
        this.#onRowContextMenu(menu, item4);
      },
      sidebarWidget: this.#sidebarWidget
    };
    this.#view(input, void 0, this.contentElement);
  }
  getSplitWidgetForTest() {
    return this.#sidebarWidget;
  }
};
var FILTER_TYPES = [
  { name: "all", label: i18nLazyString3(UIStrings22.all), jslogContext: "all" },
  { name: "send", label: i18nLazyString3(UIStrings22.send), jslogContext: "send" },
  { name: "receive", label: i18nLazyString3(UIStrings22.receive), jslogContext: "receive" }
];
var DataGridItem = class {
};
var clearChunkOffsets = /* @__PURE__ */ new WeakMap();

// ../../front_end/panels/network/ResourceDirectSocketChunkView.ts
var {
  html: html22
} = Lit6;
var UIStrings23 = {
  /**
   * @description Text in Event Source Messages View of the Network panel
   */
  data: "Data",
  /**
   * @description Text in Messages View of the Network panel
   */
  length: "Length",
  /**
   * @description Text that refers to the time
   */
  time: "Time",
  /**
   * @description Text in Messages View of the Network panel
   */
  address: "Address",
  /**
   * @description Text in Messages View of the Network panel
   */
  port: "Port",
  /**
   * @description Data grid name for Direct Socket Chunk data grids
   */
  directSocketChunk: "Direct socket chunk",
  /**
   * @description Example for placeholder text. Note: "(direct)?socket" is an example code and should not be translated.
   */
  filterUsingRegex: "Filter using regex (example: `(direct)?socket`)"
};
var str_23 = i18n45.i18n.registerUIStrings("panels/network/ResourceDirectSocketChunkView.ts", UIStrings23);
var i18nString22 = i18n45.i18n.getLocalizedString.bind(void 0, str_23);
function udpBoundHeaderTemplate() {
  return html22`
    <tr>
      <th id="data" weight="63">${i18nString22(UIStrings23.data)}</th>
      <th id="address" align="right" weight="15">${i18nString22(UIStrings23.address)}</th>
      <th id="port" align="right" weight="10">${i18nString22(UIStrings23.port)}</th>
      <th id="length" align="right" weight="5">${i18nString22(UIStrings23.length)}</th>
      <th id="time" sortable sort="ascending" weight="7">${i18nString22(UIStrings23.time)}</th>
    </tr>`;
}
var ResourceDirectSocketChunkView = class extends ResourceChunkView {
  get headerTemplate() {
    if (this.request.directSocketInfo?.type === SDK15.NetworkRequest.DirectSocketType.UDP_BOUND) {
      return udpBoundHeaderTemplate();
    }
    return defaultHeaderTemplate();
  }
  constructor(request) {
    super(
      request,
      "network-direct-socket-chunk-filter",
      "resource-direct-socket-chunk-split-view-state",
      i18nString22(UIStrings23.directSocketChunk),
      i18nString22(UIStrings23.filterUsingRegex),
      { jslog: `${VisualLogging18.pane("direct-socket-messages").track({ resize: true })}` }
    );
  }
  get request() {
    return super.request;
  }
  set request(request) {
    if (super.request === request) {
      return;
    }
    if (this.isShowing()) {
      super.request?.removeEventListener(
        SDK15.NetworkRequest.Events.DIRECTSOCKET_CHUNK_ADDED,
        this.#onDirectSocketChunkAdded,
        this
      );
    }
    super.request = request;
    if (this.isShowing()) {
      super.request?.addEventListener(
        SDK15.NetworkRequest.Events.DIRECTSOCKET_CHUNK_ADDED,
        this.#onDirectSocketChunkAdded,
        this
      );
    }
  }
  getRequestChunks() {
    return this.request.directSocketChunks();
  }
  chunkFilter(chunk) {
    if (this.filterType && chunk.type !== this.filterType) {
      return false;
    }
    return !this.filterRegex || this.filterRegex.test(chunk.data);
  }
  createGridItem(chunk) {
    return new ResourceChunkNode(
      chunk,
      this.request.directSocketInfo?.type === SDK15.NetworkRequest.DirectSocketType.UDP_BOUND
    );
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
    this.request?.addEventListener(
      SDK15.NetworkRequest.Events.DIRECTSOCKET_CHUNK_ADDED,
      this.#onDirectSocketChunkAdded,
      this
    );
  }
  willHide() {
    super.willHide();
    this.request?.removeEventListener(
      SDK15.NetworkRequest.Events.DIRECTSOCKET_CHUNK_ADDED,
      this.#onDirectSocketChunkAdded,
      this
    );
  }
  #onDirectSocketChunkAdded(event) {
    this.chunkAdded(event.data);
  }
  getColumns() {
    if (this.request.directSocketInfo?.type === SDK15.NetworkRequest.DirectSocketType.UDP_BOUND) {
      return [
        {
          id: "data",
          title: i18nString22(UIStrings23.data),
          sortable: false,
          weight: 63
        },
        {
          id: "address",
          title: i18nString22(UIStrings23.address),
          sortable: false,
          align: DataGrid8.DataGrid.Align.RIGHT,
          weight: 15
        },
        {
          id: "port",
          title: i18nString22(UIStrings23.port),
          sortable: false,
          align: DataGrid8.DataGrid.Align.RIGHT,
          weight: 10
        },
        {
          id: "length",
          title: i18nString22(UIStrings23.length),
          sortable: false,
          align: DataGrid8.DataGrid.Align.RIGHT,
          weight: 5
        },
        {
          id: "time",
          title: i18nString22(UIStrings23.time),
          sortable: true,
          weight: 7
        }
      ];
    }
    return super.getColumns();
  }
};
var ResourceChunkNode = class extends DataGridItem {
  #binaryView = null;
  chunk;
  isTextFrame = false;
  data;
  cssClass;
  constructor(chunk, boundSocket) {
    super();
    let description;
    const length = i18n45.ByteUtilities.bytesToString(Platform12.StringUtilities.base64ToSize(chunk.data));
    const maxDisplayLen = 30;
    if (chunk.data.length > maxDisplayLen) {
      description = chunk.data.substring(0, maxDisplayLen) + "\u2026";
    } else {
      description = chunk.data;
    }
    if (boundSocket) {
      this.data = {
        data: description,
        address: chunk.remoteAddress ?? "",
        port: chunk.remotePort?.toString() ?? "",
        length
      };
    } else {
      this.data = {
        data: description,
        length
      };
    }
    let cssClass = "";
    if (chunk.type === SDK15.NetworkRequest.DirectSocketChunkType.SEND) {
      cssClass = "resource-chunk-view-row-send";
    } else if (chunk.type === SDK15.NetworkRequest.DirectSocketChunkType.RECEIVE) {
      cssClass = "resource-chunk-view-row-receive";
    }
    this.cssClass = cssClass;
    this.chunk = chunk;
  }
  dataText() {
    return this.chunk.data;
  }
  binaryView() {
    if (!this.#binaryView) {
      if (this.dataText().length > 0) {
        this.#binaryView = new BinaryResourceView(
          TextUtils10.StreamingContentData.StreamingContentData.from(
            new TextUtils10.ContentData.ContentData(this.dataText(), true, "application/octet-stream")
          ),
          Platform12.DevToolsPath.EmptyUrlString,
          Common20.ResourceType.resourceTypes.DirectSocket
        );
      }
    }
    return this.#binaryView;
  }
  getTime() {
    return this.chunk.timestamp;
  }
};

// ../../front_end/panels/network/ResourceWebSocketFrameView.ts
var ResourceWebSocketFrameView_exports = {};
__export(ResourceWebSocketFrameView_exports, {
  ResourceWebSocketFrameView: () => ResourceWebSocketFrameView
});
import * as Common21 from "../../core/common/common.js";
import * as i18n47 from "../../core/i18n/i18n.js";
import * as Platform13 from "../../core/platform/platform.js";
import * as SDK16 from "../../core/sdk/sdk.js";
import * as TextUtils11 from "../../core/text_utils/text_utils.js";
import * as VisualLogging19 from "../../ui/visual_logging/visual_logging.js";
var UIStrings24 = {
  /**
   * @description Text in Resource Web Socket Frame View of the Network panel. Displays which Opcode
   * is relevant to a particular operation. 'mask' indicates that the Opcode used a mask, which is a
   * way of modifying a value by overlaying another value on top of it, partially covering/changing
   * it, hence 'masking' it.
   * https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API/Writing_WebSocket_servers
   * @example {Localized name of the Opcode} PH1
   * @example {0} PH2
   */
  sOpcodeSMask: "{PH1} (Opcode {PH2}, mask)",
  /**
   * @description Text in Resource Web Socket Frame View of the Network panel. Displays which Opcode
   * is relevant to a particular operation.
   * @example {Localized name of the Opcode} PH1
   * @example {0} PH2
   */
  sOpcodeS: "{PH1} (Opcode {PH2})",
  /**
   * @description WebSocket opcode (operation code) name for a continuation frame in WebSocket messages view of the Network panel. In the WebSocket protocol, an opcode defines the frame payload type; continuation frames split large messages into multiple chunks.
   */
  continuationFrame: "Continuation frame",
  /**
   * @description WebSocket opcode (operation code) name for a text message frame in WebSocket messages view of the Network panel. In the WebSocket protocol, an opcode defines the frame payload type.
   */
  textMessage: "Text message",
  /**
   * @description WebSocket opcode (operation code) name for a binary message frame in WebSocket messages view of the Network panel. In the WebSocket protocol, an opcode defines the frame payload type.
   */
  binaryMessage: "Binary message",
  /**
   * @description WebSocket opcode (operation code) name for a connection close frame in WebSocket messages view of the Network panel. In the WebSocket protocol, an opcode defines the frame payload type.
   */
  connectionCloseMessage: "Connection close message",
  /**
   * @description WebSocket opcode (operation code) name for a ping frame in WebSocket messages view of the Network panel. In the WebSocket protocol, an opcode defines the frame payload type; ping frames check connection liveness.
   */
  pingMessage: "Ping message",
  /**
   * @description WebSocket opcode (operation code) name for a pong frame in WebSocket messages view of the Network panel. In the WebSocket protocol, an opcode defines the frame payload type; pong frames reply to ping frames.
   */
  pongMessage: "Pong message",
  /**
   * @description Accessible name for WebSocket message data grid in WebSocket messages view of the Network panel.
   */
  webSocketFrame: "WebSocket frame",
  /**
   * @description Text shown when a value is not available in WebSocket messages view of the Network panel.
   */
  na: "N/A",
  /**
   * @description Placeholder text for filter input in WebSocket messages view of the Network panel.
   */
  filterUsingRegex: "Filter using regex (example: `(web)?socket`)"
};
var str_24 = i18n47.i18n.registerUIStrings("panels/network/ResourceWebSocketFrameView.ts", UIStrings24);
var i18nString23 = i18n47.i18n.getLocalizedString.bind(void 0, str_24);
var i18nLazyString4 = i18n47.i18n.getLazilyComputedLocalizedString.bind(void 0, str_24);
var ResourceWebSocketFrameView = class extends ResourceChunkView {
  constructor(request) {
    super(
      request,
      "network-web-socket-message-filter",
      "resource-web-socket-frame-split-view-state",
      i18nString23(UIStrings24.webSocketFrame),
      i18nString23(UIStrings24.filterUsingRegex),
      { jslog: `${VisualLogging19.pane("web-socket-messages").track({ resize: true })}` }
    );
  }
  get request() {
    return super.request;
  }
  set request(request) {
    if (super.request === request) {
      return;
    }
    if (this.isShowing()) {
      super.request?.removeEventListener(
        SDK16.NetworkRequest.Events.WEBSOCKET_FRAME_ADDED,
        this.#onWebSocketFrameAdded,
        this
      );
    }
    super.request = request;
    if (this.isShowing()) {
      super.request?.addEventListener(
        SDK16.NetworkRequest.Events.WEBSOCKET_FRAME_ADDED,
        this.#onWebSocketFrameAdded,
        this
      );
    }
  }
  getRequestChunks() {
    return this.request.frames();
  }
  createGridItem(frame) {
    return new ResourceFrameNode(frame);
  }
  chunkFilter(frame) {
    if (this.filterType && frame.type !== this.filterType) {
      return false;
    }
    return !this.filterRegex || this.filterRegex.test(frame.text);
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
    this.request?.addEventListener(SDK16.NetworkRequest.Events.WEBSOCKET_FRAME_ADDED, this.#onWebSocketFrameAdded, this);
  }
  willHide() {
    super.willHide();
    this.request?.removeEventListener(
      SDK16.NetworkRequest.Events.WEBSOCKET_FRAME_ADDED,
      this.#onWebSocketFrameAdded,
      this
    );
  }
  #onWebSocketFrameAdded(event) {
    this.chunkAdded(event.data);
  }
  static opCodeDescription(opCode, mask) {
    const localizedDescription = opCodeDescriptions[opCode] || (() => "");
    if (mask) {
      return i18nString23(UIStrings24.sOpcodeSMask, { PH1: localizedDescription(), PH2: opCode });
    }
    return i18nString23(UIStrings24.sOpcodeS, { PH1: localizedDescription(), PH2: opCode });
  }
};
var opCodeDescriptions = (function() {
  const map = [];
  map[0 /* CONTINUATION_FRAME */] = i18nLazyString4(UIStrings24.continuationFrame);
  map[1 /* TEXT_FRAME */] = i18nLazyString4(UIStrings24.textMessage);
  map[2 /* BINARY_FRAME */] = i18nLazyString4(UIStrings24.binaryMessage);
  map[8 /* CONNECTION_CLOSE_FRAME */] = i18nLazyString4(UIStrings24.connectionCloseMessage);
  map[9 /* PING_FRAME */] = i18nLazyString4(UIStrings24.pingMessage);
  map[10 /* PONG_FRAME */] = i18nLazyString4(UIStrings24.pongMessage);
  return map;
})();
var ResourceFrameNode = class extends DataGridItem {
  frame;
  isTextFrame;
  #dataText;
  #binaryView = null;
  data;
  cssClass;
  constructor(frame) {
    super();
    let length = String(frame.text.length);
    let dataText = frame.text;
    let description = ResourceWebSocketFrameView.opCodeDescription(frame.opCode, frame.mask);
    const isTextFrame = frame.opCode === 1 /* TEXT_FRAME */;
    if (frame.type === SDK16.NetworkRequest.WebSocketFrameType.Error) {
      description = dataText;
      length = i18nString23(UIStrings24.na);
    } else if (isTextFrame) {
      description = dataText;
      length = i18n47.ByteUtilities.bytesToString(Platform13.StringUtilities.countWtf8Bytes(frame.text));
    } else if (frame.opCode === 2 /* BINARY_FRAME */) {
      length = i18n47.ByteUtilities.bytesToString(Platform13.StringUtilities.base64ToSize(frame.text));
      description = opCodeDescriptions[frame.opCode]();
    } else {
      dataText = description;
    }
    this.frame = frame;
    this.isTextFrame = isTextFrame;
    this.#dataText = dataText;
    this.data = {
      data: description,
      length
    };
    if (frame.type === SDK16.NetworkRequest.WebSocketFrameType.Error) {
      this.cssClass = "resource-chunk-view-row-error";
    } else if (frame.type === SDK16.NetworkRequest.WebSocketFrameType.Send) {
      this.cssClass = "resource-chunk-view-row-send";
    } else if (frame.type === SDK16.NetworkRequest.WebSocketFrameType.Receive) {
      this.cssClass = "resource-chunk-view-row-receive";
    }
  }
  dataText() {
    return this.#dataText;
  }
  binaryView() {
    if (this.isTextFrame || this.frame.type === SDK16.NetworkRequest.WebSocketFrameType.Error) {
      return null;
    }
    if (!this.#binaryView) {
      if (this.#dataText.length > 0) {
        this.#binaryView = new BinaryResourceView(
          TextUtils11.StreamingContentData.StreamingContentData.from(
            new TextUtils11.ContentData.ContentData(this.#dataText, true, "application/octet-stream")
          ),
          Platform13.DevToolsPath.EmptyUrlString,
          Common21.ResourceType.resourceTypes.WebSocket
        );
      }
    }
    return this.#binaryView;
  }
  getTime() {
    return this.frame.time;
  }
};

// ../../front_end/panels/network/NetworkItemView.ts
var { widget: widget10, widgetRef: widgetRef3 } = UI24.Widget;
var UIStrings25 = {
  /**
   * @description Title of a tab in network item view of the Network panel for
   * viewing HTTP request/response headers.
   */
  headers: "Headers",
  /**
   * @description Title of a tab in network item view of the Network panel for
   * viewing DirectSocket connection info.
   */
  connectionInfo: "Connection info",
  /**
   * @description Title of a tab in network item view of the Network panel for
   * viewing request payload parameters and form data.
   */
  payload: "Payload",
  /**
   * @description Title of a tab in network item view of the Network panel for
   * viewing WebSocket or DirectSocket messages.
   */
  messages: "Messages",
  /**
   * @description Accessible tooltip for the WebSocket messages tab in network
   * item view of the Network panel.
   */
  websocketMessages: "WebSocket messages",
  /**
   * @description Accessible tooltip for the DirectSocket messages tab in
   * network item view of the Network panel.
   */
  directsocketMessages: "DirectSocket messages",
  /**
   * @description Title of a tab in network item view of the Network panel for
   * viewing Server-Sent Event (EventStream) messages.
   */
  eventstream: "EventStream",
  /**
   * @description Title of a tab in network item view of the Network panel for
   * previewing response content.
   */
  preview: "Preview",
  /**
   * @description Accessible tooltip for the response preview tab in network
   * item view of the Network panel.
   */
  responsePreview: "Response preview",
  /**
   * @description Tooltip for error icon on preview tab in network item view of
   * the Network panel when signed exchange has errors.
   */
  signedexchangeError: "SignedExchange error",
  /**
   * @description Title of a tab in network item view of the Network panel for
   * viewing raw response content. A Network response refers to the act of
   * acknowledging a network request. Should not be confused with answer.
   */
  response: "Response",
  /**
   * @description Accessible tooltip for the raw response data tab in network
   * item view of the Network panel.
   */
  rawResponseData: "Raw response data",
  /**
   * @description Title of a tab in network item view of the Network panel for
   * viewing request initiator stack trace and chain.
   */
  initiator: "Initiator",
  /**
   * @description Accessible tooltip for the request initiator tab in network
   * item view of the Network panel. An initiator is a piece of code/entity in
   * the code that initiated/started the network request, i.e. caused the
   * network request. The 'call stack' is the location in the code where the
   * initiation happened.
   */
  requestInitiatorCallStack: "Request initiator call stack",
  /**
   * @description Title of a tab in network item view of the Network panel for
   * viewing request timing breakdown.
   */
  timing: "Timing",
  /**
   * @description Accessible tooltip for the request timing tab in network item
   * view of the Network panel.
   */
  requestAndResponseTimeline: "Request and response timeline",
  /**
   * @description Tooltip text for warning icon on cookies tab in network item
   * view of the Network panel when third-party cookies are blocked.
   */
  thirdPartyPhaseout: "Cookies blocked due to third-party cookie phaseout",
  /**
   * @description Title of a tab in network item view of the Network panel for
   * viewing Private State Tokens operation details.
   */
  trustTokens: "Private state tokens",
  /**
   * @description Accessible tooltip for the Private State Tokens tab in network
   * item view of the Network panel.
   */
  trustTokenOperationDetails: "Private State Token operation details",
  /**
   * @description Title of a tab in network item view of the Network panel for
   * viewing request and response cookies.
   */
  cookies: "Cookies",
  /**
   * @description Title of the Device Bound Sessions tab in the Network panel. A
   * website may decide to create a session for a user, for example when the
   * user logs in. They can use a protocol to make it a "device bound session".
   * That means that when the session expires, it is only possible for it to be
   * extended on the device it was created on. Thus the session is considered
   * to be bound to that device. For more details on the protocol, see
   * https://github.com/w3c/webappsec-dbsc/blob/main/README.md and
   * https://w3c.github.io/webappsec-dbsc/.
   */
  deviceBoundSessions: "Device bound sessions",
  /**
   * @description Accessible tooltip for the cookies tab in network item view of
   * the Network panel.
   */
  requestAndResponseCookies: "Request and response cookies",
  /**
   * @description Tooltip text for status indicator dot on headers tab in
   * network item view of the Network panel when headers are overridden by
   * DevTools.
   */
  containsOverriddenHeaders: "This response contains headers which are overridden by DevTools",
  /**
   * @description Tooltip text for status indicator dot on response tab in
   * network item view of the Network panel when response content is overridden
   * by DevTools.
   */
  responseIsOverridden: "This response is overridden by DevTools",
  /**
   * @description Tooltip and accessible label for the toolbar toggle button in
   * the request details tab bar of the Network panel that displays the request
   * payload alongside the response.
   */
  showPayloadAlongsideResponse: "Show payload alongside response",
  /**
   * @description Tooltip and accessible label for the toolbar toggle button in
   * the request details tab bar of the Network panel that exits the split
   * payload and response view.
   */
  hidePayloadAlongsideResponse: "Hide split payload view"
};
var str_25 = i18n49.i18n.registerUIStrings("panels/network/NetworkItemView.ts", UIStrings25);
var i18nString24 = i18n49.i18n.getLocalizedString.bind(void 0, str_25);
var DEFAULT_VIEW21 = (input, output, target) => {
  const shouldRenderTab = (tabId) => input.selectedTab === tabId || Boolean(input.visitedTabs?.has(tabId));
  const splitToggleTitle = input.splitPayloadAndResponse ? i18nString24(UIStrings25.hidePayloadAlongsideResponse) : i18nString24(UIStrings25.showPayloadAlongsideResponse);
  const renderSplitPane = (responseLabel, responseContent) => (
    // clang-format off
    html23`
        <devtools-split-view
          class="network-item-payload-split flex-auto"
          direction="auto"
          sidebar-position="first"
          name="network-item-payload-split"
          sidebar-initial-size="0.5">
          <div slot="sidebar" role="region" class="vbox flex-auto network-item-split-pane"
               aria-label=${i18nString24(UIStrings25.payload)}>
            <div class="network-item-split-pane-header">${i18nString24(UIStrings25.payload)}</div>
            <div class="vbox flex-auto network-item-split-pane-body">
              ${widget10(RequestPayloadView, { request: input.request })}
            </div>
          </div>
          <div slot="main" role="region" class="vbox flex-auto network-item-split-pane"
               aria-label=${responseLabel}>
            <div class="network-item-split-pane-header">${responseLabel}</div>
            <div class="vbox flex-auto network-item-split-pane-body">
              ${responseContent}
            </div>
          </div>
        </devtools-split-view>
      `
  );
  const renderResponseWidget = () => (
    // clang-format off
    html23`
        <devtools-widget
          ${widget10(RequestResponseView, { request: input.request })}
          ${widgetRef3(RequestResponseView, (w) => {
      output.revealResponseBody = w.revealPosition.bind(w);
    })}>
        </devtools-widget>
      `
  );
  const renderPayloadTabContent = () => {
    if (input.splitPayloadAndResponse) {
      if (input.selectedTab !== NetworkForward6.UIRequestLocation.UIRequestTabs.PAYLOAD) {
        return nothing15;
      }
      if (input.splitResponseTab === NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE) {
        return renderSplitPane(
          i18nString24(UIStrings25.response),
          html23`${widget10(RequestResponseView, { request: input.request })}`
        );
      }
      return renderSplitPane(
        i18nString24(UIStrings25.preview),
        html23`${widget10(RequestPreviewView, { request: input.request })}`
      );
    }
    return shouldRenderTab(NetworkForward6.UIRequestLocation.UIRequestTabs.PAYLOAD) ? html23`${widget10(RequestPayloadView, { request: input.request })}` : nothing15;
  };
  const renderPreviewTabContent = () => {
    if (input.splitPayloadAndResponse) {
      return input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.PREVIEW ? renderSplitPane(
        i18nString24(UIStrings25.preview),
        html23`${widget10(RequestPreviewView, { request: input.request })}`
      ) : nothing15;
    }
    return shouldRenderTab(NetworkForward6.UIRequestLocation.UIRequestTabs.PREVIEW) ? html23`${widget10(RequestPreviewView, { request: input.request })}` : nothing15;
  };
  const renderResponseTabContent = () => {
    if (input.splitPayloadAndResponse) {
      return input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE ? renderSplitPane(i18nString24(UIStrings25.response), renderResponseWidget()) : nothing15;
    }
    return shouldRenderTab(NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE) ? renderResponseWidget() : nothing15;
  };
  render22(html23`
    <style>${networkItemView_css_default}</style>
    <devtools-tabbed-pane
      class="network-item-view flex-auto vbox"
      .headerJslog=${`${VisualLogging20.toolbar("request-details").track({
    keydown: "ArrowUp|ArrowLeft|ArrowDown|ArrowRight|Enter|Space"
  })}`}
      @select=${(e) => {
    if (e.detail.isUserGesture) {
      input.onTabSelect(e.detail.tabId);
    }
  }}>
      <devtools-toolbar class="tabbed-pane-left-toolbar" slot="left">
        <dt-close-button style="margin: 0 5px;" @click=${input.onClose}></dt-close-button>
      </devtools-toolbar>
      ${input.showSplitToggle ? html23`
        <devtools-toolbar class="tabbed-pane-right-toolbar" slot="right">
          <devtools-button
            .data=${{
    variant: Buttons11.Button.Variant.ICON_TOGGLE,
    toggleType: Buttons11.Button.ToggleType.PRIMARY,
    iconName: "left-panel-open",
    toggledIconName: "left-panel-close",
    toggled: input.splitPayloadAndResponse,
    toggleOnClick: false,
    title: splitToggleTitle,
    accessibleLabel: splitToggleTitle,
    jslogContext: "split-payload-response"
  }}
            @click=${input.onToggleSplitPayloadAndResponse}>
          </devtools-button>
        </devtools-toolbar>
      ` : nothing15}
      ${input.isDirectSocket ? html23`
        <div
          id=${NetworkForward6.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CONNECTION}
          class="vbox flex-auto"
          label=${i18nString24(UIStrings25.connectionInfo)}
          tab-tooltip=${i18nString24(UIStrings25.connectionInfo)}
          ?selected=${Directives16.live(input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CONNECTION)}>
          ${shouldRenderTab(NetworkForward6.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CONNECTION) ? widget10(NetworkComponents2.DirectSocketConnectionView.DirectSocketConnectionView, { request: input.request }) : nothing15}
        </div>
      ` : html23`
        <div
          id=${NetworkForward6.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT}
          class="vbox flex-auto"
          label=${i18nString24(UIStrings25.headers)}
          tab-tooltip=${i18nString24(UIStrings25.headers)}
          ?selected=${Directives16.live(input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT)}>
          ${shouldRenderTab(NetworkForward6.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT) ? html23`
            <devtools-widget
              ${widget10(RequestHeadersView, { request: input.request })}
              ${widgetRef3(RequestHeadersView, (w) => {
    output.revealHeader = w.revealHeader.bind(w);
  })}>
            </devtools-widget>
          ` : nothing15}
        </div>
        ${input.hasOverriddenHeaders ? html23`
          <div slot=${`suffix-${NetworkForward6.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT}`} class="status-dot"
               title=${i18nString24(UIStrings25.containsOverriddenHeaders)}></div>
        ` : nothing15}
      `}
      ${input.hasPayload ? html23`
        <div
          id=${NetworkForward6.UIRequestLocation.UIRequestTabs.PAYLOAD}
          class="vbox flex-auto"
          label=${i18nString24(UIStrings25.payload)}
          tab-tooltip=${i18nString24(UIStrings25.payload)}
          ?selected=${Directives16.live(input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.PAYLOAD)}>
          ${renderPayloadTabContent()}
        </div>
      ` : nothing15}
      ${input.isWebSocket ? html23`
        <div
          id=${NetworkForward6.UIRequestLocation.UIRequestTabs.WS_FRAMES}
          class="vbox flex-auto"
          label=${i18nString24(UIStrings25.messages)}
          tab-tooltip=${i18nString24(UIStrings25.websocketMessages)}
          ?selected=${Directives16.live(input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.WS_FRAMES)}>
          ${shouldRenderTab(NetworkForward6.UIRequestLocation.UIRequestTabs.WS_FRAMES) ? widget10(ResourceWebSocketFrameView, { request: input.request }) : nothing15}
        </div>
      ` : input.isDirectSocket ? html23`
        <div
          id=${NetworkForward6.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CHUNKS}
          class="vbox flex-auto"
          label=${i18nString24(UIStrings25.messages)}
          tab-tooltip=${i18nString24(UIStrings25.directsocketMessages)}
          ?selected=${Directives16.live(input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CHUNKS)}>
          ${shouldRenderTab(NetworkForward6.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CHUNKS) ? widget10(ResourceDirectSocketChunkView, { request: input.request }) : nothing15}
        </div>
      ` : input.isEventStream ? html23`
        <div
          id=${NetworkForward6.UIRequestLocation.UIRequestTabs.EVENT_SOURCE}
          class="vbox flex-auto"
          label=${i18nString24(UIStrings25.eventstream)}
          ?selected=${Directives16.live(input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.EVENT_SOURCE)}>
          ${shouldRenderTab(NetworkForward6.UIRequestLocation.UIRequestTabs.EVENT_SOURCE) ? widget10(EventSourceMessagesView, { request: input.request }) : nothing15}
        </div>
        <div
          id=${NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE}
          class="vbox flex-auto"
          label=${i18nString24(UIStrings25.response)}
          tab-tooltip=${i18nString24(UIStrings25.rawResponseData)}
          ?selected=${Directives16.live(input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE)}>
          ${renderResponseTabContent()}
        </div>
      ` : html23`
        <div
          id=${NetworkForward6.UIRequestLocation.UIRequestTabs.PREVIEW}
          class="vbox flex-auto"
          label=${i18nString24(UIStrings25.preview)}
          tab-tooltip=${i18nString24(UIStrings25.responsePreview)}
          ?selected=${Directives16.live(input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.PREVIEW)}>
          ${renderPreviewTabContent()}
        </div>
        ${input.hasSignedExchangeErrors ? html23`
          <devtools-icon slot=${`icon-${NetworkForward6.UIRequestLocation.UIRequestTabs.PREVIEW}`} class="small" name="cross-circle-filled"
                         title=${i18nString24(UIStrings25.signedexchangeError)}></devtools-icon>
        ` : nothing15}
        <div
          id=${NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE}
          class="vbox flex-auto"
          label=${i18nString24(UIStrings25.response)}
          tab-tooltip=${i18nString24(UIStrings25.rawResponseData)}
          ?selected=${Directives16.live(input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE)}>
          ${renderResponseTabContent()}
        </div>
        ${input.hasOverriddenContent ? html23`
          <div slot=${`suffix-${NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE}`} class="status-dot"
               title=${i18nString24(UIStrings25.responseIsOverridden)}></div>
        ` : nothing15}
      `}
      <div
        id=${NetworkForward6.UIRequestLocation.UIRequestTabs.INITIATOR}
        class="vbox flex-auto"
        label=${i18nString24(UIStrings25.initiator)}
        tab-tooltip=${i18nString24(UIStrings25.requestInitiatorCallStack)}
        ?selected=${Directives16.live(input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.INITIATOR)}>
        ${shouldRenderTab(NetworkForward6.UIRequestLocation.UIRequestTabs.INITIATOR) ? widget10(RequestInitiatorView, { request: input.request }) : nothing15}
      </div>
      <div
        id=${NetworkForward6.UIRequestLocation.UIRequestTabs.TIMING}
        class="vbox flex-auto"
        label=${i18nString24(UIStrings25.timing)}
        tab-tooltip=${i18nString24(UIStrings25.requestAndResponseTimeline)}
        ?selected=${Directives16.live(input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.TIMING)}>
        ${shouldRenderTab(NetworkForward6.UIRequestLocation.UIRequestTabs.TIMING) ? widget10(RequestTimingView, { request: input.request, calculator: input.calculator }) : nothing15}
      </div>
      ${input.hasTrustTokens ? html23`
        <div
          id=${NetworkForward6.UIRequestLocation.UIRequestTabs.TRUST_TOKENS}
          class="vbox flex-auto"
          label=${i18nString24(UIStrings25.trustTokens)}
          tab-tooltip=${i18nString24(UIStrings25.trustTokenOperationDetails)}
          ?selected=${Directives16.live(input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.TRUST_TOKENS)}>
          ${shouldRenderTab(NetworkForward6.UIRequestLocation.UIRequestTabs.TRUST_TOKENS) ? widget10(NetworkComponents2.RequestTrustTokensView.RequestTrustTokensView, { request: input.request }) : nothing15}
        </div>
        ${input.hasUnsuccessfulTrustToken ? html23`
          <devtools-icon slot=${`icon-${NetworkForward6.UIRequestLocation.UIRequestTabs.TRUST_TOKENS}`} class="small" name="cross-circle-filled"></devtools-icon>
        ` : nothing15}
      ` : nothing15}
      ${input.hasCookies ? html23`
        <div
          id=${NetworkForward6.UIRequestLocation.UIRequestTabs.COOKIES}
          class="vbox flex-auto"
          label=${i18nString24(UIStrings25.cookies)}
          tab-tooltip=${i18nString24(UIStrings25.requestAndResponseCookies)}
          ?selected=${Directives16.live(input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.COOKIES)}>
          ${shouldRenderTab(NetworkForward6.UIRequestLocation.UIRequestTabs.COOKIES) ? widget10(RequestCookiesView, { request: input.request }) : nothing15}
        </div>
        ${input.hasThirdPartyCookiePhaseoutIssue ? html23`
          <devtools-icon slot=${`suffix-${NetworkForward6.UIRequestLocation.UIRequestTabs.COOKIES}`} class="small" name="warning-filled"
                         title=${i18nString24(UIStrings25.thirdPartyPhaseout)}></devtools-icon>
        ` : nothing15}
      ` : nothing15}
      ${input.hasDeviceBoundSessions ? html23`
        <div
          id=${NetworkForward6.UIRequestLocation.UIRequestTabs.DEVICE_BOUND_SESSIONS}
          class="vbox flex-auto"
          label=${i18nString24(UIStrings25.deviceBoundSessions)}
          tab-tooltip=${i18nString24(UIStrings25.deviceBoundSessions)}
          ?selected=${Directives16.live(input.selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.DEVICE_BOUND_SESSIONS)}>
          ${shouldRenderTab(NetworkForward6.UIRequestLocation.UIRequestTabs.DEVICE_BOUND_SESSIONS) ? widget10(RequestDeviceBoundSessionsView, { request: input.request }) : nothing15}
        </div>
      ` : nothing15}
    </devtools-tabbed-pane>
  `, target);
  target.querySelector("devtools-tabbed-pane")?.tabs;
};
var NetworkItemView = class extends UI24.Widget.VBox {
  #request;
  #calculator;
  #resourceViewTabSetting;
  #splitPayloadAndResponseSetting;
  #view;
  #viewOutput = {};
  #visitedTabs = /* @__PURE__ */ new Set();
  #selectedTab = NetworkForward6.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT;
  #lastSplitResponseTab = NetworkForward6.UIRequestLocation.UIRequestTabs.PREVIEW;
  #hasPayload = false;
  #lastSelectionRevision;
  constructor(requestOrElement, calculatorOrView, initialTab, view = DEFAULT_VIEW21) {
    super(requestOrElement instanceof HTMLElement ? requestOrElement : void 0);
    this.#view = typeof calculatorOrView === "function" ? calculatorOrView : view;
    if (requestOrElement && !(requestOrElement instanceof HTMLElement) && calculatorOrView && typeof calculatorOrView !== "function") {
      this.#configure(requestOrElement, calculatorOrView, initialTab);
    }
  }
  set config(config) {
    if (this.#request === config.request && this.#lastSelectionRevision === config.selectionRevision) {
      return;
    }
    this.#lastSelectionRevision = config.selectionRevision;
    this.#configure(config.request, config.calculator, config.initialTab);
    this.requestUpdate();
  }
  #configure(request, calculator, initialTab) {
    const requestChanged = this.#request !== request;
    if (requestChanged) {
      this.#visitedTabs.clear();
    }
    if (this.isShowing() && this.#request && requestChanged) {
      this.#detachRequestListeners();
    }
    this.#request = request;
    this.#calculator = calculator;
    const firstTab = request.resourceType() === Common22.ResourceType.resourceTypes.DirectSocket ? NetworkForward6.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CONNECTION : NetworkForward6.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT;
    this.#resourceViewTabSetting = Common22.Settings.Settings.instance().createSetting("resource-view-tab", firstTab);
    this.#splitPayloadAndResponseSetting = Common22.Settings.Settings.instance().createSetting("network-item-view-split-payload-response", false);
    this.#selectedTab = initialTab || this.#resourceViewTabSetting.get();
    if (this.#selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.PREVIEW || this.#selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE) {
      this.#lastSplitResponseTab = this.#selectedTab;
    }
    this.#hasPayload = Boolean(request.queryParameters);
    if (this.isShowing() && requestChanged) {
      this.#attachRequestListeners();
    }
    void this.#updateHasPayload();
  }
  #attachRequestListeners() {
    this.#request.addEventListener(
      SDK17.NetworkRequest.Events.REQUEST_HEADERS_CHANGED,
      this.#requestHeadersChanged,
      this
    );
    this.#request.addEventListener(SDK17.NetworkRequest.Events.RESPONSE_HEADERS_CHANGED, this.requestUpdate, this);
    this.#request.addEventListener(SDK17.NetworkRequest.Events.TRUST_TOKEN_RESULT_ADDED, this.requestUpdate, this);
  }
  #detachRequestListeners() {
    this.#request.removeEventListener(
      SDK17.NetworkRequest.Events.REQUEST_HEADERS_CHANGED,
      this.#requestHeadersChanged,
      this
    );
    this.#request.removeEventListener(SDK17.NetworkRequest.Events.RESPONSE_HEADERS_CHANGED, this.requestUpdate, this);
    this.#request.removeEventListener(SDK17.NetworkRequest.Events.TRUST_TOKEN_RESULT_ADDED, this.requestUpdate, this);
  }
  shouldHideOnDetach() {
    return false;
  }
  wasShown() {
    super.wasShown();
    if (!this.#request) {
      return;
    }
    this.#attachRequestListeners();
    this.requestUpdate();
  }
  willHide() {
    super.willHide();
    if (this.#request) {
      this.#detachRequestListeners();
    }
  }
  performUpdate() {
    if (!this.#request) {
      return;
    }
    const isDirectSocket = this.#request.resourceType() === Common22.ResourceType.resourceTypes.DirectSocket;
    const isWebSocket = this.#request.resourceType() === Common22.ResourceType.resourceTypes.WebSocket;
    const isEventStream = !isDirectSocket && !isWebSocket && this.#request.mimeType === Platform14.MimeType.MimeType.EVENTSTREAM;
    const firstTab = isDirectSocket ? NetworkForward6.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CONNECTION : NetworkForward6.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT;
    const hasTrustTokens = Boolean(this.#request.trustTokenParams());
    const hasCookies = this.#request.hasRequestCookies() || this.#request.responseCookies.length > 0;
    const hasDeviceBoundSessions = this.#request.getDeviceBoundSessionUsages().length > 0;
    const availableTabs = /* @__PURE__ */ new Set([
      firstTab,
      NetworkForward6.UIRequestLocation.UIRequestTabs.INITIATOR,
      NetworkForward6.UIRequestLocation.UIRequestTabs.TIMING
    ]);
    if (this.#hasPayload) {
      availableTabs.add(NetworkForward6.UIRequestLocation.UIRequestTabs.PAYLOAD);
    }
    if (isWebSocket) {
      availableTabs.add(NetworkForward6.UIRequestLocation.UIRequestTabs.WS_FRAMES);
    } else if (isDirectSocket) {
      availableTabs.add(NetworkForward6.UIRequestLocation.UIRequestTabs.DIRECT_SOCKET_CHUNKS);
    } else if (isEventStream) {
      availableTabs.add(NetworkForward6.UIRequestLocation.UIRequestTabs.EVENT_SOURCE);
      availableTabs.add(NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE);
    } else {
      availableTabs.add(NetworkForward6.UIRequestLocation.UIRequestTabs.PREVIEW);
      availableTabs.add(NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE);
    }
    if (hasTrustTokens) {
      availableTabs.add(NetworkForward6.UIRequestLocation.UIRequestTabs.TRUST_TOKENS);
    }
    if (hasCookies) {
      availableTabs.add(NetworkForward6.UIRequestLocation.UIRequestTabs.COOKIES);
    }
    if (hasDeviceBoundSessions) {
      availableTabs.add(NetworkForward6.UIRequestLocation.UIRequestTabs.DEVICE_BOUND_SESSIONS);
    }
    const selectedTab = availableTabs.has(this.#selectedTab) ? this.#selectedTab : firstTab;
    this.#visitedTabs.add(selectedTab);
    const trustTokenResult = this.#request.trustTokenOperationDoneEvent();
    const canSplitPayload = this.#hasPayload && !isWebSocket && !isDirectSocket;
    const isSplitCompatibleTab = selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.PAYLOAD || selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.PREVIEW || selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE;
    const showSplitToggle = canSplitPayload && isSplitCompatibleTab;
    const splitPayloadAndResponse = canSplitPayload && Boolean(this.#splitPayloadAndResponseSetting?.get());
    const splitResponseTab = isEventStream || selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE ? NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE : selectedTab === NetworkForward6.UIRequestLocation.UIRequestTabs.PREVIEW ? NetworkForward6.UIRequestLocation.UIRequestTabs.PREVIEW : this.#lastSplitResponseTab;
    this.#view(
      {
        request: this.#request,
        calculator: this.#calculator,
        selectedTab,
        visitedTabs: new Set(this.#visitedTabs),
        isDirectSocket,
        isWebSocket,
        isEventStream,
        hasPayload: this.#hasPayload,
        hasTrustTokens,
        hasUnsuccessfulTrustToken: Boolean(trustTokenResult && !NetworkComponents2.RequestTrustTokensView.statusConsideredSuccess(trustTokenResult.status)),
        hasCookies,
        hasThirdPartyCookiePhaseoutIssue: this.#request.hasThirdPartyCookiePhaseoutIssue(),
        hasDeviceBoundSessions,
        hasOverriddenHeaders: this.#request.hasOverriddenHeaders(),
        hasSignedExchangeErrors: Boolean(this.#request.signedExchangeInfo()?.errors?.length),
        hasOverriddenContent: this.#request.hasOverriddenContent,
        showSplitToggle,
        splitPayloadAndResponse,
        splitResponseTab,
        onTabSelect: (tabId) => {
          if (this.#selectedTab !== tabId) {
            this.#selectedTab = tabId;
            if (tabId === NetworkForward6.UIRequestLocation.UIRequestTabs.PREVIEW || tabId === NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE) {
              this.#lastSplitResponseTab = tabId;
            }
            this.#resourceViewTabSetting?.set(tabId);
            this.requestUpdate();
          }
        },
        onToggleSplitPayloadAndResponse: () => {
          if (!this.#splitPayloadAndResponseSetting) {
            return;
          }
          this.#splitPayloadAndResponseSetting.set(!this.#splitPayloadAndResponseSetting.get());
          this.requestUpdate();
        },
        onClose: () => {
          if (UI24.ActionRegistry.ActionRegistry.instance().hasAction("network.hide-request-details")) {
            void UI24.ActionRegistry.ActionRegistry.instance().getAction("network.hide-request-details").execute();
          }
        }
      },
      this.#viewOutput,
      this.contentElement
    );
  }
  #requestHeadersChanged() {
    void this.#updateHasPayload();
    this.requestUpdate();
  }
  async #updateHasPayload() {
    const request = this.#request;
    if (!request) {
      return;
    }
    const hasPayload = Boolean(request.queryParameters || await request.requestFormData());
    if (this.#request === request && this.#hasPayload !== hasPayload) {
      this.#hasPayload = hasPayload;
      if (this.isShowing()) {
        this.requestUpdate();
      }
    }
  }
  request() {
    return this.#request;
  }
  async revealResponseBody(position) {
    this.#selectedTab = NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE;
    this.#lastSplitResponseTab = NetworkForward6.UIRequestLocation.UIRequestTabs.RESPONSE;
    this.performUpdate();
    await this.#viewOutput.revealResponseBody?.(position);
  }
  revealHeader(section4, header) {
    this.#selectedTab = NetworkForward6.UIRequestLocation.UIRequestTabs.HEADERS_COMPONENT;
    this.performUpdate();
    this.#viewOutput.revealHeader?.(section4, header);
  }
};

// ../../front_end/panels/network/network.ts
import "../../models/network_time_calculator/network_time_calculator.js";
export {
  BinaryResourceView_exports as BinaryResourceView,
  EventSourceMessagesView_exports as EventSourceMessagesView,
  FetchHeaderCommenting_exports as FetchHeaderCommenting,
  LinkPreloadGenerator_exports as LinkPreloadGenerator,
  NetworkConfigView_exports as NetworkConfigView,
  NetworkDataGridNode_exports as NetworkDataGridNode,
  NetworkFrameGrouper_exports as NetworkFrameGrouper,
  NetworkItemView_exports as NetworkItemView,
  NetworkLogView_exports as NetworkLogView,
  NetworkLogViewColumns_exports as NetworkLogViewColumns,
  NetworkManageCustomHeadersView_exports as NetworkManageCustomHeadersView,
  NetworkOverview_exports as NetworkOverview,
  NetworkPanel_exports as NetworkPanel,
  NetworkSearchScope_exports as NetworkSearchScope,
  NetworkWaterfallColumn_exports as NetworkWaterfallColumn,
  RequestConditionsDrawer_exports as RequestConditionsDrawer,
  RequestCookiesView_exports as RequestCookiesView,
  RequestDeviceBoundSessionsView_exports as RequestDeviceBoundSessionsView,
  RequestHTMLView_exports as RequestHTMLView,
  RequestHeadersView_exports as RequestHeadersView,
  RequestInitiatorView_exports as RequestInitiatorView,
  RequestPayloadView_exports as RequestPayloadView,
  RequestPreviewView_exports as RequestPreviewView,
  RequestResponseView_exports as RequestResponseView,
  RequestTimingView_exports as RequestTimingView,
  ResourceDirectSocketChunkView_exports as ResourceDirectSocketChunkView,
  ResourceWebSocketFrameView_exports as ResourceWebSocketFrameView,
  ShowMoreDetailsWidget_exports as ShowMoreDetailsWidget,
  SignedExchangeInfoView_exports as SignedExchangeInfoView
};
//# sourceMappingURL=network.js.map
