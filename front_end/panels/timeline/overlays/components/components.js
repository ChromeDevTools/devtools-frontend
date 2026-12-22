var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/panels/timeline/overlays/components/EntriesLinkOverlay.ts
var EntriesLinkOverlay_exports = {};
__export(EntriesLinkOverlay_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW,
  EntriesLinkOverlay: () => EntriesLinkOverlay,
  EntryLinkStartCreating: () => EntryLinkStartCreating
});
import "../../../../ui/kit/kit.js";
import * as i18n from "../../../../core/i18n/i18n.js";
import * as Trace from "../../../../models/trace/trace.js";
import * as UI from "../../../../ui/legacy/legacy.js";
import * as ThemeSupport from "../../../../ui/legacy/theme_support/theme_support.js";
import { Directives, html, render } from "../../../../ui/lit/lit.js";
import * as VisualLogging from "../../../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/timeline/overlays/components/entriesLinkOverlay.css.js
var entriesLinkOverlay_css_default = `/*
 * Copyright 2024 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope {
    display: block;
    width: 100%;
    height: 100%;
  }

  .connectorContainer {
    display: flex;
    width: 100%;
    height: 100%;
  }

  .entry-wrapper {
    pointer-events: none;
    position: absolute;
    display: block;
    border: var(--sys-size-2) solid var(--sys-color-on-surface);
    box-sizing: border-box;

    &.cut-off-top {
      border-top: none;
    }

    &.cut-off-bottom {
      border-bottom: none;
    }

    &.cut-off-right {
      border-right: none;
    }

    &.cut-off-left {
      border-left: none;
    }
  }

  .entry-is-not-source {
    border: var(--sys-size-2) dashed var(--sys-color-on-surface);
  }

  .create-link-icon {
    pointer-events: auto;
    cursor: pointer;
    color: var(--sys-color-on-surface);
    width: var(--sys-size-8);
    height: var(--sys-size-8);
    position: absolute;
  }
}

/*# sourceURL=${import.meta.resolve("./entriesLinkOverlay.css")} */`;

