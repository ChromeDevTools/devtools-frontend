// Copyright 2015 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */

/* The following disable is needed until all the partial view functions are part of one view function */
/* eslint-disable @devtools/no-lit-render-outside-of-view */

import '../../ui/legacy/legacy.js';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, type LitTemplate, nothing, render, svg} from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as PanelsCommon from '../common/common.js';

import {AnimationGroupPreviewUI} from './AnimationGroupPreviewUI.js';
import animationTimelineStyles from './animationTimeline.css.js';
import {AnimationUI} from './AnimationUI.js';

const UIStrings = {
  /**
   * @description Timeline hint text content in the animation timeline of the Animations panel if no effect is shown.
   * Animation effects are the visual effects of an animation on the page.
   */
  noEffectSelected: 'No animation effect selected',
  /**
   * @description Timeline hint text content in the animation timeline of the Animations panel that instructs users to select an effect.
   * Animation effects are the visual effects of an animation on the page.
   */
  selectAnEffectAboveToInspectAnd: 'Select an effect above to inspect and modify',
  /**
   * @description Text to clear everything.
   */
  clearAll: 'Clear all',
  /**
   * @description Screen reader announcement after an animation group is closed.
   */
  animationGroupClosed: 'Animation group closed',
  /**
   * @description Screen reader announcement after all animation groups are cleared.
   */
  animationGroupsCleared: 'All animation groups cleared',
  /**
   * @description Tooltip text that appears when hovering over largeicon pause button in the animation timeline of the Animations panel.
   */
  pauseAll: 'Pause all',
  /**
   * @description Title of the playback rate button listbox.
   */
  playbackRates: 'Playback rates',
  /**
   * @description Text in the animation timeline of the Animations panel.
   * @example {50} PH1
   */
  playbackRatePlaceholder: '{PH1}%',
  /**
   * @description Text of an item that pauses the running task.
   */
  pause: 'Pause',
  /**
   * @description Button title in the animation timeline of the Animations panel.
   * @example {50%} PH1
   */
  setSpeedToS: 'Set speed to {PH1}',
  /**
   * @description Title of Animation previews listbox.
   */
  animationPreviews: 'Animation previews',
  /**
   * @description Empty buffer hint text content in the animation timeline of the Animations panel.
   */
  waitingForAnimations: 'Currently waiting for animations',
  /**
   * @description Empty-state status shown while animation inspection is suspended.
   */
  animationInspectionPaused: 'Animation inspection paused',
  /**
   * @description Empty buffer hint text content in the animation timeline of the Animations panel that explains the panel.
   */
  animationDescription: 'On this page you can inspect and modify animations',
  /**
   * @description Tooltip text that appears when hovering over largeicon replay animation button in the animation timeline of the Animations panel.
   */
  replayTimeline: 'Replay timeline',
  /**
   * @description Text in the animation timeline of the Animations panel.
   */
  resumeAll: 'Resume all',
  /**
   * @description Title of control button in the animation timeline of the Animations panel.
   */
  playTimeline: 'Play timeline',
  /**
   * @description Title of control button in the animation timeline of the Animations panel.
   */
  pauseTimeline: 'Pause timeline',
  /**
   * @description Title of a specific animation preview.
   * @example {1} PH1
   */
  animationPreviewS: 'Animation preview {PH1}',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/animation/AnimationTimeline.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

const {classMap, ifDefined, ref, repeat, styleMap} = Directives;
const {widget, widgetRef} = UI.Widget;
const nodeUIsByNode = new WeakMap<SDK.DOMModel.DOMNode, NodeUI>();
const initializedAnimationRows = new WeakSet<HTMLElement>();

const MIN_TIMELINE_CONTROLS_WIDTH = 120;
const DEFAULT_TIMELINE_CONTROLS_WIDTH = 144;
const MAX_TIMELINE_CONTROLS_WIDTH = 720;
const GRID_OFFSET_LEFT = 12;
const GRID_LABEL_OFFSET_LEFT = GRID_OFFSET_LEFT + 2;

const ANIMATION_EXPLANATION_URL =
    'https://developer.chrome.com/docs/devtools/css/animations' as Platform.DevToolsPath.UrlString;

interface ToolbarViewInput {
  selectedPlaybackRate: number;
  controlsEnabled: boolean;
  playbackControlsEnabled: boolean;
  allPaused: boolean;
  onClearClick: () => void;
  onTogglePauseAllClick: () => void;
  onSetPlaybackRateClick: (playbackRate: number) => void;
}

export interface PreviewViewInput {
  animationGroup: SDK.AnimationModel.AnimationGroup;
  label: string;
  selected: boolean;
  paused: boolean;
  focusable: boolean;
  onRemoveAnimationGroup: () => void;
  onSelectAnimationGroup: () => void;
  onFocusNextGroup: () => void;
  onFocusPreviousGroup: () => void;
}

export interface GridLabel {
  x: number;
  text: string;
}

interface TimelineChromeOutput {
  replayPreview?: (animationGroup: SDK.AnimationModel.AnimationGroup) => void;
  focusPreview?: (animationGroup: SDK.AnimationModel.AnimationGroup) => void;
  animateScrubber?: (width: number, duration: number) => Animation;
  getGridOffsetLeft?: () => number;
}

export interface AnimationRowViewInput {
  key: string;
  createAnimationUI: (container: HTMLElement) => void;
}

export interface NodeRowViewInput {
  key: number;
  /** `undefined` while the node is being resolved, `null` if it could not be resolved. */
  node: SDK.DOMModel.DOMNode|null|undefined;
  linkOptions: PanelsCommon.DOMLinkifier.Options;
  backendNodeId?: string;
  targetId?: string;
  removed: boolean;
  selected: boolean;
  animations: AnimationRowViewInput[];
}

interface ToolbarViewOutput {
  focusClearButton?: () => void;
}

type ToolbarView = (input: ToolbarViewInput, output: ToolbarViewOutput, target: HTMLElement) => void;
// clang-format off
const renderToolbar = (input: ToolbarViewInput, output: ToolbarViewOutput): LitTemplate => {
  const renderPlaybackRateControl = (): LitTemplate => {
    const focusNextPlaybackRateButton = (eventTarget: EventTarget|null, focusPrevious?: boolean): void => {
      const currentPlaybackRateButton = (eventTarget as HTMLElement);
      const currentPlaybackRate = Number(currentPlaybackRateButton.dataset.playbackRate);
      if (Number.isNaN(currentPlaybackRate)) {
        return;
      }

      const currentIndex = GlobalPlaybackRates.indexOf(currentPlaybackRate);
      const nextIndex = focusPrevious ? currentIndex - 1 : currentIndex + 1;
      if (nextIndex < 0 || nextIndex >= GlobalPlaybackRates.length) {
        return;
      }
      const nextPlaybackRate = GlobalPlaybackRates[nextIndex];
      const nextPlaybackRateButton = currentPlaybackRateButton.parentElement?.querySelector(`[data-playback-rate="${nextPlaybackRate}"]`) as HTMLButtonElement | null | undefined;
      if (!nextPlaybackRateButton) {
        return;
      }

      currentPlaybackRateButton.tabIndex = -1;
      nextPlaybackRateButton.tabIndex = 0;
      nextPlaybackRateButton.focus();
    };

    const handleKeyDown = (event: Event): void => {
      const keyboardEvent = (event as KeyboardEvent);
      switch (keyboardEvent.key) {
        case 'ArrowLeft':
        case 'ArrowUp':
          focusNextPlaybackRateButton(event.target, /* focusPrevious */ true);
          break;
        case 'ArrowRight':
        case 'ArrowDown':
          focusNextPlaybackRateButton(event.target);
          break;
      }
    };

    return html`
      <div class="animation-playback-rate-control" role="listbox" aria-label=${i18nString(UIStrings.playbackRates)} @keydown=${handleKeyDown}>
        ${GlobalPlaybackRates.map(playbackRate => {
          const isSelected = input.selectedPlaybackRate === playbackRate;
          const textContent = playbackRate ? i18nString(UIStrings.playbackRatePlaceholder, {PH1: playbackRate * 100}) : i18nString(UIStrings.pause);
          return html`
            <button jslog=${VisualLogging.action().context(`animations.playback-rate-${playbackRate * 100}`).track({
              click: true,
              keydown: 'ArrowUp|ArrowDown|ArrowLeft|ArrowRight',
            })}
            data-playback-rate=${playbackRate}
            .disabled=${!input.playbackControlsEnabled}
            class=${classMap({
              'animation-playback-rate-button': true,
              selected: isSelected,
            })}
            tabindex=${isSelected ? 0 : -1}
            role="option"
            title=${i18nString(UIStrings.setSpeedToS, {PH1: textContent})}
            @click=${() => input.onSetPlaybackRateClick(playbackRate)}>
            ${textContent}
          </button>
          `;
        })}
      </div>
    `;
  };
  const pauseAllTitle = input.allPaused ? i18nString(UIStrings.resumeAll) : i18nString(UIStrings.pauseAll);
  return html`
    <div class="animation-timeline-toolbar-container" role="toolbar" jslog=${VisualLogging.toolbar()}>
      <devtools-toolbar class="animation-timeline-toolbar" role="presentation">
        <devtools-button
          title=${i18nString(UIStrings.clearAll)}
          .accessibleLabel=${i18nString(UIStrings.clearAll)}
          ${ref(element => {
            if (element instanceof HTMLElement) {
              output.focusClearButton = () => element.focus();
            }
          })}
          .iconName=${'clear'}
          .jslogContext=${'animations.clear'}
          .variant=${Buttons.Button.Variant.TOOLBAR}
          .disabled=${!input.controlsEnabled}
          @click=${input.onClearClick}>
        </devtools-button>
        <div class="toolbar-divider"></div>
        <devtools-button
          title=${pauseAllTitle}
          .accessibleLabel=${pauseAllTitle}
          jslog=${
            /* Do not use `.jslogContext` here because we want this to be reported as Toggle */
            VisualLogging.toggle().track({click: true}).context('animations.pause-resume-all')
          }
          .iconName=${'pause'}
          .toggledIconName=${'resume'}
          .variant=${Buttons.Button.Variant.ICON_TOGGLE}
          .toggleType=${Buttons.Button.ToggleType.PRIMARY}
          .toggled=${input.allPaused}
          .disabled=${!input.playbackControlsEnabled}
          @click=${input.onTogglePauseAllClick}>
        </devtools-button>
      </devtools-toolbar>
      ${renderPlaybackRateControl()}
    </div>
  `;
};

const renderGridAndScrubber = (
    gridLines: number[], gridLabels: GridLabel[], scrubberEnabled: boolean,
    scrubberOffset: number|undefined, output: TimelineChromeOutput): LitTemplate => html`
  <svg class="animation-timeline-grid" ${ref(element => {
    output.getGridOffsetLeft = element instanceof SVGElement ? () => element.getBoundingClientRect().left : undefined;
  })}>
    ${gridLines.map(x => svg`
      <rect class="animation-timeline-grid-line" x=${x} y="23" height="100%" width="1"></rect>`)}
    ${gridLabels.map(label => svg`
      <text class="animation-timeline-grid-label" x=${label.x} y="16">${label.text}</text>`)}
  </svg>
  <div class="animation-scrubber"
       ?hidden=${!scrubberEnabled}
       style=${styleMap({
         transform: scrubberOffset === undefined ? undefined : `translateX(${scrubberOffset}px)`,
       })}
       ${ref(element => {
         output.animateScrubber = element instanceof HTMLElement ?
             (width, duration) => element.animate(
                 [{transform: 'translateX(0px)'}, {transform: `translateX(${width}px)`}],
                 {duration, fill: 'forwards'}) :
             undefined;
       })}>
    <div class="animation-scrubber-line">
      <div class="animation-scrubber-head"></div>
    </div>
    <div class="animation-time-overlay"></div>
  </div>`;

const renderTimelineHeader = (
    currentTimeText: string, controlState: ControlState, controlButtonEnabled: boolean,
    scrubberEnabled: boolean, onControlButtonClick: () => void,
    onScrubberDragStart: (clientX: number) => boolean, onScrubberDrag: (clientX: number) => void,
    onScrubberDragEnd: () => void): LitTemplate => {
  let controlButtonIconName: string;
  let controlButtonTitle: string;
  switch (controlState) {
    case ControlState.PLAY:
      controlButtonIconName = 'play';
      controlButtonTitle = i18nString(UIStrings.playTimeline);
      break;
    case ControlState.REPLAY:
      controlButtonIconName = 'replay';
      controlButtonTitle = i18nString(UIStrings.replayTimeline);
      break;
    case ControlState.PAUSE:
      controlButtonIconName = 'pause';
      controlButtonTitle = i18nString(UIStrings.pauseTimeline);
      break;
    default:
      Platform.assertNever(controlState, `Unknown control state: ${controlState}`);
  }
  return html`
    <div class="animation-controls">
      <div class="animation-timeline-current-time monospace">${currentTimeText}</div>
      <devtools-toolbar class="animation-controls-toolbar">
        <devtools-button
          .title=${controlButtonTitle}
          .accessibleLabel=${controlButtonTitle}
          .iconName=${controlButtonIconName}
          .jslogContext=${'animations.play-replay-pause-animation-group'}
          .variant=${controlState === ControlState.PAUSE ?
              Buttons.Button.Variant.TOOLBAR : Buttons.Button.Variant.PRIMARY_TOOLBAR}
          .disabled=${!controlButtonEnabled}
          @click=${onControlButtonClick}>
        </devtools-button>
      </devtools-toolbar>
    </div>
    <div class=${classMap({'animation-grid-header': true, 'scrubber-enabled': scrubberEnabled})}
         jslog=${VisualLogging.timeline('animations.grid-header').track({drag: true, click: true})}
         @pointerdown=${(event: PointerEvent) => UI.UIUtils.elementDragStart(
             event.currentTarget as Element,
             (dragEvent: MouseEvent) => onScrubberDragStart(dragEvent.clientX),
             (dragEvent: MouseEvent) => onScrubberDrag(dragEvent.clientX),
             () => onScrubberDragEnd(), null, event)}>
    </div>`;
};

const renderPreviewBuffer = (
    previews: PreviewViewInput[], output: TimelineChromeOutput): LitTemplate => {
  const previewWidgets = new Map<SDK.AnimationModel.AnimationGroup, AnimationGroupPreviewUI>();
  output.replayPreview = animationGroup => previewWidgets.get(animationGroup)?.replay();
  output.focusPreview = animationGroup => previewWidgets.get(animationGroup)?.focus();
  return html`${repeat(previews, preview => preview.animationGroup, preview => html`
    <div class="preview-ui-container">
      <devtools-widget
        ${widget(AnimationGroupPreviewUI, {
          animationGroup: preview.animationGroup,
          label: preview.label,
          selected: preview.selected,
          paused: preview.paused,
          focusable: preview.focusable,
          onRemoveAnimationGroup: preview.onRemoveAnimationGroup,
          onSelectAnimationGroup: preview.onSelectAnimationGroup,
          onFocusNextGroup: preview.onFocusNextGroup,
          onFocusPreviousGroup: preview.onFocusPreviousGroup,
        })}
        ${widgetRef(AnimationGroupPreviewUI, previewWidget => {
          previewWidgets.set(preview.animationGroup, previewWidget);
        })}>
      </devtools-widget>
    </div>`)}`;
};
// clang-format on

// clang-format off
const renderNodeDescription = (row: NodeRowViewInput): LitTemplate|string => {
  if (row.node === undefined) {
    return nothing;
  }
  if (row.node === null) {
    return '<node>';
  }
  return html`${widget(PanelsCommon.DOMLinkifier.DOMNodeLink, {node: row.node, options: row.linkOptions})}`;
};

const renderNodeRow = (row: NodeRowViewInput): LitTemplate => html`
  <div class=${classMap({
         'animation-node-row': true,
         'animation-node-selected': row.selected,
         'animation-node-removed': row.removed,
       })}
       jslog=${VisualLogging.tableRow('animation-node-row')}
       data-backend-node-id=${ifDefined(row.backendNodeId)}
       data-target-id=${ifDefined(row.targetId)}>
    <div class="animation-node-description" jslog=${VisualLogging.tableCell('description').track({resize: true})}>
      ${renderNodeDescription(row)}
      ${row.removed ? html`<div class="animation-node-removed-overlay"></div>` : nothing}
    </div>
    <div class="animation-node-timeline" role="application"
         jslog=${VisualLogging.tableCell('timeline').track({resize: true})}>
      ${repeat(row.animations, animation => animation.key, animation => html`
        <div class="animation-timeline-row"
          ${ref(element => {
            if (element instanceof HTMLElement && !initializedAnimationRows.has(element)) {
              initializedAnimationRows.add(element);
              animation.createAnimationUI(element);
            }
          })}>
        </div>`)}
    </div>
  </div>`;
// clang-format on

const DEFAULT_TOOLBAR_VIEW: ToolbarView = (input, output, target) => {
  render(renderToolbar(input, output), target, {host: target});
};

const DEFAULT_DURATION = 100;

type PreviewState = Omit<PreviewViewInput, 'animationGroup'|'selected'>;

let animationTimelineInstance: AnimationTimeline;
export class AnimationTimeline extends UI.Widget.VBox implements
    SDK.TargetManager.SDKModelObserver<SDK.AnimationModel.AnimationModel> {
  #gridWrapper: HTMLElement;
  #playbackRate: number;
  #allPaused: boolean;
  #animationsContainer: HTMLElement;
  #previewContainer: HTMLElement;
  #headerContainer: HTMLElement;
  readonly #pausedStatus: HTMLElement;
  #selectedGroup: SDK.AnimationModel.AnimationGroup|null = null;
  #renderQueue!: AnimationUI[];
  #duration: number;
  #timelineControlsWidth: number;
  readonly #nodesMap: Map<number, NodeUI>;
  #uiAnimations: AnimationUI[];
  #groupBuffer: SDK.AnimationModel.AnimationGroup[];
  readonly #previews = new Map<SDK.AnimationModel.AnimationGroup, PreviewState>();
  readonly #viewOutput: TimelineChromeOutput = {};
  readonly #animationsMap: Map<string, SDK.AnimationModel.AnimationImpl>;
  #controlState: ControlState = ControlState.REPLAY;
  #controlButtonEnabled = false;
  #currentTimeText = '';
  #scrubberEnabled = false;
  #scrubberTime?: number;
  #resizeOriginX?: number;
  #redrawing?: boolean;
  #cachedTimelineWidth?: number;
  #scrubberPlayer?: Animation;
  #gridOffsetLeft?: number;
  #originalScrubberTime?: number|null;
  #animationGroupPausedBeforeScrub: boolean;
  #originalMousePosition?: number;
  #timelineControlsResizer: HTMLElement;
  #scrollListenerId?: number|null;
  #collectedGroups: SDK.AnimationModel.AnimationGroup[];
  #createPreviewForCollectedGroupsThrottler = new Common.Throttler.Throttler(10);
  #animationGroupUpdatedThrottler = new Common.Throttler.Throttler(10);

  /** Container & state for rendering `toolbarView` */
  #toolbarViewContainer: HTMLElement;
  #toolbarView: ToolbarView;
  #toolbarViewOutput: ToolbarViewOutput = {};

  constructor(toolbarView: ToolbarView = DEFAULT_TOOLBAR_VIEW) {
    super({
      jslog: `${VisualLogging.panel('animations').track({resize: true})}`,
      useShadowDom: true,
    });
    this.registerRequiredCSS(animationTimelineStyles);

    this.#toolbarView = toolbarView;
    this.element.classList.add('animations-timeline');

    this.#timelineControlsResizer = this.contentElement.createChild('div', 'timeline-controls-resizer');

    this.#gridWrapper = this.contentElement.createChild('div', 'grid-overflow-wrapper');

    this.#playbackRate = 1;
    this.#allPaused = false;
    this.#animationGroupPausedBeforeScrub = false;
    this.#toolbarViewContainer = this.contentElement.createChild('div', 'toolbar-view-container');
    this.#previewContainer = this.contentElement.createChild('div', 'animation-timeline-buffer');
    this.#previewContainer.setAttribute('jslog', `${VisualLogging.section('film-strip')}`);
    UI.ARIAUtils.markAsListBox(this.#previewContainer);
    UI.ARIAUtils.setLabel(this.#previewContainer, i18nString(UIStrings.animationPreviews));
    this.#headerContainer = this.contentElement.createChild('div', 'animation-timeline-header');
    this.#animationsContainer = this.contentElement.createChild('div', 'animation-timeline-rows');
    this.#animationsContainer.setAttribute('jslog', `${VisualLogging.section('animations')}`);
    this.#pausedStatus = this.contentElement.createChild('div', 'animation-timeline-paused');
    this.#pausedStatus.hidden = true;
    this.#pausedStatus.setAttribute('role', 'status');
    const pausedPlaceholder = new UI.EmptyWidget.EmptyWidget(i18nString(UIStrings.animationInspectionPaused));
    pausedPlaceholder.show(this.#pausedStatus);
    const emptyBufferHint = this.contentElement.createChild('div', 'animation-timeline-buffer-hint');
    const noAnimationsPlaceholder = new UI.EmptyWidget.EmptyWidget(
        i18nString(UIStrings.waitingForAnimations), i18nString(UIStrings.animationDescription));
    noAnimationsPlaceholder.link = ANIMATION_EXPLANATION_URL;
    noAnimationsPlaceholder.show(emptyBufferHint);

    const timelineHint = this.contentElement.createChild('div', 'animation-timeline-rows-hint');
    const noEffectSelectedPlaceholder = new UI.EmptyWidget.EmptyWidget(
        i18nString(UIStrings.noEffectSelected), i18nString(UIStrings.selectAnEffectAboveToInspectAnd));
    noEffectSelectedPlaceholder.show(timelineHint);

    this.#duration = DEFAULT_DURATION;
    this.#nodesMap = new Map();
    this.#uiAnimations = [];
    this.#groupBuffer = [];
    this.#collectedGroups = [];
    this.#animationsMap = new Map();

    this.#timelineControlsWidth = DEFAULT_TIMELINE_CONTROLS_WIDTH;
    this.element.style.setProperty('--timeline-controls-width', `${this.#timelineControlsWidth}px`);

    SDK.TargetManager.TargetManager.instance().addModelListener(
        SDK.DOMModel.DOMModel, SDK.DOMModel.Events.NodeRemoved, ev => this.markNodeAsRemoved(ev.data.node), this,
        {scoped: true});
    SDK.TargetManager.TargetManager.instance().observeModels(SDK.AnimationModel.AnimationModel, this, {scoped: true});
    UI.Context.Context.instance().addFlavorChangeListener(SDK.DOMModel.DOMNode, this.nodeChanged, this);

    this.#setupTimelineControlsResizer();
    this.performToolbarViewUpdate();
  }

  static instance(opts?: {forceNew: boolean}): AnimationTimeline {
    if (!animationTimelineInstance || opts?.forceNew) {
      animationTimelineInstance = new AnimationTimeline();
    }
    return animationTimelineInstance;
  }

  #onTimelineControlsResizeStart(clientX: number): boolean {
    this.#resizeOriginX = clientX;
    return true;
  }

  #onTimelineControlsResize(clientX: number): void {
    if (this.#resizeOriginX === undefined) {
      return;
    }

    const newWidth = this.#timelineControlsWidth + clientX - this.#resizeOriginX;
    this.#timelineControlsWidth =
        Math.min(Math.max(newWidth, MIN_TIMELINE_CONTROLS_WIDTH), MAX_TIMELINE_CONTROLS_WIDTH);
    this.#resizeOriginX = clientX;
    this.element.style.setProperty('--timeline-controls-width', this.#timelineControlsWidth + 'px');
    this.onResize();
  }

  #onTimelineControlsResizeEnd(): void {
    this.#resizeOriginX = undefined;
  }

  #setupTimelineControlsResizer(): void {
    UI.UIUtils.installDragHandle(this.#timelineControlsResizer,
                                 (ev: MouseEvent) => this.#onTimelineControlsResizeStart(ev.clientX),
                                 (ev: MouseEvent) => this.#onTimelineControlsResize(ev.clientX),
                                 () => this.#onTimelineControlsResizeEnd(), 'ew-resize');
  }

  get uiAnimations(): AnimationUI[] {
    return this.#uiAnimations;
  }

  get groupBuffer(): SDK.AnimationModel.AnimationGroup[] {
    return this.#groupBuffer;
  }

  override wasShown(): void {
    super.wasShown();
    SDK.TargetManager.TargetManager.instance().addEventListener(SDK.TargetManager.Events.SUSPEND_STATE_CHANGED,
                                                                this.#updateSuspendedState, this);
    this.#updateSuspendedState();
    for (const animationModel of SDK.TargetManager.TargetManager.instance().models(
             SDK.AnimationModel.AnimationModel, {scoped: true})) {
      this.#addExistingAnimationGroups(animationModel);
      this.addEventListeners(animationModel);
    }
    this.requestUpdate();
  }

  override willHide(): void {
    super.willHide();
    SDK.TargetManager.TargetManager.instance().removeEventListener(SDK.TargetManager.Events.SUSPEND_STATE_CHANGED,
                                                                   this.#updateSuspendedState, this);
    for (const animationModel of SDK.TargetManager.TargetManager.instance().models(
             SDK.AnimationModel.AnimationModel, {scoped: true})) {
      this.removeEventListeners(animationModel);
    }
  }

  #updateSuspendedState(): void {
    this.performToolbarViewUpdate();
    this.requestUpdate();
  }

  #addExistingAnimationGroups(animationModel: SDK.AnimationModel.AnimationModel): void {
    for (const animationGroup of animationModel.animationGroups.values()) {
      if (this.#previews.has(animationGroup)) {
        continue;
      }

      void this.addAnimationGroup(animationGroup);
    }
  }

  #showPanelInDrawer(): void {
    const viewManager = UI.ViewManager.ViewManager.instance();
    viewManager.moveView('animations', 'drawer-view', {
      shouldSelectTab: true,
      overrideSaving: true,
    });
  }

  async revealAnimationGroup(animationGroup: SDK.AnimationModel.AnimationGroup): Promise<void> {
    if (!this.#previews.has(animationGroup)) {
      await this.addAnimationGroup(animationGroup);
    }

    this.#showPanelInDrawer();
    return await this.selectAnimationGroup(animationGroup);
  }

  modelAdded(animationModel: SDK.AnimationModel.AnimationModel): void {
    if (this.isShowing()) {
      this.addEventListeners(animationModel);
    }
  }

  modelRemoved(animationModel: SDK.AnimationModel.AnimationModel): void {
    this.removeEventListeners(animationModel);
  }

  private addEventListeners(animationModel: SDK.AnimationModel.AnimationModel): void {
    animationModel.addEventListener(SDK.AnimationModel.Events.AnimationGroupStarted, this.animationGroupStarted, this);
    animationModel.addEventListener(SDK.AnimationModel.Events.AnimationGroupUpdated, this.animationGroupUpdated, this);
    animationModel.addEventListener(SDK.AnimationModel.Events.ModelReset, this.reset, this);
  }

  private removeEventListeners(animationModel: SDK.AnimationModel.AnimationModel): void {
    animationModel.removeEventListener(
        SDK.AnimationModel.Events.AnimationGroupStarted, this.animationGroupStarted, this);
    animationModel.removeEventListener(
        SDK.AnimationModel.Events.AnimationGroupUpdated, this.animationGroupUpdated, this);
    animationModel.removeEventListener(SDK.AnimationModel.Events.ModelReset, this.reset, this);
  }

  private nodeChanged(): void {
    for (const nodeUI of this.#nodesMap.values()) {
      nodeUI.nodeChanged();
    }
    this.requestUpdate();
  }

  #isVariablePlaybackRateSupported(): boolean {
    return !this.#selectedGroup?.isScrollDriven();
  }

  override performUpdate(): void {
    const {gridLines, gridLabels} = this.computeGrid();
    const scrubberOffset = this.#scrubberTime === undefined ? undefined : this.#scrubberTime * this.pixelTimeRatio();
    render(renderGridAndScrubber(gridLines, gridLabels, this.#scrubberEnabled, scrubberOffset, this.#viewOutput),
           this.#gridWrapper);
    const previews =
        [...this.#previews].map(([animationGroup, preview]) =>
                                    ({...preview, animationGroup, selected: animationGroup === this.#selectedGroup}));
    render(renderPreviewBuffer(previews, this.#viewOutput), this.#previewContainer);
    render(renderTimelineHeader(this.#currentTimeText, this.#controlState, this.#controlButtonEnabled,
                                this.#scrubberEnabled, () => this.controlButtonToggle(),
                                clientX => this.scrubberDragStart(clientX), clientX => this.scrubberDragMove(clientX),
                                () => this.scrubberDragEnd()),
           this.#headerContainer);
    const nodeRows = [...this.#nodesMap].map(([key, nodeUI]) => nodeUI.toViewInput(key));
    render(html`${repeat(nodeRows, row => row.key, renderNodeRow)}`, this.#animationsContainer);
    const suspended = SDK.TargetManager.TargetManager.instance().allTargetsSuspended();
    this.element.classList.toggle('suspended', suspended);
    this.#pausedStatus.hidden = !suspended;
  }

  private performToolbarViewUpdate(): void {
    const controlsEnabled = !SDK.TargetManager.TargetManager.instance().allTargetsSuspended();
    this.#toolbarView(
        {
          selectedPlaybackRate: this.#playbackRate,
          controlsEnabled,
          playbackControlsEnabled: controlsEnabled && this.#isVariablePlaybackRateSupported(),
          allPaused: this.#allPaused,
          onClearClick: () => {
            Host.userMetrics.actionTaken(Host.UserMetrics.Action.AnimationGroupsCleared);
            const hadAnimationGroups = this.#groupBuffer.length > 0;
            this.reset();
            if (hadAnimationGroups) {
              UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.animationGroupsCleared));
            }
          },
          onTogglePauseAllClick: () => {
            this.#allPaused = !this.#allPaused;
            Host.userMetrics.actionTaken(
                this.#allPaused ? Host.UserMetrics.Action.AnimationsPaused : Host.UserMetrics.Action.AnimationsResumed,
            );
            this.setPlaybackRate(this.#playbackRate);
          },
          onSetPlaybackRateClick: (playbackRate: number) => {
            this.setPlaybackRate(playbackRate);
          },
        },
        this.#toolbarViewOutput, this.#toolbarViewContainer);
  }

  private setPlaybackRate(playbackRate: number): void {
    this.#playbackRate = playbackRate;
    for (const animationModel of SDK.TargetManager.TargetManager.instance().models(
             SDK.AnimationModel.AnimationModel, {scoped: true})) {
      animationModel.setPlaybackRate(this.#allPaused ? 0 : this.#playbackRate);
    }
    Host.userMetrics.actionTaken(Host.UserMetrics.Action.AnimationsPlaybackRateChanged);
    if (this.#scrubberPlayer) {
      this.#scrubberPlayer.playbackRate = this.effectivePlaybackRate();
    }

    this.performToolbarViewUpdate();
  }

  private controlButtonToggle(): void {
    if (this.#controlState === ControlState.PLAY) {
      this.togglePause(false);
    } else if (this.#controlState === ControlState.REPLAY) {
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.AnimationGroupReplayed);
      this.replay();
    } else {
      this.togglePause(true);
    }
  }

  private updateControlButton(): void {
    this.#controlButtonEnabled =
        Boolean(this.#selectedGroup) && this.hasAnimationGroupActiveNodes() && this.#isVariablePlaybackRateSupported();
    if (this.#selectedGroup && this.#selectedGroup.paused()) {
      this.#controlState = ControlState.PLAY;
    } else if (!this.#scrubberPlayer || !this.#scrubberPlayer.currentTime ||
               typeof this.#scrubberPlayer.currentTime !== 'number' ||
               this.#scrubberPlayer.currentTime >= this.duration()) {
      this.#controlState = ControlState.REPLAY;
    } else {
      this.#controlState = ControlState.PAUSE;
    }
    this.requestUpdate();
  }

  private effectivePlaybackRate(): number {
    return (this.#allPaused || (this.#selectedGroup && this.#selectedGroup.paused())) ? 0 : this.#playbackRate;
  }

  private togglePause(pause: boolean): void {
    if (this.#selectedGroup) {
      this.#selectedGroup.togglePause(pause);
      const preview = this.#previews.get(this.#selectedGroup);
      if (preview) {
        preview.paused = pause;
        this.requestUpdate();
      }
    }
    if (this.#scrubberPlayer) {
      this.#scrubberPlayer.playbackRate = this.effectivePlaybackRate();
    }
    this.updateControlButton();
  }

  private replay(): void {
    if (!this.#selectedGroup || !this.hasAnimationGroupActiveNodes() || !this.#isVariablePlaybackRateSupported()) {
      return;
    }
    this.#selectedGroup.seekTo(0);
    this.animateTime(0);
    this.updateControlButton();
  }

  duration(): number {
    return this.#duration;
  }

  setDuration(duration: number): void {
    this.#duration = duration;
    this.scheduleRedraw();
  }

  private clearTimeline(): void {
    if (this.#selectedGroup && this.#scrollListenerId) {
      void this.#selectedGroup.scrollNode().then((node: SDK.AnimationModel.AnimationDOMNode|null) => {
        void node?.removeScrollEventListener(this.#scrollListenerId as number);
        this.#scrollListenerId = undefined;
      });
    }

    this.#uiAnimations = [];
    this.#nodesMap.clear();
    this.#animationsMap.clear();
    this.#duration = DEFAULT_DURATION;
    this.#scrubberEnabled = false;
    this.#scrubberTime = undefined;
    this.#selectedGroup = null;
    if (this.#scrubberPlayer) {
      this.#scrubberPlayer.cancel();
    }
    this.#scrubberPlayer = undefined;
    this.clearCurrentTimeText();
    this.updateControlButton();
  }

  private reset(): void {
    this.clearTimeline();
    this.setPlaybackRate(this.#playbackRate);

    for (const group of this.#groupBuffer) {
      group.forget();
    }
    this.#groupBuffer = [];
    this.#collectedGroups = [];
    this.clearPreviews();
  }

  private animationGroupStarted({data}: Common.EventTarget.EventTargetEvent<SDK.AnimationModel.AnimationGroup>): void {
    void this.addAnimationGroup(data);
  }

  scheduledRedrawAfterAnimationGroupUpdatedForTest(): void {
  }

  private animationGroupUpdated({
    data: group,
  }: Common.EventTarget.EventTargetEvent<SDK.AnimationModel.AnimationGroup>): void {
    if (!this.#previews.has(group)) {
      void this.addAnimationGroup(group);
      return;
    }

    void this.#animationGroupUpdatedThrottler.schedule(async () => {
      if (this.#previews.has(group)) {
        this.#viewOutput.replayPreview?.(group);
      }

      if (this.#selectedGroup !== group) {
        return;
      }

      if (group.isScrollDriven()) {
        const animationNode = await group.scrollNode();
        if (animationNode) {
          const scrollRange = group.scrollOrientation() === Protocol.DOM.ScrollOrientation.Vertical ?
              await animationNode.verticalScrollRange() :
              await animationNode.horizontalScrollRange();
          const scrollOffset = group.scrollOrientation() === Protocol.DOM.ScrollOrientation.Vertical ?
              await animationNode.scrollTop() :
              await animationNode.scrollLeft();
          if (scrollRange !== null) {
            this.setDuration(scrollRange);
          }

          if (scrollOffset !== null) {
            this.setCurrentTimeText(scrollOffset);
            this.setTimelineScrubberPosition(scrollOffset);
          }
        }
      } else {
        this.setDuration(group.finiteDuration());
      }

      this.updateControlButton();
      this.scheduleRedraw();

      this.scheduledRedrawAfterAnimationGroupUpdatedForTest();
    });
  }

  private clearPreviews(): void {
    this.#previews.clear();
    this.requestUpdate();
  }

  private createPreview(group: SDK.AnimationModel.AnimationGroup): void {
    this.#previews.set(group, {
      label: i18nString(UIStrings.animationPreviewS, {PH1: this.#groupBuffer.length + 1}),
      paused: false,
      focusable: false,
      onRemoveAnimationGroup: () => {
        this.removeAnimationGroup(group);
      },
      onSelectAnimationGroup: () => {
        void this.selectAnimationGroup(group);
      },
      onFocusNextGroup: () => {
        this.focusNextGroup(group);
      },
      onFocusPreviousGroup: () => {
        this.focusNextGroup(group, /* focusPrevious */ true);
      },
    });

    this.#groupBuffer.push(group);

    // If this is the first preview attached, we want it to be focusable directly.
    // Otherwise, we don't want the previews to be focusable via Tabbing and manage
    // their focus via arrow keys.
    if (this.#previews.size === 1) {
      const preview = this.#previews.get(this.#groupBuffer[0]);
      if (preview) {
        preview.focusable = true;
      }
    }
    this.requestUpdate();
  }

  previewsCreatedForTest(): void {
  }

  scrubberOnFinishForTest(): void {
  }

  private createPreviewForCollectedGroups(): void {
    this.#collectedGroups.sort((a, b) => {
      // Scroll driven animations are rendered first.
      if (a.isScrollDriven() && !b.isScrollDriven()) {
        return -1;
      }
      if (!a.isScrollDriven() && b.isScrollDriven()) {
        return 1;
      }

      // Then compare the start times for the same type of animations.
      if (a.startTime() !== b.startTime()) {
        return a.startTime() - b.startTime();
      }

      // If the start times are the same, the one with the more animations take precedence.
      return a.animations.length - b.animations.length;
    });

    for (const group of this.#collectedGroups) {
      this.createPreview(group);
    }

    this.#collectedGroups = [];
    this.previewsCreatedForTest();
  }

  private addAnimationGroup(group: SDK.AnimationModel.AnimationGroup): Promise<void> {
    if (this.#previews.has(group)) {
      if (this.#selectedGroup === group) {
        this.syncScrubber();
      } else {
        this.#viewOutput.replayPreview?.(group);
      }
      return Promise.resolve();
    }

    this.#groupBuffer.sort((left, right) => left.startTime() - right.startTime());

    // Discard oldest groups from buffer if necessary
    const groupsToDiscard = [];
    const bufferSize = this.width() / 50;
    while (this.#groupBuffer.length > bufferSize) {
      const toDiscard = this.#groupBuffer.splice(this.#groupBuffer[0] === this.#selectedGroup ? 1 : 0, 1);
      groupsToDiscard.push(toDiscard[0]);
    }
    for (const g of groupsToDiscard) {
      if (!this.#previews.has(g)) {
        continue;
      }
      this.#previews.delete(g);
      g.forget();
      this.requestUpdate();
    }

    // Batch creating preview for arrivals happening closely together to ensure
    // stable UI sorting in the preview container.
    if (!this.#collectedGroups.includes(group)) {
      this.#collectedGroups.push(group);
    }
    return this.#createPreviewForCollectedGroupsThrottler.schedule(
        () => Promise.resolve(this.createPreviewForCollectedGroups()));
  }

  private focusNextGroup(group: SDK.AnimationModel.AnimationGroup, focusPrevious?: boolean): void {
    const currentGroupIndex = this.#groupBuffer.indexOf(group);
    const nextIndex = focusPrevious ? currentGroupIndex - 1 : currentGroupIndex + 1;
    if (nextIndex < 0 || nextIndex >= this.#groupBuffer.length) {
      return;
    }
    const nextGroup = this.#groupBuffer[nextIndex];
    const preview = this.#previews.get(nextGroup);
    if (preview) {
      preview.focusable = true;
      this.#viewOutput.focusPreview?.(nextGroup);
    }

    const previousPreview = this.#previews.get(group);
    if (previousPreview) {
      previousPreview.focusable = false;
    }
    this.requestUpdate();
  }

  private removeAnimationGroup(group: SDK.AnimationModel.AnimationGroup): void {
    const currentGroupIndex = this.#groupBuffer.indexOf(group);

    Platform.ArrayUtilities.removeElement(this.#groupBuffer, group);
    this.#previews.delete(group);
    group.forget();
    UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.animationGroupClosed));
    if (this.#selectedGroup === group) {
      this.clearTimeline();
    }
    this.requestUpdate();

    if (this.#groupBuffer.length === 0) {
      this.#toolbarViewOutput.focusClearButton?.();
      return;
    }
    const nextGroup = currentGroupIndex >= this.#groupBuffer.length ? this.#groupBuffer[this.#groupBuffer.length - 1] :
                                                                      this.#groupBuffer[currentGroupIndex];
    const nextPreview = this.#previews.get(nextGroup);
    if (nextPreview) {
      nextPreview.focusable = true;
      this.#viewOutput.focusPreview?.(nextGroup);
    }
  }

  private clearCurrentTimeText(): void {
    this.#currentTimeText = '';
    this.requestUpdate();
  }

  private setCurrentTimeText(time: number): void {
    if (!this.#selectedGroup) {
      return;
    }

    this.#currentTimeText =
        this.#selectedGroup?.isScrollDriven() ? `${time.toFixed(0)}px` : i18n.TimeUtilities.millisToString(time);
    this.requestUpdate();
  }

  private async selectAnimationGroup(group: SDK.AnimationModel.AnimationGroup): Promise<void> {
    if (this.#selectedGroup === group) {
      this.togglePause(false);
      this.replay();
      return;
    }
    this.clearTimeline();
    this.#selectedGroup = group;
    this.requestUpdate();

    if (group.isScrollDriven()) {
      const animationNode = await group.scrollNode();
      if (!animationNode) {
        throw new Error('Scroll container is not found for the scroll driven animation');
      }

      const scrollRange = group.scrollOrientation() === Protocol.DOM.ScrollOrientation.Vertical ?
          await animationNode.verticalScrollRange() :
          await animationNode.horizontalScrollRange();
      const scrollOffset = group.scrollOrientation() === Protocol.DOM.ScrollOrientation.Vertical ?
          await animationNode.scrollTop() :
          await animationNode.scrollLeft();
      if (typeof scrollRange !== 'number' || typeof scrollOffset !== 'number') {
        throw new Error('Scroll range or scroll offset is not resolved for the scroll driven animation');
      }

      this.#scrollListenerId = await animationNode.addScrollEventListener(({scrollTop, scrollLeft}) => {
        const offset = group.scrollOrientation() === Protocol.DOM.ScrollOrientation.Vertical ? scrollTop : scrollLeft;
        this.setCurrentTimeText(offset);
        this.setTimelineScrubberPosition(offset);
      });
      this.setDuration(scrollRange);
      this.setCurrentTimeText(scrollOffset);
      this.setTimelineScrubberPosition(scrollOffset);
    } else {
      this.setDuration(group.finiteDuration());
    }
    this.performToolbarViewUpdate();

    // Wait for all animations to be added and nodes to be resolved
    // until we schedule a redraw.
    await Promise.all(group.animations().map(anim => this.addAnimation(anim)));
    if (this.#selectedGroup !== group) {
      return;
    }
    this.scheduleRedraw();
    this.togglePause(false);
    if (this.hasAnimationGroupActiveNodes()) {
      this.#scrubberEnabled = true;
      this.requestUpdate();
    }
    await this.updateComplete;
    if (this.#selectedGroup !== group) {
      return;
    }
    this.replay();

    Host.userMetrics.actionTaken(Host.UserMetrics.Action.AnimationGroupSelected);
    if (this.#selectedGroup.isScrollDriven()) {
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.ScrollDrivenAnimationGroupSelected);
    }
    this.animationGroupSelectedForTest();
  }

  animationGroupSelectedForTest(): void {
  }

  private async addAnimation(animation: SDK.AnimationModel.AnimationImpl): Promise<void> {
    const backendNodeId = animation.source().backendNodeId();
    let nodeUI = this.#nodesMap.get(backendNodeId);
    if (!nodeUI) {
      nodeUI = new NodeUI();
      this.#nodesMap.set(backendNodeId, nodeUI);
    }
    const animationNodeUI = nodeUI;
    // The `AnimationUI` renders imperatively into the row container that the
    // view provides once the row is rendered.
    nodeUI.addAnimation(animation, (container: HTMLElement) => {
      if (this.#nodesMap.get(backendNodeId) !== animationNodeUI) {
        return;
      }
      const uiAnimation = new AnimationUI(animation, this, container);
      uiAnimation.setNode(animationNodeUI.resolvedNode ?? null);
      this.#uiAnimations.push(uiAnimation);
      this.scheduleRedraw();
    });
    this.#animationsMap.set(animation.id(), animation);
    this.requestUpdate();

    const node = await animation.source().deferredNode().resolvePromise();
    for (const uiAnimation of this.#uiAnimations) {
      if (uiAnimation.animation() === animation) {
        uiAnimation.setNode(node);
      }
    }
    if (this.#nodesMap.get(backendNodeId) === nodeUI) {
      nodeUI.nodeResolved(node);
      if (node) {
        nodeUIsByNode.set(node, nodeUI);
      }
      this.requestUpdate();
    }
  }

  private markNodeAsRemoved(node: SDK.DOMModel.DOMNode): void {
    nodeUIsByNode.get(node)?.nodeRemoved();

    // Mark nodeUIs of pseudo elements of the node as removed for instance, for view transitions.
    for (const pseudoElements of node.pseudoElements().values()) {
      pseudoElements.forEach(pseudoElement => this.markNodeAsRemoved(pseudoElement));
    }

    // Mark nodeUIs of children as node removed.
    node.children()?.forEach(child => {
      this.markNodeAsRemoved(child);
    });

    // If the user already has a selected animation group and
    // some of the nodes are removed, we check whether all the nodes
    // are removed for the currently selected animation. If that's the case
    // we remove the scrubber and update control button to be disabled.
    if (!this.hasAnimationGroupActiveNodes()) {
      this.#scrubberEnabled = false;
      this.#scrubberPlayer?.cancel();
      this.#scrubberPlayer = undefined;
      this.clearCurrentTimeText();
      this.updateControlButton();
    }
    this.requestUpdate();
  }

  private hasAnimationGroupActiveNodes(): boolean {
    for (const nodeUI of this.#nodesMap.values()) {
      if (nodeUI.hasActiveNode()) {
        return true;
      }
    }

    return false;
  }

  private computeGrid(): {gridLines: number[], gridLabels: GridLabel[]} {
    const gridLines: number[] = [];
    const gridLabels: GridLabel[] = [];
    const isScrollDriven = this.#selectedGroup?.isScrollDriven();
    // For scroll driven animations, show divider lines for each 10% progres.
    // For time based animations, show divider lines for each 250ms progress.
    const gridSize = isScrollDriven ? this.duration() / 10 : 250;
    if (gridSize <= 0) {
      return {gridLines, gridLabels};
    }
    let lastDraw: number|undefined = undefined;
    for (let time = 0; time < this.duration(); time += gridSize) {
      gridLines.push(time * this.pixelTimeRatio() + GRID_OFFSET_LEFT);
    }
    for (let time = 0; time < this.duration(); time += gridSize) {
      const gridWidth = time * this.pixelTimeRatio();
      if (lastDraw === undefined || gridWidth - lastDraw > 50) {
        lastDraw = gridWidth;
        gridLabels.push({
          x: gridWidth + GRID_LABEL_OFFSET_LEFT,
          text: isScrollDriven ? `${time.toFixed(0)}px` : i18n.TimeUtilities.millisToString(time),
        });
      }
    }
    return {gridLines, gridLabels};
  }

  scheduleRedraw(): void {
    this.requestUpdate();
    this.#renderQueue = [];
    for (const ui of this.#uiAnimations) {
      this.#renderQueue.push(ui);
    }
    if (this.#redrawing) {
      return;
    }
    this.#redrawing = true;
    this.element.window().requestAnimationFrame(this.render.bind(this));
  }

  private render(timestamp?: number): void {
    while (this.#renderQueue.length && (!timestamp || window.performance.now() - timestamp < 50)) {
      const animationUI = this.#renderQueue.shift();
      if (animationUI) {
        animationUI.redraw();
      }
    }
    if (this.#renderQueue.length) {
      this.element.window().requestAnimationFrame(this.render.bind(this));
    } else {
      this.#redrawing = undefined;
    }
  }

  override onResize(): void {
    this.#cachedTimelineWidth = Math.max(0, this.contentElement.offsetWidth - this.#timelineControlsWidth) || 0;
    this.scheduleRedraw();
    if (this.#scrubberPlayer) {
      this.syncScrubber();
    }
    this.#gridOffsetLeft = undefined;
  }

  width(): number {
    return this.#cachedTimelineWidth || 0;
  }

  private syncScrubber(): void {
    if (!this.#selectedGroup || !this.hasAnimationGroupActiveNodes()) {
      return;
    }
    void this.#selectedGroup.currentTimePromise()
        .then(this.animateTime.bind(this))
        .then(this.updateControlButton.bind(this));
  }

  private animateTime(currentTime: number): void {
    // Scroll driven animations are bound to the scroll position of the scroll container
    // thus we don't animate the scrubber based on time for scroll driven animations.
    if (this.#selectedGroup?.isScrollDriven()) {
      return;
    }

    if (this.#scrubberPlayer) {
      this.#scrubberPlayer.cancel();
    }

    this.#scrubberPlayer = this.#viewOutput.animateScrubber?.(this.width(), this.duration());
    if (!this.#scrubberPlayer) {
      return;
    }
    this.#scrubberPlayer.playbackRate = this.effectivePlaybackRate();
    this.#scrubberPlayer.onfinish = () => {
      this.updateControlButton();
      this.scrubberOnFinishForTest();
    };
    this.#scrubberPlayer.currentTime = currentTime;
    this.element.window().requestAnimationFrame(this.updateScrubber.bind(this));
  }

  pixelTimeRatio(): number {
    return this.width() / this.duration() || 0;
  }

  private updateScrubber(_timestamp: number): void {
    if (!this.#scrubberPlayer) {
      return;
    }

    this.setCurrentTimeText(this.#scrubberCurrentTime());
    if (this.#scrubberPlayer.playState.toString() === 'pending' || this.#scrubberPlayer.playState === 'running') {
      this.element.window().requestAnimationFrame(this.updateScrubber.bind(this));
    }
  }

  private scrubberDragStart(x: number): boolean {
    if (!this.#selectedGroup || !this.hasAnimationGroupActiveNodes()) {
      return false;
    }

    // Seek to current mouse position.
    if (!this.#gridOffsetLeft) {
      this.#gridOffsetLeft = (this.#viewOutput.getGridOffsetLeft?.() ?? 0) + GRID_OFFSET_LEFT;
    }
    const seekTime = Math.max(0, x - this.#gridOffsetLeft) / this.pixelTimeRatio();
    // Interface with scrubber drag.
    this.#originalScrubberTime = seekTime;
    this.#originalMousePosition = x;
    this.setCurrentTimeText(seekTime);

    if (this.#selectedGroup.isScrollDriven()) {
      this.setTimelineScrubberPosition(seekTime);
      void this.updateScrollOffsetOnPage(seekTime);
    } else {
      const currentTime = this.#scrubberPlayer?.currentTime;
      this.#animationGroupPausedBeforeScrub =
          this.#selectedGroup.paused() || typeof currentTime === 'number' && currentTime >= this.duration();

      this.#selectedGroup.seekTo(seekTime);
      this.togglePause(true);
      this.animateTime(seekTime);
    }

    return true;
  }

  private async updateScrollOffsetOnPage(offset: number): Promise<void> {
    const node = await this.#selectedGroup?.scrollNode();
    if (!node) {
      return;
    }

    if (this.#selectedGroup?.scrollOrientation() === Protocol.DOM.ScrollOrientation.Vertical) {
      return await node.setScrollTop(offset);
    }
    return await node.setScrollLeft(offset);
  }

  private setTimelineScrubberPosition(time: number): void {
    this.#scrubberTime = time;
    this.requestUpdate();
  }

  private scrubberDragMove(x: number): void {
    const delta = x - (this.#originalMousePosition || 0);
    const currentTime =
        Math.max(0, Math.min((this.#originalScrubberTime || 0) + delta / this.pixelTimeRatio(), this.duration()));
    if (this.#scrubberPlayer) {
      this.#scrubberPlayer.currentTime = currentTime;
    } else {
      this.setTimelineScrubberPosition(currentTime);
      void this.updateScrollOffsetOnPage(currentTime);
    }

    this.setCurrentTimeText(currentTime);
    if (this.#selectedGroup && !this.#selectedGroup.isScrollDriven()) {
      this.#selectedGroup.seekTo(currentTime);
    }
  }

  #scrubberCurrentTime(): number {
    return typeof this.#scrubberPlayer?.currentTime === 'number' ? this.#scrubberPlayer.currentTime : 0;
  }

  private scrubberDragEnd(): void {
    if (this.#scrubberPlayer) {
      const currentTime = Math.max(0, this.#scrubberCurrentTime());
      this.#scrubberPlayer.play();
      this.#scrubberPlayer.currentTime = currentTime;
    }
    Host.userMetrics.actionTaken(Host.UserMetrics.Action.AnimationGroupScrubbed);
    if (this.#selectedGroup?.isScrollDriven()) {
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.ScrollDrivenAnimationGroupScrubbed);
    }
    this.element.window().requestAnimationFrame(this.updateScrubber.bind(this));

    if (!this.#animationGroupPausedBeforeScrub) {
      this.togglePause(false);
    }
  }
}

export const GlobalPlaybackRates: number[] = [1, 0.25, 0.1];

export const enum ControlState {
  PLAY = 'play-outline',
  REPLAY = 'replay-outline',
  PAUSE = 'pause-outline',
}

/**
 * Presentation state of the timeline row for a single animated DOM node.
 */
export class NodeUI {
  readonly #animations: AnimationRowViewInput[] = [];
  readonly #linkOptions: PanelsCommon.DOMLinkifier.Options = {
    onClick: () => {
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.AnimatedNodeDescriptionClicked);
    },
  };
  // Keeps the resolved DOMNode even after it is detached from the document so
  // the row description continues rendering it (`undefined` while pending,
  // `null` if resolution failed).
  #resolvedNode?: SDK.DOMModel.DOMNode|null;
  #backendNodeId?: string;
  #targetId?: string;
  #removed = false;
  #selected = false;
  // The currently attached DOMNode; cleared to `null` in `nodeRemoved()`.
  #node?: SDK.DOMModel.DOMNode|null;

  /** The node rendered in the description, `undefined` while unresolved. */
  get resolvedNode(): SDK.DOMModel.DOMNode|null|undefined {
    return this.#resolvedNode;
  }

  addAnimation(animation: SDK.AnimationModel.AnimationImpl, createAnimationUI: (container: HTMLElement) => void): void {
    this.#animations.push({key: animation.id(), createAnimationUI});
  }

  nodeResolved(node: SDK.DOMModel.DOMNode|null): void {
    if (!node) {
      // Keep a node that another animation of this row already resolved.
      if (this.#resolvedNode === undefined) {
        this.#resolvedNode = null;
      }
      return;
    }
    this.#backendNodeId = String(node.backendNodeId());
    this.#targetId = node.domModel().target().id();
    this.#resolvedNode = node;
    this.#node = node;
    this.nodeChanged();
    if (!node.ownerDocument) {
      this.nodeRemoved();
    }
  }

  nodeRemoved(): void {
    this.#removed = true;
    this.#node = null;
  }

  hasActiveNode(): boolean {
    return Boolean(this.#node);
  }

  nodeChanged(): void {
    let animationNodeSelected = false;
    if (this.#node) {
      animationNodeSelected = (this.#node === UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode));
    }

    this.#selected = animationNodeSelected;
  }

  toViewInput(key: number): NodeRowViewInput {
    return {
      key,
      node: this.#resolvedNode,
      linkOptions: this.#linkOptions,
      backendNodeId: this.#backendNodeId,
      targetId: this.#targetId,
      removed: this.#removed,
      selected: this.#selected,
      animations: [...this.#animations],
    };
  }
}

export class StepTimingFunction {
  steps: number;
  stepAtPosition: string;
  constructor(steps: number, stepAtPosition: string) {
    this.steps = steps;
    this.stepAtPosition = stepAtPosition;
  }

  static parse(text: string): StepTimingFunction|null {
    let match = text.match(/^steps\((\d+), (start|middle)\)$/);
    if (match) {
      return new StepTimingFunction(parseInt(match[1], 10), match[2]);
    }
    match = text.match(/^steps\((\d+)\)$/);
    if (match) {
      return new StepTimingFunction(parseInt(match[1], 10), 'end');
    }
    return null;
  }
}

export class AnimationGroupRevealer implements Common.Revealer.Revealer<SDK.AnimationModel.AnimationGroup> {
  async reveal(animationGroup: SDK.AnimationModel.AnimationGroup): Promise<void> {
    await AnimationTimeline.instance().revealAnimationGroup(animationGroup);
  }
}
