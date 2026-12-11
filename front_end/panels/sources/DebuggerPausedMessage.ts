// Copyright 2016 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import type * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Breakpoints from '../../models/breakpoints/breakpoints.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as PanelsCommon from '../common/common.js';

import {getLocalizedBreakpointName} from './CategorizedBreakpointL10n.js';
import debuggerPausedMessageStyles from './debuggerPausedMessage.css.js';

const {html, render, nothing, Directives: {ifDefined}} = Lit;

const UIStrings = {
  /**
   * @description Text in the JavaScript Debugger sidebar of the Sources panel when a DOM breakpoint is hit.
   * @example {conditional breakpoint} PH1
   */
  pausedOnS: 'Paused on {PH1}',
  /**
   * @description Text in the JavaScript Debugger sidebar of the Sources panel when a DOM breakpoint is hit because a child is added to the subtree.
   * @example {node} PH1
   */
  childSAdded: 'Child {PH1} added',
  /**
   * @description Text in the JavaScript Debugger sidebar of the Sources panel when a DOM breakpoint is hit because a descendant is added.
   * @example {node} PH1
   */
  descendantSAdded: 'Descendant {PH1} added',
  /**
   * @description Text in the JavaScript Debugger sidebar of the Sources panel when a DOM breakpoint is hit because a descendant is removed.
   * @example {node} PH1
   */
  descendantSRemoved: 'Descendant {PH1} removed',
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedOnEventListener: 'Paused on event listener',
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedOnXhrOrFetch: 'Paused on XHR or fetch',
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedOnException: 'Paused on exception',
  /**
   * @description We pause exactly when the promise rejection is happening, so that the user can see where in the code it comes from.
   * A Promise is a Web API object (https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise),
   * that will either be 'fulfilled' or 'rejected' at some unknown time in the future.
   * The subject of the term is omitted but it is "Execution", that is, "Execution was paused on <event>".
   */
  pausedOnPromiseRejection: 'Paused on `promise` rejection',
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedOnAssertion: 'Paused on assertion',
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedOnDebuggedFunction: 'Paused on debugged function',
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedBeforePotentialOutofmemory: 'Paused before potential out-of-memory crash',
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedOnCspViolation: 'Paused on CSP violation',
  /**
   * @description Text in Debugger paused message of the Sources panel specifying cause of break.
   */
  trustedTypeSinkViolation: '`Trusted Type` sink violation',
  /**
   * @description Text in Debugger paused message of the Sources panel specifying cause of break.
   */
  trustedTypePolicyViolation: '`Trusted Type` policy violation',
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  pausedOnBreakpoint: 'Paused on breakpoint',
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  debuggerPaused: 'Debugger paused',
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  subtreeModifications: 'subtree modifications',
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  attributeModifications: 'attribute modifications',
  /**
   * @description Text in Debugger paused message of the Sources panel.
   */
  nodeRemoval: 'node removal',
  /**
   * @description Error message text.
   * @example {Snag Error} PH1
   */
  webglErrorFiredS: 'WebGL Error Fired ({PH1})',
  /**
   * @description Text in DOMDebugger model.
   * @example {"script-src 'self'"} PH1
   */
  scriptBlockedDueToContent: 'Script blocked due to Content Security Policy directive: {PH1}',
  /**
   * @description Button label in the Debugger paused banner of the Sources panel when execution repeatedly pauses at the same breakpoint. Clicking disables that breakpoint and resumes script execution.
   */
  disableBreakpoint: 'Disable breakpoint',
  /**
   * @description Button label in the Debugger paused banner of the Sources panel when execution repeatedly pauses at the same location. Clicking adds a never-pause-here rule at the current line and resumes script execution.
   */
  neverPauseHere: 'Never pause here',
  /**
   * @description Button label in the Debugger paused banner of the Sources panel when execution repeatedly pauses at the same location. Clicking deactivates all breakpoints and resumes script execution.
   */
  deactivateAll: 'Deactivate all',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/sources/DebuggerPausedMessage.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const i18nLazyString = i18n.i18n.getLazilyComputedLocalizedString.bind(undefined, str_);
const i18nTemplate = Lit.i18nTemplate.bind(undefined, str_);

export interface DOMBreakpointData {
  type: Protocol.DOMDebugger.DOMBreakpointType;
  node: SDK.DOMModel.DOMNode;
  targetNode: SDK.DOMModel.DOMNode|null;
  insertion: boolean;
}

export interface ViewInput {
  errorLike: boolean;
  mainText: string;
  subText?: string;
  title?: string;
  domBreakpointData?: DOMBreakpointData;
  onDisableBreakpoint?: () => void;
  onNeverPauseHere?: () => void;
  onDeactivateBreakpointsAndResume?: () => void;
}

function domBreakpointSubtext(data: DOMBreakpointData): Lit.LitTemplate {
  let message: Lit.LitTemplate = Lit.nothing;
  if (data.targetNode) {
    const targetNodeLink = PanelsCommon.DOMLinkifier.Linkifier.instance().linkify(data.targetNode);
    if (data.insertion) {
      if (data.targetNode === data.node) {
        message = i18nTemplate(UIStrings.childSAdded, {PH1: html`${targetNodeLink}`});
      } else {
        message = i18nTemplate(UIStrings.descendantSAdded, {PH1: html`${targetNodeLink}`});
      }
    } else {
      message = i18nTemplate(UIStrings.descendantSRemoved, {PH1: html`${targetNodeLink}`});
    }
  }
  return html`
      ${PanelsCommon.DOMLinkifier.Linkifier.instance().linkify(data.node)}
      ${data.targetNode ? html`<br/>${message}` : nothing}
  `;
}

export const DEFAULT_VIEW = (input: ViewInput|null, _output: undefined, target: DocumentFragment): void => {
  // clang-format off
  render(html`
    <style>${debuggerPausedMessageStyles}</style>
    <div aria-live="polite" ?hidden=${!input}>${input ? html`
      <div class="paused-status ${input.errorLike ? 'error-reason' : ''}">
        <span>
          <div class="status-main">
            <devtools-icon name=${input.errorLike ? 'cross-circle-filled' : 'info'} class="medium"></devtools-icon>
            ${input.mainText}
          </div>
          ${input.subText || input.domBreakpointData ? html`
            <div class="status-sub monospace" title=${ifDefined(input.title ?? input.subText)}>
              ${input.domBreakpointData ? domBreakpointSubtext(input.domBreakpointData) : input.subText}
            </div>` : nothing}
        </span>
        ${input.onDisableBreakpoint || input.onNeverPauseHere || input.onDeactivateBreakpointsAndResume ? html`
          <div class="status-actions">
            ${input.onDisableBreakpoint ? html`
              <devtools-button
                  .variant=${Buttons.Button.Variant.OUTLINED}
                  .size=${Buttons.Button.Size.MICRO}
                  .jslogContext=${'disable-breakpoint'}
                  @click=${() => input.onDisableBreakpoint?.()}>
                ${i18nString(UIStrings.disableBreakpoint)}
              </devtools-button>` : input.onNeverPauseHere ? html`
              <devtools-button
                  .variant=${Buttons.Button.Variant.OUTLINED}
                  .size=${Buttons.Button.Size.MICRO}
                  .jslogContext=${'never-pause-here'}
                  @click=${() => input.onNeverPauseHere?.()}>
                ${i18nString(UIStrings.neverPauseHere)}
              </devtools-button>` : nothing}
            ${input.onDeactivateBreakpointsAndResume ? html`
              <devtools-button
                  .variant=${Buttons.Button.Variant.TEXT}
                  .size=${Buttons.Button.Size.MICRO}
                  .jslogContext=${'debugger.toggle-breakpoints-active'}
                  @click=${() => input.onDeactivateBreakpointsAndResume?.()}>
                ${i18nString(UIStrings.deactivateAll)}
              </devtools-button>` : nothing}
          </div>` : nothing}
      </div>` : nothing}
    </div>`, target, {
        container: {
          attributes: {jslog: `${VisualLogging.dialog('debugger-paused')}`},
          classes: ['paused-message', 'flex-none'],
        },
      });
  // clang-format on
};

export type View = typeof DEFAULT_VIEW;

export class DebuggerPausedMessage extends UI.Widget.Widget<ShadowRoot> {
  static override readonly INJECT: readonly[typeof SDK.EventBreakpointsModel.EventBreakpointsManager,
                                            typeof Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding,
                                            typeof Breakpoints.BreakpointManager.BreakpointManager,
                                            typeof Common.Settings.Settings,
  ] =
      [
        SDK.EventBreakpointsModel.EventBreakpointsManager,
        Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding,
        Breakpoints.BreakpointManager.BreakpointManager,
        Common.Settings.Settings,
      ] as const;

  #viewInput: ViewInput|null = null;
  #renderGeneration = 0;
  readonly #eventBreakpointsManager: SDK.EventBreakpointsModel.EventBreakpointsManager;
  readonly #recurringPauseDetector: Breakpoints.RecurringPauseDetector.RecurringPauseDetector;
  readonly #view: View;
  constructor(element: HTMLElement|undefined,
              [eventBreakpointsManager, debuggerWorkspaceBinding, breakpointManager,
               settings]: UI.Widget.WidgetDependencies<typeof DebuggerPausedMessage>,
              view: View = DEFAULT_VIEW) {
    super(element, {
      useShadowDom: 'pure',
    });
    this.#view = view;
    this.#eventBreakpointsManager = eventBreakpointsManager;
    this.#recurringPauseDetector = new Breakpoints.RecurringPauseDetector.RecurringPauseDetector(
        debuggerWorkspaceBinding, breakpointManager, settings);
  }

  static #descriptionWithoutStack(description: string): string {
    const firstCallFrame = /^\s+at\s/m.exec(description);
    if (firstCallFrame) {
      return description.substring(0, firstCallFrame.index - 1);
    }
    const lastNewline = description.lastIndexOf('\n');
    return lastNewline !== -1 ? description.substring(0, lastNewline) : description;
  }

  static async #createDOMBreakpointHitMessageDetails(details: SDK.DebuggerModel.DebuggerPausedDetails):
      Promise<ViewInput|null> {
    const domDebuggerModel = details.debuggerModel.target().model(SDK.DOMDebuggerModel.DOMDebuggerModel);
    if (!details.auxData || !domDebuggerModel) {
      return null;
    }
    const domBreakpointData = domDebuggerModel.resolveDOMBreakpointData((details.auxData as {
      type: Protocol.DOMDebugger.DOMBreakpointType,
      nodeId: Protocol.DOM.NodeId,
      targetNodeId: Protocol.DOM.NodeId,
      insertion: boolean,
    }));

    if (!domBreakpointData) {
      return null;
    }

    const breakpointType = BreakpointTypeNouns.get(domBreakpointData.type);

    return {
      mainText: i18nString(UIStrings.pausedOnS, {PH1: breakpointType ? breakpointType() : String(null)}),
      domBreakpointData,
      errorLike: false,
    };
  }

  #findEventNameForUi(detailsAuxData?: SDK.DebuggerModel.EventListenerPausedDetailsAuxData): string {
    if (!detailsAuxData) {
      return '';
    }
    const {eventName, webglErrorName, directiveText, targetName} = detailsAuxData;

    if (eventName === 'instrumentation:webglErrorFired' && webglErrorName) {
      // If there is a hex code of the error, display only this.
      const errorName = webglErrorName.replace(/^.*(0x[0-9a-f]+).*$/i, '$1');
      return i18nString(UIStrings.webglErrorFiredS, {PH1: errorName});
    }
    if (eventName === 'instrumentation:scriptBlockedByCSP' && directiveText) {
      return i18nString(UIStrings.scriptBlockedDueToContent, {PH1: directiveText});
    }

    let breakpoint: SDK.CategorizedBreakpoint.CategorizedBreakpoint|null =
        this.#eventBreakpointsManager.resolveEventListenerBreakpoint(detailsAuxData);
    if (breakpoint) {
      // EventBreakpointsManager breakpoints are the only ones with localized names.
      return getLocalizedBreakpointName(breakpoint.name);
    }

    breakpoint = SDK.DOMDebuggerModel.DOMDebuggerManager.instance().resolveEventListenerBreakpoint(detailsAuxData);
    if (breakpoint && targetName) {
      // For standard DOM event listeners we prepend the target of the event.
      return targetName + '.' + breakpoint.name;
    }
    return breakpoint?.name ?? '';
  }

  async render(details: SDK.DebuggerModel.DebuggerPausedDetails|null,
               debuggerWorkspaceBinding: Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding,
               breakpointManager: Breakpoints.BreakpointManager.BreakpointManager): Promise<void> {
    const generation = ++this.#renderGeneration;
    const escapeActionsPromise = this.#recurringPauseDetector.onPaused(details);
    if (!details) {
      await escapeActionsPromise;
      if (generation !== this.#renderGeneration) {
        return;
      }
      this.#viewInput = null;
      this.requestUpdate();
      return;
    }

    const errorLike = details.reason === Protocol.Debugger.PausedEventReason.Exception ||
        details.reason === Protocol.Debugger.PausedEventReason.PromiseRejection ||
        details.reason === Protocol.Debugger.PausedEventReason.Assert ||
        details.reason === Protocol.Debugger.PausedEventReason.OOM;

    let viewInput: ViewInput|null = null;
    if (details.reason === Protocol.Debugger.PausedEventReason.DOM) {
      viewInput = await DebuggerPausedMessage.#createDOMBreakpointHitMessageDetails(details);
    } else if (details.reason === Protocol.Debugger.PausedEventReason.EventListener) {
      const eventNameForUI =
          this.#findEventNameForUi(details.auxData as SDK.DebuggerModel.EventListenerPausedDetailsAuxData);
      viewInput = {mainText: i18nString(UIStrings.pausedOnEventListener), subText: eventNameForUI, errorLike};
    } else if (details.reason === Protocol.Debugger.PausedEventReason.XHR) {
      const auxData = (details.auxData as PausedDetailsAuxData);
      viewInput = {mainText: i18nString(UIStrings.pausedOnXhrOrFetch), subText: auxData.url || '', errorLike};
    } else if (details.reason === Protocol.Debugger.PausedEventReason.Exception) {
      const auxData = (details.auxData as PausedDetailsAuxData);
      const description = auxData.description || auxData.value || '';
      const descriptionWithoutStack = DebuggerPausedMessage.#descriptionWithoutStack(description);
      viewInput = {
        mainText: i18nString(UIStrings.pausedOnException),
        subText: descriptionWithoutStack,
        title: description,
        errorLike,
      };
    } else if (details.reason === Protocol.Debugger.PausedEventReason.PromiseRejection) {
      const auxData = (details.auxData as PausedDetailsAuxData);
      const description = auxData.description || auxData.value || '';
      const descriptionWithoutStack = DebuggerPausedMessage.#descriptionWithoutStack(description);
      viewInput = {
        mainText: i18nString(UIStrings.pausedOnPromiseRejection),
        subText: descriptionWithoutStack,
        title: description,
        errorLike,
      };
    } else if (details.reason === Protocol.Debugger.PausedEventReason.Assert) {
      viewInput = {mainText: i18nString(UIStrings.pausedOnAssertion), errorLike};
    } else if (details.reason === Protocol.Debugger.PausedEventReason.DebugCommand) {
      viewInput = {mainText: i18nString(UIStrings.pausedOnDebuggedFunction), errorLike};
    } else if (details.reason === Protocol.Debugger.PausedEventReason.OOM) {
      viewInput = {mainText: i18nString(UIStrings.pausedBeforePotentialOutofmemory), errorLike};
    } else if (details.reason === Protocol.Debugger.PausedEventReason.CSPViolation &&
               details.auxData?.['violationType']) {
      const text = (details.auxData['violationType'] as string);
      if (text === Protocol.DOMDebugger.CSPViolationType.TrustedtypeSinkViolation) {
        viewInput = {
          mainText: i18nString(UIStrings.pausedOnCspViolation),
          subText: i18nString(UIStrings.trustedTypeSinkViolation),
          errorLike,
        };
      } else if (text === Protocol.DOMDebugger.CSPViolationType.TrustedtypePolicyViolation) {
        viewInput = {
          mainText: i18nString(UIStrings.pausedOnCspViolation),
          subText: i18nString(UIStrings.trustedTypePolicyViolation),
          errorLike,
        };
      }
    } else if (details.callFrames.length) {
      const uiLocation = await debuggerWorkspaceBinding.rawLocationToUILocation(details.callFrames[0].location());
      const breakpoint = uiLocation ? breakpointManager.findBreakpoint(uiLocation) : null;
      const defaultText = breakpoint ? i18nString(UIStrings.pausedOnBreakpoint) : i18nString(UIStrings.debuggerPaused);
      viewInput = {mainText: defaultText, errorLike};
    } else {
      console.warn(
          'ScriptsPanel paused, but callFrames.length is zero.');  // TODO remove this once we understand this case better
    }

    const escapeActions = await escapeActionsPromise;
    if (generation !== this.#renderGeneration) {
      return;
    }
    this.#viewInput = viewInput ? {
      ...viewInput,
      onDisableBreakpoint: escapeActions.disableBreakpoint,
      onNeverPauseHere: escapeActions.neverPauseHere,
      onDeactivateBreakpointsAndResume: escapeActions.deactivateBreakpointsAndResume,
    } :
                                  null;
    this.requestUpdate();
  }

  override performUpdate(): void {
    this.#view(this.#viewInput, undefined, this.contentElement);
  }
}

export const BreakpointTypeNouns: Map<Protocol.DOMDebugger.DOMBreakpointType, () => Platform.UIString.LocalizedString> =
    new Map([
      [Protocol.DOMDebugger.DOMBreakpointType.SubtreeModified, i18nLazyString(UIStrings.subtreeModifications)],
      [Protocol.DOMDebugger.DOMBreakpointType.AttributeModified, i18nLazyString(UIStrings.attributeModifications)],
      [Protocol.DOMDebugger.DOMBreakpointType.NodeRemoved, i18nLazyString(UIStrings.nodeRemoval)],
    ]);

interface PausedDetailsAuxData {
  description?: string;
  url?: Platform.DevToolsPath.UrlString;
  value?: string;
}