// ../../front_end/panels/timeline/overlays/components/EntriesLinkOverlay.ts
var UIStrings = {
  /**
   * @description Accessible label for the connector container in the entries link overlay of the Performance panel.
   */
  diagram: "Links between entries"
};
var str_ = i18n.i18n.registerUIStrings("panels/timeline/overlays/components/EntriesLinkOverlay.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
var CONNECTOR_CIRCLE_RADIUS = 2;
var CONNECTOR_CIRCLE_STROKE_WIDTH = 1;
var MIN_WIDTH_TO_DRAW_CONNECTOR_CIRCLES = 8;
var DASHED_STROKE_AMOUNT = 4;
var EntryLinkStartCreating = class _EntryLinkStartCreating extends Event {
  static eventName = "entrylinkstartcreating";
  constructor() {
    super(_EntryLinkStartCreating.eventName, { bubbles: true, composed: true });
  }
};
var DEFAULT_VIEW = (input, _output, target) => {
  const isCreationNotStarted = input.linkState === Trace.Types.File.EntriesLinkState.CREATION_NOT_STARTED;
  const fromX = input.coordinateFrom.x + input.fromEntryDimensions.width;
  const fromY = input.coordinateFrom.y + input.fromEntryDimensions.height / 2;
  const toX = input.coordinateTo.x;
  const toY = input.toEntryDimensions ? input.coordinateTo.y + input.toEntryDimensions.height / 2 : input.coordinateTo.y;
  const drawFromEntryConnectorCircle = !isCreationNotStarted && input.toEntryDimensions !== null && input.entryFromVisible && !input.arrowHidden && input.fromEntryIsSource && input.fromEntryDimensions.width >= MIN_WIDTH_TO_DRAW_CONNECTOR_CIRCLES;
  const drawToEntryConnectorCircle = !isCreationNotStarted && input.toEntryDimensions !== null && input.entryToVisible && !input.arrowHidden && input.toEntryIsSource && input.toEntryDimensions.width >= MIN_WIDTH_TO_DRAW_CONNECTOR_CIRCLES;
  const showConnectorLine = !isCreationNotStarted && !input.arrowHidden && (input.entryFromVisible || input.entryToVisible);
  const fromVisibleLineGradientId = `fromVisibleLineGradient-${input.id}`;
  const toVisibleLineGradientId = `toVisibleLineGradient-${input.id}`;
  const arrowId = `arrow-${input.id}`;
  let connectorStroke = input.arrowColor;
  if (input.toEntryDimensions && !(input.entryFromVisible && input.entryToVisible)) {
    if (input.entryFromVisible && !input.entryToVisible) {
      connectorStroke = `url(#${fromVisibleLineGradientId})`;
    } else if (input.entryToVisible && !input.entryFromVisible) {
      connectorStroke = `url(#${toVisibleLineGradientId})`;
    }
  }
  const fromHighlightClasses = Directives.classMap({
    "entry-wrapper": true,
    "from-highlight-wrapper": true,
    "entry-is-not-source": !input.fromEntryIsSource,
    "cut-off-top": input.fromEntryCutOff.cutOffTop,
    "cut-off-bottom": input.fromEntryCutOff.cutOffBottom,
    "cut-off-right": input.fromEntryCutOff.cutOffRight
  });
  const fromHighlightStyles = Directives.styleMap({
    visibility: input.entryFromVisible ? "visible" : "hidden",
    left: `${input.coordinateFrom.x}px`,
    top: `${input.coordinateFrom.y}px`,
    width: `${input.fromEntryDimensions.width}px`,
    height: `${input.fromEntryDimensions.height}px`
  });
  const toHighlightClasses = Directives.classMap({
    "entry-wrapper": true,
    "to-highlight-wrapper": true,
    "entry-is-not-source": !input.toEntryIsSource,
    "cut-off-top": input.toEntryCutOff.cutOffTop,
    "cut-off-bottom": input.toEntryCutOff.cutOffBottom,
    "cut-off-right": input.toEntryCutOff.cutOffRight
  });
  const toHighlightStyles = Directives.styleMap({
    visibility: input.entryToVisible && input.toEntryDimensions !== null ? "visible" : "hidden",
    left: input.toEntryDimensions ? `${input.coordinateTo.x}px` : void 0,
    top: input.toEntryDimensions ? `${input.coordinateTo.y}px` : void 0,
    width: input.toEntryDimensions ? `${input.toEntryDimensions.width}px` : void 0,
    height: input.toEntryDimensions ? `${input.toEntryDimensions.height}px` : void 0
  });
  const createLinkIconStyles = Directives.styleMap({
    display: isCreationNotStarted ? void 0 : "none",
    left: isCreationNotStarted ? `${fromX}px` : void 0,
    top: isCreationNotStarted ? `${input.coordinateFrom.y}px` : void 0
  });
  render(
    html`
        <style>${entriesLinkOverlay_css_default}</style>
        <svg class="connectorContainer" width="100%" height="100%" role="region" aria-label=${i18nString(UIStrings.diagram)}>
          <defs>
            <linearGradient
              id=${fromVisibleLineGradientId}
              x1="0%" y1="0%" x2="100%" y2="0%">
              <stop
                offset="0%"
                stop-color=${input.arrowColor}
                stop-opacity="1" />
              <stop
                offset="${input.partlyVisibleConnectionLinePercentage}%"
                stop-color=${input.arrowColor}
                stop-opacity="0" />
            </linearGradient>

            <linearGradient
              id=${toVisibleLineGradientId}
              x1="0%" y1="0%" x2="100%" y2="0%">
              <stop
                offset="${100 - input.partlyVisibleConnectionLinePercentage}%"
                stop-color=${input.arrowColor}
                stop-opacity="0" />
              <stop
                offset="100%"
                stop-color=${input.arrowColor}
                stop-opacity="1" />
            </linearGradient>
            <marker
              id=${arrowId}
              orient="auto"
              markerWidth="3"
              markerHeight="4"
              fill-opacity="1"
              refX="4"
              refY="2"
              visibility=${input.entryToVisible || !input.toEntryDimensions ? "visible" : "hidden"}>
              <path d="M0,0 V4 L4,2 Z" fill=${input.arrowColor} />
            </marker>
          </defs>
          <line
            marker-end="url(#${arrowId})"
            stroke=${connectorStroke}
            stroke-width="2"
            stroke-dasharray=${!input.fromEntryIsSource || !input.toEntryIsSource ? DASHED_STROKE_AMOUNT : "none"}
            visibility=${!input.entryFromVisible && !input.entryToVisible ? "hidden" : "visible"}
            style=${Directives.styleMap({ display: showConnectorLine ? "block" : "none" })}
            x1=${fromX}
            y1=${fromY}
            x2=${toX}
            y2=${toY}
            />
          <circle class="entryFromConnector" fill="none" stroke=${input.arrowColor} stroke-width=${CONNECTOR_CIRCLE_STROKE_WIDTH} r=${CONNECTOR_CIRCLE_RADIUS} cx=${fromX} cy=${fromY} visibility=${drawFromEntryConnectorCircle ? "visible" : "hidden"} />
          <circle class="entryToConnector" fill="none" stroke=${input.arrowColor} stroke-width=${CONNECTOR_CIRCLE_STROKE_WIDTH} r=${CONNECTOR_CIRCLE_RADIUS} cx=${toX} cy=${toY} visibility=${drawToEntryConnectorCircle ? "visible" : "hidden"} />
        </svg>
        <div class=${fromHighlightClasses} style=${fromHighlightStyles}></div>
        <div class=${toHighlightClasses} style=${toHighlightStyles}></div>
        <div class="create-link-box" ?hidden=${!isCreationNotStarted}>
          <devtools-icon
            class="create-link-icon"
            style=${createLinkIconStyles}
            jslog=${VisualLogging.action("timeline.annotations.create-entry-link").track({ click: true })}
            @click=${input.onStartCreating}
            name="arrow-right-circle">
          </devtools-icon>
        </div>
      `,
    target
  );
};
var EntriesLinkOverlay = class _EntriesLinkOverlay extends UI.Widget.Widget {
  static #nextId = 0;
  #id;
  #coordinateFrom = { x: 0, y: 0 };
  #fromEntryDimensions = { width: 0, height: 0 };
  #fromEntryCutOff = { cutOffTop: false, cutOffBottom: false, cutOffRight: false };
  #coordinateTo = { x: 0, y: 0 };
  #toEntryDimensions = null;
  #toEntryCutOff = { cutOffTop: false, cutOffBottom: false, cutOffRight: false };
  #entryFromVisible = true;
  #entryToVisible = true;
  #canvasRect = null;
  // These flags let us know if the entry we are drawing from/to are the
  // originals, or if they are the parent, which can happen if an entry is
  // collapsed. We care about this because if the entry is not the source, we
  // draw the border as dashed, not solid.
  #fromEntryIsSource = true;
  #toEntryIsSource = true;
  #arrowHidden = false;
  #linkState = Trace.Types.File.EntriesLinkState.CREATION_NOT_STARTED;
  onStartCreating = () => {
  };
  #view;
  constructor(element, view = DEFAULT_VIEW) {
    super(element);
    this.#id = ++_EntriesLinkOverlay.#nextId;
    this.#view = view;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  set linkState(state) {
    if (this.#linkState === state) {
      return;
    }
    this.#linkState = state;
    this.requestUpdate();
  }
  set canvasRect(rect) {
    if (rect === null) {
      return;
    }
    if (this.#canvasRect && this.#canvasRect.width === rect.width && this.#canvasRect.height === rect.height) {
      return;
    }
    this.#canvasRect = rect;
    this.requestUpdate();
  }
  /**
   * If one entry that is linked is in a collapsed track, we show the outlines
   * but hide only the arrow.
   */
  set hideArrow(shouldHide) {
    if (this.#arrowHidden === shouldHide) {
      return;
    }
    this.#arrowHidden = shouldHide;
    this.requestUpdate();
  }
  set fromEntryCoordinateAndDimensions(fromEntryParams) {
    const cutOffTop = Boolean(fromEntryParams.cutOffTop);
    const cutOffBottom = Boolean(fromEntryParams.cutOffBottom);
    const cutOffRight = Boolean(fromEntryParams.cutOffRight);
    if (this.#coordinateFrom.x === fromEntryParams.x && this.#coordinateFrom.y === fromEntryParams.y && this.#fromEntryDimensions.width === fromEntryParams.length && this.#fromEntryDimensions.height === fromEntryParams.height && this.#fromEntryCutOff.cutOffTop === cutOffTop && this.#fromEntryCutOff.cutOffBottom === cutOffBottom && this.#fromEntryCutOff.cutOffRight === cutOffRight) {
      return;
    }
    this.#coordinateFrom = { x: fromEntryParams.x, y: fromEntryParams.y };
    this.#fromEntryDimensions = { width: fromEntryParams.length, height: fromEntryParams.height };
    this.#fromEntryCutOff = { cutOffTop, cutOffBottom, cutOffRight };
    this.requestUpdate();
  }
  set entriesVisibility(entriesVisibility) {
    if (this.#entryFromVisible === entriesVisibility.fromEntryVisibility && this.#entryToVisible === entriesVisibility.toEntryVisibility) {
      return;
    }
    this.#entryFromVisible = entriesVisibility.fromEntryVisibility;
    this.#entryToVisible = entriesVisibility.toEntryVisibility;
    this.requestUpdate();
  }
  // The arrow might be pointing either to an entry or an empty space.
  // If the dimensions are not passed, it is pointing at an empty space.
  set toEntryCoordinateAndDimensions(toEntryParams) {
    const newDimensions = toEntryParams.length && toEntryParams.height ? { width: toEntryParams.length, height: toEntryParams.height } : null;
    const cutOffTop = Boolean(toEntryParams.cutOffTop);
    const cutOffBottom = Boolean(toEntryParams.cutOffBottom);
    const cutOffRight = Boolean(toEntryParams.cutOffRight);
    if (this.#coordinateTo.x === toEntryParams.x && this.#coordinateTo.y === toEntryParams.y && this.#toEntryDimensions?.width === newDimensions?.width && this.#toEntryDimensions?.height === newDimensions?.height && this.#toEntryCutOff.cutOffTop === cutOffTop && this.#toEntryCutOff.cutOffBottom === cutOffBottom && this.#toEntryCutOff.cutOffRight === cutOffRight) {
      return;
    }
    this.#coordinateTo = { x: toEntryParams.x, y: toEntryParams.y };
    this.#toEntryDimensions = newDimensions;
    this.#toEntryCutOff = { cutOffTop, cutOffBottom, cutOffRight };
    this.requestUpdate();
  }
  set fromEntryIsSource(x) {
    if (x === this.#fromEntryIsSource) {
      return;
    }
    this.#fromEntryIsSource = x;
    this.requestUpdate();
  }
  set toEntryIsSource(x) {
    if (x === this.#toEntryIsSource) {
      return;
    }
    this.#toEntryIsSource = x;
    this.requestUpdate();
  }
  /*
   * Calculates the gradient stop percentage when only one entry is visible.
   * This percentage represents the portion of the line visible within the canvas,
   * used to create a fade effect towards the off-screen entry.
   * When one entry is off-screen, it is impossible to tell where exactly the line
   * is going to. Therefore, to not needlessly take space, the faded line is very short.
   *
   * To achieve this, we need to calculate what percentage of the
   * whole connection the short line is currently occupying and apply
   * that gradient to the visible connection part.
   */
  #partlyVisibleConnectionLinePercentage() {
    if (!this.#canvasRect) {
      return 100;
    }
    const fadedLineLength = 25;
    const lineLength = this.#coordinateTo.x - (this.#coordinateFrom.x + this.#fromEntryDimensions.width);
    const visibleLineFromTotalPercentage = fadedLineLength * 100 / lineLength;
    return visibleLineFromTotalPercentage < 100 ? visibleLineFromTotalPercentage : 100;
  }
  #startCreatingConnection() {
    this.#linkState = Trace.Types.File.EntriesLinkState.PENDING_TO_EVENT;
    this.onStartCreating();
    this.requestUpdate();
  }
  /*
      The entries link overlay is an arrow connecting 2 entries.
      The Entries are drawn by Flamechart and this Overlay is only drawing the arrow between them.
  
      |__entry__|o\      <-- 'from' entry wrapper and the circle connector next to it
                    \    <-- Arrow Connector
                      ➘ o|_____entry______|  <-- 'to' entry wrapper and the circle connector next to it
    */
  performUpdate() {
    const arrowColor = ThemeSupport.ThemeSupport.instance().getComputedValue("--color-text-primary");
    this.#view(
      {
        id: this.#id,
        coordinateFrom: this.#coordinateFrom,
        fromEntryDimensions: this.#fromEntryDimensions,
        fromEntryCutOff: this.#fromEntryCutOff,
        coordinateTo: this.#coordinateTo,
        toEntryDimensions: this.#toEntryDimensions,
        toEntryCutOff: this.#toEntryCutOff,
        entryFromVisible: this.#entryFromVisible,
        entryToVisible: this.#entryToVisible,
        fromEntryIsSource: this.#fromEntryIsSource,
        toEntryIsSource: this.#toEntryIsSource,
        arrowHidden: this.#arrowHidden,
        linkState: this.#linkState,
        partlyVisibleConnectionLinePercentage: this.#partlyVisibleConnectionLinePercentage(),
        arrowColor,
        onStartCreating: this.#startCreatingConnection.bind(this)
      },
      void 0,
      this.contentElement
    );
  }
};

// ../../front_end/panels/timeline/overlays/components/EntryLabelOverlay.ts
var EntryLabelOverlay_exports = {};
__export(EntryLabelOverlay_exports, {
  AIButtonState: () => AIButtonState,
  EntryLabelChangeEvent: () => EntryLabelChangeEvent,
  EntryLabelOverlay: () => EntryLabelOverlay,
  EntryLabelRemoveEvent: () => EntryLabelRemoveEvent,
  LabelAnnotationsConsentDialogVisibilityChange: () => LabelAnnotationsConsentDialogVisibilityChange
});
import "../../../../ui/kit/kit.js";
import "../../../../ui/components/tooltips/tooltips.js";
import "../../../../ui/components/spinners/spinners.js";
import * as Common from "../../../../core/common/common.js";
import * as Host from "../../../../core/host/host.js";
import * as i18n3 from "../../../../core/i18n/i18n.js";
import * as Platform from "../../../../core/platform/platform.js";
import * as Root from "../../../../core/root/root.js";
import * as AiAssistanceModels from "../../../../models/ai_assistance/ai_assistance.js";
import * as Buttons from "../../../../ui/components/buttons/buttons.js";
import * as Dialogs from "../../../../ui/components/dialogs/dialogs.js";
import * as UIHelpers from "../../../../ui/helpers/helpers.js";
import * as UI2 from "../../../../ui/legacy/legacy.js";
import * as ThemeSupport3 from "../../../../ui/legacy/theme_support/theme_support.js";
import { Directives as Directives2, html as html2, nothing, render as render2 } from "../../../../ui/lit/lit.js";
import * as VisualLogging2 from "../../../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/timeline/overlays/components/entryLabelOverlay.css.js
var entryLabelOverlay_css_default = `/*
 * Copyright 2024 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.label-parts-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.label-button-input-wrapper {
  display: flex;
  position: relative;
  overflow: visible;
}

.ai-label-button-wrapper,
.ai-label-disabled-button-wrapper,
.ai-label-loading,
.ai-label-error {
  /* position the button wrapper on the very right of the label */
  position: absolute;
  left: 100%;
  display: flex;
  /* Since the ai-button is a bit bigger than the label, lift it up for it to appear more centered */
  transform: translateY(-3px);
  flex-flow: row nowrap;
  border: none;
  border-radius: var(--sys-shape-corner-large);
  background: var(--sys-color-surface3);
  box-shadow: var(--drop-shadow);
  align-items: center;
  gap: var(--sys-size-4);
  pointer-events: auto;
  transition:
    all var(--sys-motion-duration-medium2) var(--sys-motion-easing-emphasized);

  &.only-pen-wrapper {
    /* when the button wrapper is not hovered, set the max width to only fit the pen icon */
    overflow: hidden;
    width: var(--sys-size-12);
    height: var(--sys-size-12);
  }

  * {
    /* When unhovered, shift the contents left you don't see the border of the .ai-label-button  */
    transform: translateX(-2px);
  }
}

.delete-button {
  display: flex;
  pointer-events: auto;
  position: absolute;
  right: 0;
  top: -5px;
  border-radius: var(--sys-shape-corner-full);
  padding: 0;
  border: none;
  background: var(--sys-color-inverse-surface);
}

.ai-label-loading,
.ai-label-error {
  gap: var(--sys-size-6);
  padding: var(--sys-size-5) var(--sys-size-8);
}

.ai-label-button-wrapper:focus,
.ai-label-button-wrapper:focus-within,
.ai-label-button-wrapper:hover {
  width: auto;
  height: var(--sys-size-13);
  padding: var(--sys-size-3) var(--sys-size-5);
  transform: translateY(-9px); /* -9px is the original -3px minus 6px (coming from the padding adjustment) */

  * {
    transform: translateX(0);
  }
}

.ai-label-button {
  display: flex;
  align-items: center;
  gap: var(--sys-size-4);
  padding: var(--sys-size-3) var(--sys-size-5);
  border: var(--sys-size-1) solid var(--sys-color-primary);
  border-radius: var(--sys-shape-corner-large);

  &.enabled {
    background: var(--sys-color-surface3);
  }

  &.disabled {
    background: var(--sys-color-surface5);
  }

  &:hover {
    background: var(--sys-color-state-hover-on-subtle);
  }
}

.generate-label-text {
  white-space: nowrap;
  color: var(--sys-color-primary);
}

.input-field {
  background-color: var(--sys-color-inverse-surface);
  color: var(--sys-color-cdt-base-container);
  pointer-events: auto;
  border-radius: var(--sys-shape-corner-extra-small);
  white-space: nowrap;
  padding: var(--sys-size-3) var(--sys-size-4);
  font-family: var(--default-font-family);
  font-size: var(--sys-typescale-body2-size);
  font-weight: var(--ref-typeface-weight-medium);
  outline: var(--sys-size-2) solid var(--sys-color-cdt-base-container);
}


/* When the input field is focused we want to style it as a light background so
 * it's clear that the user is in it and can edit the text.
* However we also do this styling when the user's focus is on the GenerateAI
* button (using the :focus-within on the parent). This is so if you open an
* empty annotation, and then tab to the GenerateAI button, the text field
* styling doesn't change. */
.input-field:focus,
.label-parts-wrapper:focus-within .input-field,
.input-field.fake-focus-state {
  background-color: var(--sys-color-cdt-base-container);
  color: var(--sys-color-inverse-surface);
  outline: var(--sys-size-2) solid var(--sys-color-inverse-surface);
}

.connectorContainer {
  overflow: visible;
}

.entry-highlight-wrapper {
  box-sizing: border-box;
  border: var(--sys-size-2) solid var(--sys-color-on-surface);

  &.cut-off-top {
    border-top: none;
  }

  &.cut-off-bottom {
    border-bottom: none;
  }

  &.cut-off-right {
    border-right: none;
  }

  &.cut-off-left {
    border-left: none;
  }
}

/* The tooltip for the AI label generation info */
.info-tooltip-container {
  max-width: var(--sys-size-28);

  button.link {
    cursor: pointer;
    text-decoration: underline;
    border: none;
    padding: 0;
    background: none;
    font: inherit;
    font-weight: var(--ref-typeface-weight-medium);
    display: block;
    margin-top: var(--sys-size-4);
    color: var(--sys-color-primary);
  }
}

/*# sourceURL=${import.meta.resolve("./entryLabelOverlay.css")} */`;

// ../../front_end/panels/timeline/overlays/components/EntryLabelOverlay.ts
var UIStrings2 = {
  /**
   * @description Accessible label for the entry label overlay in the Performance panel.
   */
  entryLabel: "Entry label",
  /**
   * @description Accessible label prompting the user to enter text in an empty entry label field in the Performance panel.
   */
  inputTextPrompt: "Enter an annotation label",
  /**
   * @description Button label for generating an AI-powered entry label in the Performance panel.
   */
  generateLabelButton: "Generate label",
  /**
   * @description Accessible label for the first-run consent dialog for AI annotation suggestions in the Performance panel.
   */
  freDialog: "Get AI-powered annotation suggestions dialog",
  /**
   * @description Accessible label for the tooltip link that opens AI settings in the Performance panel.
   */
  learnMoreAriaLabel: "Learn more about auto annotations in settings",
  /**
   * @description Tooltip text and accessible label for the information button of the AI entry label feature in the Performance panel.
   */
  moreInfoAriaLabel: "More information about this feature"
};
var UIStringsNotTranslate = {
  /**
   * @description Tooltip link for the navigating to "AI innovations" page in settings.
   */
  learnMore: "Learn more in settings",
  /**
   * @description Security disclaimer text displayed when the information icon on a button that generates an AI label is hovered.
   */
  generateLabelSecurityDisclaimer: "The selected call stack is sent to Google. This data may be seen by human reviewers to improve this feature. This is an experimental AI feature and won\u2019t always get it right.",
  /**
   * @description Enterprise users with logging off - Security disclaimer text displayed when the information icon on a button that generates an AI label is hovered.
   */
  generateLabelSecurityDisclaimerLoggingOff: "The selected call stack is sent to Google. This data won\u2019t be used to improve Google\u2019s AI models. Your organization may change these settings at any time. This is an experimental AI feature and won\u2019t always get it right.",
  /**
   * @description The `Generate AI label button` tooltip disclaimer for when the feature is not available and the reason can be checked in settings.
   */
  // eslint-disable-next-line @devtools/l10n-uistrings-sentence-punctuation -- Concatenated with learnMore in the UI to form a multi-sentence message.
  autoAnnotationNotAvailableDisclaimer: "Auto annotations aren\u2019t available.",
  /**
   * @description The `Generate AI label button` tooltip disclaimer for when the feature is not available because the user is offline.
   */
  autoAnnotationNotAvailableOfflineDisclaimer: "Auto annotations aren\u2019t available because you are offline",
  /**
   * @description Header text for the AI-powered annotations suggestions disclaimer dialog.
   */
  freDisclaimerHeader: "Get AI-powered annotation suggestions",
  /**
   * @description Text shown when the AI-powered annotation is being generated.
   */
  generatingLabel: "Generating label",
  /**
   * @description Text shown when the generation of the AI-powered annotation failed.
   */
  generationFailed: "Generation failed",
  /**
   * @description First disclaimer item text for the fre dialog - AI won't always get it right.
   */
  freDisclaimerAiWontAlwaysGetItRight: "This feature uses AI and won\u2019t always get it right",
  /**
   * @description Second disclaimer item text for the fre dialog - trace data is sent to Google.
   */
  freDisclaimerPrivacyDataSentToGoogle: "To generate annotation suggestions, your performance trace is sent to Google. This data may be seen by human reviewers to improve this feature.",
  /**
   * @description Second disclaimer item text for the fre dialog - trace data is sent to Google.
   */
  freDisclaimerPrivacyDataSentToGoogleNoLogging: "To generate annotation suggestions, your performance trace is sent to Google. This data won\u2019t be used to improve Google\u2019s AI models. Your organization may change these settings at any time.",
  /**
   * @description Text for the 'learn more' button displayed in fre.
   */
  learnMoreButton: "Learn more"
};
var AIButtonState = /* @__PURE__ */ ((AIButtonState2) => {
  AIButtonState2["ENABLED"] = "enabled";
  AIButtonState2["DISABLED"] = "disabled";
  AIButtonState2["HIDDEN"] = "hidden";
  AIButtonState2["GENERATION_FAILED"] = "generation_failed";
  AIButtonState2["GENERATING_LABEL"] = "generating_label";
  return AIButtonState2;
})(AIButtonState || {});
var str_2 = i18n3.i18n.registerUIStrings("panels/timeline/overlays/components/EntryLabelOverlay.ts", UIStrings2);
var i18nString2 = i18n3.i18n.getLocalizedString.bind(void 0, str_2);
var lockedString = i18n3.i18n.lockedString;
function isAiAssistanceServerSideLoggingEnabled() {
  return !Root.Runtime.hostConfig.aidaAvailability?.disallowLogging;
}
function renderAITooltip(input, opts) {
  const onLearnMoreClick = (event) => {
    if (event.target instanceof HTMLElement) {
      event.target.closest("devtools-tooltip")?.hidePopover();
    }
    input.onLearnMoreClick();
  };
  return html2`<devtools-tooltip
    variant="rich"
    id=${input.tooltipId}>
      <div class="info-tooltip-container">
        ${opts.textContent} ${opts.includeSettingsButton ? html2`
          <button
            class="link tooltip-link"
            role="link"
            jslog=${VisualLogging2.link("open-ai-settings").track({
    click: true
  })}
            @click=${onLearnMoreClick}
            aria-label=${i18nString2(UIStrings2.learnMoreAriaLabel)}
          >${lockedString(UIStringsNotTranslate.learnMore)}</button>
        ` : nothing}
      </div>
    </devtools-tooltip>`;
}
function renderGeneratingLabelAiButton() {
  return html2`
    <span
      class="ai-label-loading">
      <devtools-spinner></devtools-spinner>
      <span class="generate-label-text">${lockedString(UIStringsNotTranslate.generatingLabel)}</span>
    </span>
  `;
}
function renderAiButton(input) {
  if (input.aiButtonState === "generation_failed" /* GENERATION_FAILED */) {
    return html2`
      <span
        class="ai-label-error">
        <devtools-icon
          class="warning extra-large"
          name="warning"
          style="color: var(--ref-palette-error50)">
        </devtools-icon>
        <span class="generate-label-text">${lockedString(UIStringsNotTranslate.generationFailed)}</span>
      </span>
    `;
  }
  const disclaimer = input.noLogging ? lockedString(UIStringsNotTranslate.generateLabelSecurityDisclaimerLoggingOff) : lockedString(UIStringsNotTranslate.generateLabelSecurityDisclaimer);
  return html2`
    <!-- 'preventDefault' on the AI label button to prevent the label removal on blur  -->
    <span
      class="ai-label-button-wrapper only-pen-wrapper"
      @mousedown=${(e) => e.preventDefault()}>
      <button
        class="ai-label-button enabled"
        @click=${input.onAIButtonClick}
        jslog=${VisualLogging2.link("timeline.annotations.ai-generate-label").track({
    click: true
  })}>
        <devtools-icon
          class="pen-icon extra-large"
          name="pen-spark"
          style="color: var(--icon-primary);">
        </devtools-icon>
        <span class="generate-label-text">${i18nString2(UIStrings2.generateLabelButton)}</span>
      </button>
      <devtools-button
        aria-details=${input.tooltipId}
        class="pen-icon"
        .title=${i18nString2(UIStrings2.moreInfoAriaLabel)}
        .accessibleLabel=${i18nString2(UIStrings2.moreInfoAriaLabel)}
        .iconName=${"info"}
        .variant=${Buttons.Button.Variant.ICON}
        ></devtools-button>
      ${renderAITooltip(input, {
    textContent: disclaimer,
    includeSettingsButton: true
  })}
    </span>
  `;
}
function renderDisabledAiButton(input) {
  const disclaimer = input.isOffline ? lockedString(UIStringsNotTranslate.autoAnnotationNotAvailableOfflineDisclaimer) : lockedString(UIStringsNotTranslate.autoAnnotationNotAvailableDisclaimer);
  return html2`
    <!-- 'preventDefault' on the AI label button to prevent the label removal on blur  -->
    <span
      class="ai-label-disabled-button-wrapper only-pen-wrapper"
      @mousedown=${(e) => e.preventDefault()}>
      <button
        class="ai-label-button disabled"
        ?disabled=${true}
        @click=${input.onAIButtonClick}>
        <devtools-icon
          aria-details=${input.tooltipId}
          class="pen-icon extra-large"
          name="pen-spark"
          style="color: var(--sys-color-state-disabled);">
        </devtools-icon>
      </button>
      ${renderAITooltip(input, {
    textContent: disclaimer,
    includeSettingsButton: !input.isOffline
  })}
    </span>
  `;
}
function renderAiButtonForState(input) {
  switch (input.aiButtonState) {
    case "hidden" /* HIDDEN */:
      return nothing;
    case "enabled" /* ENABLED */:
      return renderAiButton(input);
    case "generating_label" /* GENERATING_LABEL */:
      return renderGeneratingLabelAiButton();
    case "generation_failed" /* GENERATION_FAILED */:
      return renderAiButton(input);
    case "disabled" /* DISABLED */:
      return renderDisabledAiButton(input);
    default:
      Platform.TypeScriptUtilities.assertNever(input.aiButtonState, `Unknown AI button state: ${input.aiButtonState}`);
  }
}
var EntryLabelRemoveEvent = class _EntryLabelRemoveEvent extends Event {
  static eventName = "entrylabelremoveevent";
  constructor() {
    super(_EntryLabelRemoveEvent.eventName);
  }
};
var EntryLabelChangeEvent = class _EntryLabelChangeEvent extends Event {
  constructor(newLabel) {
    super(_EntryLabelChangeEvent.eventName);
    this.newLabel = newLabel;
  }
  newLabel;
  static eventName = "entrylabelchangeevent";
};
var LabelAnnotationsConsentDialogVisibilityChange = class _LabelAnnotationsConsentDialogVisibilityChange extends Event {
  constructor(isVisible) {
    super(_LabelAnnotationsConsentDialogVisibilityChange.eventName, { bubbles: true, composed: true });
    this.isVisible = isVisible;
  }
  isVisible;
  static eventName = "labelannotationsconsentdialogvisiblitychange";
};
var EntryLabelOverlay = class _EntryLabelOverlay extends HTMLElement {
  // The label is angled on the left from the centre of the entry it belongs to.
  // `LABEL_AND_CONNECTOR_SHIFT_LENGTH` specifies how many pixels to the left it is shifted.
  static LABEL_AND_CONNECTOR_SHIFT_LENGTH = 8;
  // Length of the line that connects the label to the entry.
  static LABEL_CONNECTOR_HEIGHT = 7;
  // Set the max label length to avoid labels that could signicantly increase the file size.
  static MAX_LABEL_LENGTH = 100;
  #shadow = this.attachShadow({ mode: "open" });
  // Once a label is bound for deletion, we remove it from the DOM via events
  // that are dispatched. But in the meantime the blur event of the input box
  // can fire, and that triggers a second removal. So we set this flag after
  // the first removal to avoid a duplicate event firing which is a no-op but
  // causes errors when we try to delete an already deleted annotation.
  #isPendingRemoval = false;
  // The label is set to editable when it is double clicked. If the user clicks away from the label box
  // element, the label is set to not editable until it double clicked.s
  #isLabelEditable = true;
  #entryLabelVisibleHeight = null;
  #labelPartsWrapper = null;
  #entryHighlightWrapper = null;
  #inputField = null;
  #connectorLineContainer = null;
  #label;
  #shouldDrawBelowEntry;
  #noLogging;
  #tooltipId = UI2.ARIAUtils.nextId("entry-label-info-tooltip-");
  /**
   * Required to generate a label with AI.
   */
  #callTree = null;
  // Creates or gets the setting if it exists.
  #aiAnnotationsEnabledSetting = Common.Settings.Settings.instance().createSetting("ai-annotations-enabled", false);
  #performanceAnnotations = new AiAssistanceModels.PerformanceAnnotations.PerformanceAnnotations({
    aidaClient: new Host.AidaClient.AidaClient(),
    serverSideLoggingEnabled: isAiAssistanceServerSideLoggingEnabled()
  });
  /**
   * We track this because when the user is in this flow we don't want the
   * empty annotation label to be removed on blur, as we take them to the flow &
   * want to keep the label there for when they come back from the flow having
   * consented, hopefully!
   */
  #inAIConsentDialogFlow = false;
  #currAIButtonState = "hidden" /* HIDDEN */;
  /**
   * The entry label overlay consists of 3 parts - the label part with the label string inside,
   * the line connecting the label to the entry, and a black box around an entry to highlight the entry with a label.
   * ________
   * |_label__|                <-- label part with the label string inside
   *     \
   *      \                   <-- line connecting the label to the entry with a circle at the end
   *       \
   * _______◯_________
   * |_____entry______|         <--- box around an entry
   *
   * `drawLabel` method below draws the first part.
   * `drawConnector` method below draws the second part - the connector line with a circle and the svg container for them.
   * `drawEntryHighlightWrapper` draws the third part.
   * We only rerender the first part if the label changes and the third part if the size of the entry changes.
   * The connector and circle shapes never change so we only draw the second part when the component is created.
   *
   * Otherwise, the entry label overlay object only gets repositioned.
   */
  constructor(label, shouldDrawBelowEntry = false) {
    super();
    this.#render();
    this.#shouldDrawBelowEntry = shouldDrawBelowEntry;
    this.#labelPartsWrapper = this.#shadow.querySelector(".label-parts-wrapper");
    this.#inputField = this.#labelPartsWrapper?.querySelector(".input-field") ?? null;
    this.#connectorLineContainer = this.#labelPartsWrapper?.querySelector(".connectorContainer") ?? null;
    this.#entryHighlightWrapper = this.#labelPartsWrapper?.querySelector(".entry-highlight-wrapper") ?? null;
    this.#label = label;
    this.#noLogging = Root.Runtime.hostConfig.aidaAvailability?.enterprisePolicyValue === Root.Runtime.GenAiEnterprisePolicyValue.ALLOW_WITHOUT_LOGGING;
    this.#drawLabel(label);
    if (label !== "") {
      this.setLabelEditabilityAndRemoveEmptyLabel(false);
    }
    const ariaLabel = label === "" ? i18nString2(UIStrings2.inputTextPrompt) : label;
    this.#inputField?.setAttribute("aria-label", ariaLabel);
    this.#drawConnector();
  }
  /**
   * So we can provide a mocked agent in tests. Do not call this method outside of a test!
   */
  overridePerformanceAnnotationsForTest(performanceAnnotations) {
    this.#performanceAnnotations = performanceAnnotations;
  }
  entryHighlightWrapper() {
    return this.#entryHighlightWrapper;
  }
  #handleLabelInputKeyUp() {
    const labelBoxTextContent = this.#inputField?.textContent?.trim() ?? "";
    if (labelBoxTextContent !== this.#label) {
      this.#label = labelBoxTextContent;
      this.dispatchEvent(new EntryLabelChangeEvent(this.#label));
      this.#inputField?.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    }
    this.#setAIButtonRenderState();
    this.#render();
    this.#inputField?.setAttribute("aria-label", labelBoxTextContent);
  }
  #handleLabelInputKeyDown(event) {
    if (!this.#inputField) {
      return false;
    }
    const allowedKeysAfterReachingLenLimit = [
      "Backspace",
      "Delete",
      "ArrowLeft",
      "ArrowRight"
    ];
    if ((event.key === Platform.KeyboardUtilities.ENTER_KEY || event.key === Platform.KeyboardUtilities.ESCAPE_KEY) && this.#isLabelEditable) {
      this.#inputField.blur();
      this.setLabelEditabilityAndRemoveEmptyLabel(false);
      return false;
    }
    if (this.#inputField.textContent !== null && this.#inputField.textContent.length <= _EntryLabelOverlay.MAX_LABEL_LENGTH) {
      return true;
    }
    if (allowedKeysAfterReachingLenLimit.includes(event.key)) {
      return true;
    }
    if (event.key.length === 1 && event.ctrlKey) {
      return true;
    }
    event.preventDefault();
    return false;
  }
  #handleLabelInputPaste(event) {
    event.preventDefault();
    const clipboardData = event.clipboardData;
    if (!clipboardData || !this.#inputField) {
      return;
    }
    const pastedText = clipboardData.getData("text").replace(/(\r\n|\n|\r)/gm, "");
    const newText = this.#inputField.textContent + pastedText;
    const trimmedText = newText.slice(0, _EntryLabelOverlay.MAX_LABEL_LENGTH + 1);
    this.#inputField.textContent = trimmedText;
    this.#placeCursorAtInputEnd();
  }
  set entryLabelVisibleHeight(entryLabelVisibleHeight) {
    this.#entryLabelVisibleHeight = entryLabelVisibleHeight;
    this.#render();
    if (this.#isLabelEditable) {
      this.#focusInputBox();
    }
    this.#drawLabel();
    this.#drawConnector();
  }
  #drawConnector() {
    if (!this.#connectorLineContainer) {
      console.error("`connectorLineContainer` element is missing.");
      return;
    }
    if (this.#shouldDrawBelowEntry && this.#entryLabelVisibleHeight) {
      const translation = this.#entryLabelVisibleHeight + _EntryLabelOverlay.LABEL_CONNECTOR_HEIGHT;
      this.#connectorLineContainer.style.transform = `translateY(${translation}px) rotate(180deg)`;
    }
    const connector = this.#connectorLineContainer.querySelector("line");
    const circle = this.#connectorLineContainer.querySelector("circle");
    if (!connector || !circle) {
      console.error("Some entry label elements are missing.");
      return;
    }
    this.#connectorLineContainer.setAttribute(
      "width",
      (_EntryLabelOverlay.LABEL_AND_CONNECTOR_SHIFT_LENGTH * 2).toString()
    );
    this.#connectorLineContainer.setAttribute("height", _EntryLabelOverlay.LABEL_CONNECTOR_HEIGHT.toString());
    connector.setAttribute("x1", "0");
    connector.setAttribute("y1", "0");
    connector.setAttribute("x2", _EntryLabelOverlay.LABEL_AND_CONNECTOR_SHIFT_LENGTH.toString());
    connector.setAttribute("y2", _EntryLabelOverlay.LABEL_CONNECTOR_HEIGHT.toString());
    const connectorColor = ThemeSupport3.ThemeSupport.instance().getComputedValue("--color-text-primary");
    connector.setAttribute("stroke", connectorColor);
    connector.setAttribute("stroke-width", "2");
    circle.setAttribute("cx", _EntryLabelOverlay.LABEL_AND_CONNECTOR_SHIFT_LENGTH.toString());
    circle.setAttribute("cy", (_EntryLabelOverlay.LABEL_CONNECTOR_HEIGHT + 1).toString());
    circle.setAttribute("r", "3");
    circle.setAttribute("fill", connectorColor);
  }
  #drawLabel(initialLabel) {
    if (!this.#inputField) {
      console.error("`labelBox`element is missing.");
      return;
    }
    if (typeof initialLabel === "string") {
      this.#inputField.innerText = initialLabel;
    }
    let xTranslation = null;
    let yTranslation = null;
    if (this.#shouldDrawBelowEntry) {
      xTranslation = _EntryLabelOverlay.LABEL_AND_CONNECTOR_SHIFT_LENGTH;
    } else {
      xTranslation = _EntryLabelOverlay.LABEL_AND_CONNECTOR_SHIFT_LENGTH * -1;
    }
    if (this.#shouldDrawBelowEntry && this.#entryLabelVisibleHeight) {
      const verticalTransform = this.#entryLabelVisibleHeight + _EntryLabelOverlay.LABEL_CONNECTOR_HEIGHT * 2 + this.#inputField?.offsetHeight;
      yTranslation = verticalTransform;
    }
    let transformString = "";
    if (xTranslation) {
      transformString += `translateX(${xTranslation}px) `;
    }
    if (yTranslation) {
      transformString += `translateY(${yTranslation}px)`;
    }
    if (transformString.length) {
      this.#inputField.style.transform = transformString;
    }
  }
  #focusInputBox() {
    if (!this.#inputField) {
      console.error("`labelBox` element is missing.");
      return;
    }
    this.#inputField.focus();
  }
  setLabelEditabilityAndRemoveEmptyLabel(editable) {
    if (this.#inAIConsentDialogFlow && editable === false) {
      return;
    }
    if (editable) {
      this.setAttribute("data-user-editing-label", "true");
    } else {
      this.removeAttribute("data-user-editing-label");
    }
    this.#isLabelEditable = editable;
    this.#render();
    if (editable && this.#inputField) {
      this.#placeCursorAtInputEnd();
      this.#focusInputBox();
    }
    const newLabelText = this.#inputField?.textContent?.trim() ?? "";
    if (!editable && newLabelText.length === 0 && !this.#isPendingRemoval) {
      this.#isPendingRemoval = true;
      this.dispatchEvent(new EntryLabelRemoveEvent());
    }
  }
  /**
   * Places the user's cursor at the end of the input. We do this when the user
   * focuses the input with either the keyboard or mouse, and when they paste in
   * text, so that the cursor is placed in a useful position to edit.
   */
  #placeCursorAtInputEnd() {
    if (!this.#inputField) {
      return;
    }
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(this.#inputField);
    range.collapse(false);
    selection?.removeAllRanges();
    selection?.addRange(range);
  }
  set callTree(callTree) {
    this.#callTree = callTree;
    this.#setAIButtonRenderState();
  }
  // Generate the AI label suggestion if:
  // 1. the user has already already seen the fre dialog and confirmed the feature usage
  // or
  // 2. turned on the `generate AI labels` setting through the AI settings panel
  //
  // Otherwise, show the fre dialog with a 'Got it' button that turns the setting on.
  async #handleAiButtonClick() {
    if (this.#aiAnnotationsEnabledSetting.get()) {
      if (!this.#callTree || !this.#inputField) {
        return;
      }
      try {
        this.#currAIButtonState = "generating_label" /* GENERATING_LABEL */;
        UI2.ARIAUtils.LiveAnnouncer.alert(UIStringsNotTranslate.generatingLabel);
        this.#render();
        this.#focusInputBox();
        this.#label = await this.#performanceAnnotations.generateAIEntryLabel(this.#callTree);
        this.dispatchEvent(new EntryLabelChangeEvent(this.#label));
        this.#inputField.innerText = this.#label;
        this.#placeCursorAtInputEnd();
        this.#setAIButtonRenderState();
        this.#render();
      } catch {
        this.#currAIButtonState = "generation_failed" /* GENERATION_FAILED */;
        this.#render();
      }
    } else {
      this.#inAIConsentDialogFlow = true;
      this.#render();
      const hasConsented = await this.#showUserAiFirstRunDialog();
      this.#inAIConsentDialogFlow = false;
      this.setLabelEditabilityAndRemoveEmptyLabel(true);
      if (hasConsented) {
        await this.#handleAiButtonClick();
      }
    }
  }
  /**
   * @returns `true` if the user has now consented, and `false` otherwise.
   */
  async #showUserAiFirstRunDialog() {
    this.dispatchEvent(new LabelAnnotationsConsentDialogVisibilityChange(true));
    const userConsented = await Dialogs.FreDialog.FreDialog.show({
      ariaLabel: i18nString2(UIStrings2.freDialog),
      header: { iconName: "pen-spark", text: lockedString(UIStringsNotTranslate.freDisclaimerHeader) },
      reminderItems: [
        {
          iconName: "psychiatry",
          content: lockedString(UIStringsNotTranslate.freDisclaimerAiWontAlwaysGetItRight)
        },
        {
          iconName: "google",
          content: this.#noLogging ? lockedString(UIStringsNotTranslate.freDisclaimerPrivacyDataSentToGoogleNoLogging) : lockedString(UIStringsNotTranslate.freDisclaimerPrivacyDataSentToGoogle)
        }
      ],
      onLearnMoreClick: () => {
        UIHelpers.openInNewTab("https://developer.chrome.com/docs/devtools/performance/annotations#auto-annotations");
      },
      learnMoreButtonText: UIStringsNotTranslate.learnMoreButton
    });
    this.dispatchEvent(new LabelAnnotationsConsentDialogVisibilityChange(false));
    if (userConsented) {
      this.#aiAnnotationsEnabledSetting.set(true);
    }
    return this.#aiAnnotationsEnabledSetting.get();
  }
  #setAIButtonRenderState() {
    const hasAiExperiment = Boolean(Root.Runtime.hostConfig.devToolsAiGeneratedTimelineLabels?.enabled);
    const aiDisabledByEnterprisePolicy = Root.Runtime.hostConfig.aidaAvailability?.enterprisePolicyValue === Root.Runtime.GenAiEnterprisePolicyValue.DISABLE;
    const dataToGenerateLabelAvailable = this.#callTree !== null;
    const labelIsEmpty = this.#label?.length <= 0;
    if (!hasAiExperiment || aiDisabledByEnterprisePolicy || !dataToGenerateLabelAvailable || !labelIsEmpty) {
      this.#currAIButtonState = "hidden" /* HIDDEN */;
    } else {
      const aiAvailable = Root.Runtime.hostConfig.aidaAvailability?.enabled && !Root.Runtime.hostConfig.aidaAvailability?.blockedByAge && !Root.Runtime.hostConfig.aidaAvailability?.blockedByGeo && navigator.onLine;
      if (aiAvailable) {
        this.#currAIButtonState = "enabled" /* ENABLED */;
      } else {
        this.#currAIButtonState = "disabled" /* DISABLED */;
      }
    }
  }
  #onTooltipLearnMoreClick() {
    void UI2.ViewManager.ViewManager.instance().showView("chrome-ai");
  }
  #handleFocusOutEvent(event) {
    const relatedTarget = event.relatedTarget;
    if (relatedTarget && this.#shadow.contains(relatedTarget)) {
      return;
    }
    this.setLabelEditabilityAndRemoveEmptyLabel(false);
  }
  #render() {
    const inputFieldClasses = Directives2.classMap({
      "input-field": true,
      // When the consent modal pops up, we want the input to look like it has focus so it visually doesn't change.
      // Once the consent flow is closed, we restore focus and maintain the appearance.
      "fake-focus-state": this.#inAIConsentDialogFlow
    });
    render2(
      html2`
        <style>${entryLabelOverlay_css_default}</style>
        <span class="label-parts-wrapper" role="region" aria-label=${i18nString2(UIStrings2.entryLabel)}
          @focusout=${this.#handleFocusOutEvent}
        >
          <span
            class="label-button-input-wrapper">
            <span
              class=${inputFieldClasses}
              role="textbox"
              @focus=${() => {
        this.setLabelEditabilityAndRemoveEmptyLabel(true);
      }}
              @dblclick=${() => {
        this.setLabelEditabilityAndRemoveEmptyLabel(true);
      }}
              @keydown=${this.#handleLabelInputKeyDown}
              @paste=${this.#handleLabelInputPaste}
              @input=${this.#handleLabelInputKeyUp}
              contenteditable=${this.#isLabelEditable ? "plaintext-only" : false}
              jslog=${VisualLogging2.textField("timeline.annotations.entry-label-input").track({ keydown: true, click: true, change: true })}
              tabindex="0"
            ></span>
            ${this.#isLabelEditable && this.#inputField?.innerText !== "" ? html2`
              <button
                class="delete-button"
                @click=${() => this.dispatchEvent(new EntryLabelRemoveEvent())}
                jslog=${VisualLogging2.action("timeline.annotations.delete-entry-label").track({ click: true })}>
              <devtools-icon name="cross" class="small" style="color: var(--color-background);"
              ></devtools-icon>
              </button>
            ` : nothing}
            ${renderAiButtonForState({
        aiButtonState: this.#currAIButtonState,
        noLogging: this.#noLogging,
        isOffline: navigator.onLine === false,
        tooltipId: this.#tooltipId,
        onAIButtonClick: () => void this.#handleAiButtonClick(),
        onLearnMoreClick: this.#onTooltipLearnMoreClick.bind(this)
      })}
          </span>
          <svg class="connectorContainer">
            <line/>
            <circle/>
          </svg>
          <div class="entry-highlight-wrapper"></div>
        </span>`,
      this.#shadow,
      { host: this }
    );
  }
};
customElements.define("devtools-entry-label-overlay", EntryLabelOverlay);

// ../../front_end/panels/timeline/overlays/components/TimeRangeOverlay.ts
var TimeRangeOverlay_exports = {};
__export(TimeRangeOverlay_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW2,
  TimeRangeOverlay: () => TimeRangeOverlay
});
import * as i18n5 from "../../../../core/i18n/i18n.js";
import * as Platform2 from "../../../../core/platform/platform.js";
import * as UI3 from "../../../../ui/legacy/legacy.js";
import { Directives as Directives3, html as html3, render as render3 } from "../../../../ui/lit/lit.js";
import * as VisualLogging3 from "../../../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/timeline/overlays/components/timeRangeOverlay.css.js
var timeRangeOverlay_css_default = `/*
 * Copyright 2024 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope {
    display: flex;
    overflow: hidden;
    flex-direction: column;
    justify-content: flex-end;
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    padding-bottom: 5px;
    /* stylelint-disable-next-line plugin/use_theme_colors */
    background: linear-gradient(
      180deg,
      rgb(255 125 210 / 0%) 0%,
      rgb(255 125 210 / 15%) 85%
    );
    border-color: var(--ref-palette-pink55);
    border-width: 0 var(--sys-size-1) 5px;
    border-style: solid;
    pointer-events: none;
  }

  .range-container {
    display: flex;
    align-items: center;
    flex-direction: column;
    text-align: center;
    box-sizing: border-box;
    pointer-events: all;
    user-select: none;
    color: var(--sys-color-pink);

    &.labelHidden {
      /* Have to use this not display: none so it maintains its width */
      user-select: none;
      pointer-events: none;
      visibility: hidden;
    }

    &.offScreenLeft {
      align-items: flex-start;
      text-align: left;
    }

    &.offScreenRight {
      align-items: flex-end;
      text-align: right;
    }
  }

  .label-text {
    /*
    * The width priority is min-width > max-width > width
    * When the range itself is smaller that 70px, expand 100% to fill the whole width.
    * When the range is wider, only expand the textfield to over 70px
    * if it's needed to fit the label text.
    */
    width: 100%;
    max-width: 70px;
    min-width: fit-content;
    text-overflow: ellipsis;
    overflow: hidden;
    word-break: normal;
    overflow-wrap: anywhere;
    margin-bottom: 3px;
    display: -webkit-box;
    white-space: break-spaces;
    background: var(--sys-color-cdt-base-container);
    line-clamp: 2;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  .duration {
    background: var(--sys-color-cdt-base-container);
  }

  .label-text[contenteditable='true'] {
    outline: none;
    box-shadow: 0 0 0 var(--sys-size-1) var(--ref-palette-pink55);
  }

  .label-text[contenteditable='false'] {
    width: auto;
  }
}

/*# sourceURL=${import.meta.resolve("./timeRangeOverlay.css")} */`;

// ../../front_end/panels/timeline/overlays/components/TimeRangeOverlay.ts
var UIStrings3 = {
  /**
   * @description Accessible label for the time range overlay in the Performance panel.
   */
  timeRange: "Time range"
};
var str_3 = i18n5.i18n.registerUIStrings("panels/timeline/overlays/components/TimeRangeOverlay.ts", UIStrings3);
var i18nString3 = i18n5.i18n.getLocalizedString.bind(void 0, str_3);
function visibleOverlayWidth(overlayRect, canvasRect) {
  const { x: overlayStartX, width } = overlayRect;
  const overlayEndX = overlayStartX + width;
  const canvasStartX = canvasRect.x;
  const canvasEndX = canvasRect.x + canvasRect.width;
  const leftVisible = Math.max(canvasStartX, overlayStartX);
  const rightVisible = Math.min(canvasEndX, overlayEndX);
  return rightVisible - leftVisible;
}
function applyLabelPosition(overlay, rangeContainer, durationBox, options) {
  const { canvasRect, hideLabelIfTooNarrow } = options;
  const paddingForScrollbar = 9;
  rangeContainer.style.margin = "0px";
  const overlayRect = overlay.getBoundingClientRect();
  const labelRect = rangeContainer.getBoundingClientRect();
  const visibleWidth = visibleOverlayWidth(overlayRect, canvasRect) - paddingForScrollbar;
  const durationBoxLength = durationBox.getBoundingClientRect().width;
  if (!durationBoxLength) {
    return false;
  }
  const hideLabel = hideLabelIfTooNarrow && visibleWidth <= durationBoxLength;
  rangeContainer.classList.toggle("labelHidden", hideLabel);
  if (hideLabel) {
    return true;
  }
  const labelLeftMarginToCenter = (overlayRect.width - labelRect.width) / 2;
  const newLabelX = overlayRect.x + labelLeftMarginToCenter;
  const labelOffLeftOfScreen = newLabelX < canvasRect.x;
  const rightBound = canvasRect.x + canvasRect.width;
  const labelRightEdge = overlayRect.x + labelLeftMarginToCenter + labelRect.width;
  const labelOffRightOfScreen = labelRightEdge > rightBound;
  rangeContainer.classList.toggle("offScreenLeft", labelOffLeftOfScreen && !labelOffRightOfScreen);
  rangeContainer.classList.toggle("offScreenRight", labelOffRightOfScreen && !labelOffLeftOfScreen);
  if (labelOffLeftOfScreen) {
    rangeContainer.style.marginLeft = `${Math.abs(canvasRect.x - overlayRect.x) + paddingForScrollbar}px`;
  }
  if (labelOffRightOfScreen) {
    rangeContainer.style.marginRight = `${overlayRect.right - canvasRect.right + paddingForScrollbar}px`;
  }
  return true;
}
var DEFAULT_VIEW2 = (input, output, target) => {
  const handleKeyDown = (event) => {
    if (event.key === Platform2.KeyboardUtilities.ENTER_KEY || event.key === Platform2.KeyboardUtilities.ESCAPE_KEY) {
      event.stopPropagation();
      input.onLabelEditComplete();
      if (event.target instanceof HTMLElement) {
        event.target.blur();
      }
    }
  };
  let rangeContainer;
  let durationBox;
  render3(
    html3`
        <style>${timeRangeOverlay_css_default}</style>
        <span
          class="range-container"
          role="region"
          aria-label=${i18nString3(UIStrings3.timeRange)}
          ${Directives3.ref((el) => {
      rangeContainer = el instanceof HTMLElement ? el : void 0;
    })}
        >
          <span
           class="label-text"
           role="textbox"
           @focusout=${input.onLabelFocusOut}
           @dblclick=${input.onLabelDblClick}
           @keydown=${handleKeyDown}
           @input=${(event) => input.onLabelInput(event.target instanceof HTMLElement ? event.target.textContent ?? "" : "")}
           contenteditable=${input.isLabelEditable ? "plaintext-only" : false}
           aria-label=${input.label}
           .textContent=${Directives3.live(input.label)}
           jslog=${VisualLogging3.textField("timeline.annotations.time-range-label-input").track({ keydown: true, click: true })}
           ${Directives3.ref((el) => {
      if (el instanceof HTMLElement) {
        output.focusLabel = () => el.focus();
      }
    })}
          ></span>
          <span
            class="duration"
            ${Directives3.ref((el) => {
      durationBox = el instanceof HTMLElement ? el : void 0;
    })}
          >${input.durationText}</span>
        </span>
      `,
    target
  );
  const renderedRangeContainer = rangeContainer;
  const renderedDurationBox = durationBox;
  if (renderedRangeContainer && renderedDurationBox) {
    output.positionLabel = (options) => applyLabelPosition(target, renderedRangeContainer, renderedDurationBox, options);
  } else {
    output.positionLabel = () => false;
  }
};
var TimeRangeOverlay = class extends UI3.Widget.Widget {
  #duration = null;
  #canvasRect = null;
  #label = "";
  // The label is set to editable and in focus anytime the label is empty and when the label it is double clicked.
  // If the user clicks away from the selected range element and the label is not empty, the label is set to not editable until it is double clicked.
  #isLabelEditable = true;
  // Focus can only move to the label once the view has made it editable, so
  // the focus waits for the next update.
  #focusLabelOnUpdate = false;
  /**
   * Called with the new label whenever the user edits it.
   */
  onLabelChange = () => {
  };
  /**
   * Called when the user presses Enter or Escape while the label is empty,
   * which removes the time range.
   */
  onRemove = () => {
  };
  #view;
  #viewOutput = {
    focusLabel: () => {
    },
    positionLabel: () => false
  };
  constructor(element, view = DEFAULT_VIEW2) {
    super(element);
    this.#view = view;
    this.requestUpdate();
  }
  /**
   * Sets the label text. A non-empty label makes the label non-editable until
   * the user double clicks it. An empty label makes it editable.
   */
  set label(label) {
    if (label === this.#label) {
      return;
    }
    this.#label = label;
    this.#isLabelEditable = label === "";
    this.requestUpdate();
  }
  set canvasRect(rect) {
    if (rect === null) {
      return;
    }
    if (this.#canvasRect && this.#canvasRect.x === rect.x && this.#canvasRect.width === rect.width) {
      return;
    }
    this.#canvasRect = rect;
    this.requestUpdate();
  }
  set duration(duration) {
    if (duration === this.#duration) {
      return;
    }
    this.#duration = duration;
    this.requestUpdate();
  }
  /**
   * We use this method after the overlay has been positioned in order to move
   * the label as required to keep it on screen.
   *
   * This runs synchronously, rather than through `requestUpdate()`, so that
   * `Overlays` can reposition the label in the same frame as the range. The
   * current state is passed to the view as arguments, rather than through the
   * view input, because the last render may not include it yet.
   */
  updateLabelPositioning() {
    if (!this.#canvasRect) {
      return;
    }
    const measured = this.#viewOutput.positionLabel({
      canvasRect: this.#canvasRect,
      // Do not hide the label when:
      // 1. It is empty (a new range that the user needs to type into).
      // 2. It is currently being edited (`#isLabelEditable` is true). For a
      //    non-empty label, `#isLabelEditable` is true only while the user has
      //    double-clicked to edit the label (or is still typing into an
      //    initially empty label) and has not yet blurred it (`@focusout`
      //    resets `#isLabelEditable` to false).
      hideLabelIfTooNarrow: !this.#isLabelEditable && this.#label.length > 0
    });
    if (!measured) {
      return;
    }
    if (this.#label === "") {
      this.#setLabelEditability(true);
    }
  }
  #setLabelEditability(editable) {
    if (this.#label === "") {
      this.#viewOutput.focusLabel();
      return;
    }
    this.#isLabelEditable = editable;
    this.#focusLabelOnUpdate = editable;
    this.requestUpdate();
  }
  #handleLabelInput(label) {
    if (label !== this.#label) {
      this.#label = label;
      this.onLabelChange(this.#label);
      this.requestUpdate();
    }
  }
  #handleLabelEditComplete() {
    if (this.#label === "") {
      this.onRemove();
    }
  }
  performUpdate() {
    this.#view(
      {
        label: this.#label,
        durationText: this.#duration ? i18n5.TimeUtilities.formatMicroSecondsTime(this.#duration) : "",
        isLabelEditable: this.#isLabelEditable,
        onLabelFocusOut: () => this.#setLabelEditability(false),
        onLabelDblClick: () => this.#setLabelEditability(true),
        onLabelEditComplete: this.#handleLabelEditComplete.bind(this),
        onLabelInput: this.#handleLabelInput.bind(this)
      },
      this.#viewOutput,
      this.contentElement
    );
    this.updateLabelPositioning();
    if (this.#focusLabelOnUpdate) {
      this.#focusLabelOnUpdate = false;
      if (this.#isLabelEditable) {
        this.#viewOutput.focusLabel();
      }
    }
  }
};

// ../../front_end/panels/timeline/overlays/components/TimespanBreakdownOverlay.ts
var TimespanBreakdownOverlay_exports = {};
__export(TimespanBreakdownOverlay_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW3,
  TimespanBreakdownOverlay: () => TimespanBreakdownOverlay
});
import * as i18n7 from "../../../../core/i18n/i18n.js";
import * as UI4 from "../../../../ui/legacy/legacy.js";
import { Directives as Directives4, html as html4, nothing as nothing2, render as render4 } from "../../../../ui/lit/lit.js";

// gen/front_end/panels/timeline/overlays/components/timespanBreakdownOverlay.css.js
var timespanBreakdownOverlay_css_default = `/*
 * Copyright 2024 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .timespan-breakdown-overlay-section {
    pointer-events: auto;
    border: solid;
    border-color: var(--sys-color-on-surface);
    border-width: var(--sys-size-3) var(--sys-size-1) 0;
    align-content: flex-start;
    text-align: center;
    overflow: hidden;
    text-overflow: ellipsis;
    background-image: linear-gradient(180deg, var(--sys-color-on-primary), transparent);
    height: 90%;
    box-sizing: border-box;
    padding-top: var(--sys-size-2);

    .is-below & {
      border-top-width: 0;
      border-bottom-width: var(--sys-size-3);
      align-content: flex-end;
      /* anchor the text at the bottom */
      padding-bottom: var(--sys-size-2);
      padding-top: 0;

      /* re-order so the timestamp is below label */
      .timespan-breakdown-overlay-label {
        display: flex;
        flex-direction: column-reverse;
      }
    }
  }

  .timeline-segment-container {
    display: flex;
    overflow: hidden;
    flex-direction: row;
    justify-content: flex-end;
    align-items: flex-end;
    width: 100%;
    box-sizing: border-box;
    height: 100%;
    max-height: 100px;

    /* Ensure that the first & last sections always have the left/right border */
    /* (disable stylelint because we need the !important to override border
   * styles below + keeping them here is clearer to read) */
    .timespan-breakdown-overlay-section:first-child {
      /* stylelint-disable-next-line declaration-no-important */
      border-left-width: var(--sys-size-1) !important;
    }

    .timespan-breakdown-overlay-section:last-child {
      /* stylelint-disable-next-line declaration-no-important */
      border-right-width: var(--sys-size-1) !important;
    }
  }

  .timeline-segment-container.is-below {
    align-items: flex-start;
  }

  /* Depending on if the number of sections is odd or even, we alternate the
 * heights of the even/odd sections. We do this to ensure that the first item
 * is never a "high" item, because that looks a bit clunky. */
  .timeline-segment-container.even-number-of-sections {
    .timespan-breakdown-overlay-section:nth-child(even) {
      height: 100%;
    }

    .timespan-breakdown-overlay-section:nth-child(odd) {
      border-left-width: 0;
      border-right-width: 0;
    }
  }

  .timeline-segment-container.odd-number-of-sections {
    .timespan-breakdown-overlay-section:nth-child(odd) {
      height: 100%;
    }

    .timespan-breakdown-overlay-section:nth-child(even) {
      border-left-width: 0;
      border-right-width: 0;
    }
  }

  .timespan-breakdown-overlay-label {
    font-family: var(--default-font-family);
    font-size: var(--sys-typescale-body2-size);
    line-height: var(--sys-typescale-body4-line-height);
    font-weight: var(--ref-typeface-weight-medium);
    color: var(--sys-color-on-surface);
    text-align: center;
    box-sizing: border-box;
    width: max-content;
    padding: 0 3px;
    overflow: hidden;
    text-overflow: ellipsis;
    text-wrap: nowrap;

    .duration-text {
      font-size: var(--sys-typescale-body4-size);
      text-overflow: ellipsis;
      overflow: hidden;
      text-wrap: nowrap;
      display: block;
    }

    .discovery-time-ms {
      font-weight: var(--ref-typeface-weight-bold);
    }

    &.labelHidden {
      /* Have to use this not display: none so it maintains its width */
      user-select: none;
      pointer-events: none;
      visibility: hidden;
    }

    &.labelTruncated {
      /* This means the label will show the text that fits with an ellipsis for
     * the overflow */
      max-width: 100%;
    }

    &.offScreenLeft {
      text-align: left;
    }

    &.offScreenRight {
      text-align: right;
    }
  }
}

/*# sourceURL=${import.meta.resolve("./timespanBreakdownOverlay.css")} */`;

// ../../front_end/panels/timeline/overlays/components/TimespanBreakdownOverlay.ts
var renderSection = (section, position) => {
  const style = Directives4.styleMap(
    { left: position ? `${position.left}px` : void 0, width: position ? `${position.width}px` : void 0 }
  );
  const durationText = section.showDuration ? i18n7.TimeUtilities.formatMicroSecondsAsMillisFixed(section.bounds.range) : "";
  const labelText = section.label instanceof HTMLElement ? section.label.textContent || "" : typeof section.label === "string" ? section.label : "";
  const tooltip = labelText ? durationText ? `${durationText} ${labelText}` : labelText : "";
  return html4`
      <div class="timespan-breakdown-overlay-section" style=${style} title=${tooltip}>
        <div class="timespan-breakdown-overlay-label">
          ${section.showDuration ? html4`<span class="duration-text">${durationText}</span> ` : nothing2}
          <span class="section-label-text">${section.label}</span>
        </div>
      </div>`;
};
var DEFAULT_VIEW3 = (input, _output, target) => {
  const style = Directives4.styleMap({
    left: input.left !== null ? `${input.left}px` : void 0,
    width: input.width !== null ? `${input.width}px` : void 0,
    top: input.top !== null ? `${input.top}px` : void 0,
    maxHeight: input.maxHeight !== null ? `${input.maxHeight}px` : void 0,
    position: "relative"
  });
  render4(
    html4`
        <style>${timespanBreakdownOverlay_css_default}</style>
        <div style=${style} class=${input.className}>
          ${input.sections?.map((curr, index) => {
      return renderSection(curr, input.positions[index]);
    })}
        </div>`,
    target,
    { container: { classes: ["devtools-timespan-breakdown-overlay"] } }
  );
};
var TimespanBreakdownOverlay = class extends UI4.Widget.Widget {
  #canvasRect = null;
  #sections = null;
  #sectionsPositions = [];
  #left = null;
  #width = null;
  #maxHeight = null;
  #top = null;
  #view;
  constructor(element, view = DEFAULT_VIEW3) {
    super(element);
    this.#view = view;
    this.requestUpdate();
  }
  set top(top) {
    this.#top = top;
    this.requestUpdate();
  }
  set maxHeight(maxHeight) {
    this.#maxHeight = maxHeight;
    this.requestUpdate();
  }
  set width(width) {
    this.#width = width;
    this.requestUpdate();
  }
  set left(left) {
    this.#left = left;
    this.requestUpdate();
  }
  set isBelowEntry(isBelow) {
    this.element.classList.toggle("is-below", isBelow);
  }
  set canvasRect(rect) {
    if (this.#canvasRect && rect && this.#canvasRect.width === rect.width && this.#canvasRect.height === rect.height) {
      return;
    }
    this.#canvasRect = rect;
    this.requestUpdate();
  }
  set widths(widths) {
    if (widths === this.#sectionsPositions) {
      return;
    }
    this.#sectionsPositions = widths;
    this.requestUpdate();
  }
  set sections(sections) {
    if (sections === this.#sections) {
      return;
    }
    this.#sections = sections;
    this.requestUpdate();
  }
  /**
   * We use this method after the overlay has been positioned in order to move
   * the section label as required to keep it on screen.
   * If the label is off to the left or right, we fix it to that corner and
   * align the text so the label is visible as long as possible.
   */
  checkSectionLabelPositioning() {
    const sections = this.element.querySelectorAll(".timespan-breakdown-overlay-section");
    if (!sections) {
      return;
    }
    for (const section of sections) {
      const label = section.querySelector(".timespan-breakdown-overlay-label");
      if (!label) {
        continue;
      }
      if (!section.title) {
        const durationText = label.querySelector(".duration-text")?.textContent ?? "";
        const labelText = label.querySelector(".section-label-text")?.textContent ?? "";
        section.title = durationText && labelText ? `${durationText} ${labelText}` : durationText || labelText;
      }
      label.classList.remove("labelHidden", "labelTruncated", "offScreenLeft", "offScreenRight");
      label.style.marginLeft = "";
    }
    if (!this.#canvasRect) {
      return;
    }
    const paddingForScrollbar = 9;
    const sectionLayoutData = /* @__PURE__ */ new Map();
    for (const section of sections) {
      const label = section.querySelector(".timespan-breakdown-overlay-label");
      if (!label) {
        continue;
      }
      const sectionRect = section.getBoundingClientRect();
      const labelRect = label.getBoundingClientRect();
      sectionLayoutData.set(section, { sectionRect, labelRect, label });
    }
    const minSectionWidthToShowAnyLabel = 30;
    for (const section of sections) {
      const layoutData = sectionLayoutData.get(section);
      if (!layoutData) {
        break;
      }
      const { labelRect, sectionRect, label } = layoutData;
      const labelHidden = sectionRect.width < minSectionWidthToShowAnyLabel;
      const labelTruncated = sectionRect.width - 5 <= labelRect.width;
      label.classList.toggle("labelHidden", labelHidden);
      label.classList.toggle("labelTruncated", labelTruncated);
      if (labelHidden || labelTruncated) {
        continue;
      }
      const labelLeftMarginToCenter = (sectionRect.width - labelRect.width) / 2;
      const newLabelX = sectionRect.x + labelLeftMarginToCenter;
      const labelOffLeftOfScreen = newLabelX < this.#canvasRect.x;
      label.classList.toggle("offScreenLeft", labelOffLeftOfScreen);
      const rightBound = this.#canvasRect.x + this.#canvasRect.width;
      const labelRightEdge = sectionRect.x + labelLeftMarginToCenter + labelRect.width;
      const labelOffRightOfScreen = labelRightEdge > rightBound;
      label.classList.toggle("offScreenRight", labelOffRightOfScreen);
      if (labelOffLeftOfScreen) {
        label.style.marginLeft = `${Math.abs(this.#canvasRect.x - sectionRect.x) + paddingForScrollbar}px`;
      } else if (labelOffRightOfScreen) {
        const leftMargin = rightBound - labelRect.width - sectionRect.x;
        label.style.marginLeft = `${leftMargin}px`;
      } else {
        label.style.marginLeft = `${labelLeftMarginToCenter}px`;
      }
    }
  }
  performUpdate() {
    let className = "timeline-segment-container";
    if (this.#sections) {
      if (this.#sections.length % 2 === 0) {
        className += " even-number-of-sections";
      } else {
        className += " odd-number-of-sections";
      }
    }
    this.#view({
      sections: this.#sections,
      positions: this.#sectionsPositions,
      left: this.#left,
      width: this.#width,
      top: this.#top,
      maxHeight: this.#maxHeight,
      className
    }, void 0, this.contentElement);
    this.checkSectionLabelPositioning();
  }
};
export {
  EntriesLinkOverlay_exports as EntriesLinkOverlay,
  EntryLabelOverlay_exports as EntryLabelOverlay,
  TimeRangeOverlay_exports as TimeRangeOverlay,
  TimespanBreakdownOverlay_exports as TimespanBreakdownOverlay
};
//# sourceMappingURL=components.js.map
