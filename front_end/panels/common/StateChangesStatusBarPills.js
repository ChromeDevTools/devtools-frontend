// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as i18n from '../../core/i18n/i18n.js';
import * as DevToolsState from '../../models/devtools_state/devtools_state.js';
import * as EmulationModel from '../../models/emulation/emulation.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';
import { Directives, html, nothing, render } from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import stateChangesStatusBarPillsStyles from './stateChangesStatusBarPills.css.js';
const UIStrings = {
    /**
     * @description Text of a pill in the status bar at the bottom of DevTools. The pill tells the user
     * that the CPU of the inspected page is throttled. The placeholder is the slowdown factor of the CPU.
     * @example {4} PH1
     */
    cpuThrottling: 'CPU ({PH1}×)',
    /**
     * @description Tooltip and accessible name of the button in the CPU throttling pill in the status bar at
     * the bottom of DevTools. Clicking the button turns off CPU throttling on the inspected page.
     */
    stopCpuThrottling: 'Stop CPU throttling',
    /**
     * @description Text of a pill in the status bar at the bottom of DevTools. The pill tells the user
     * that the network of the inspected page is throttled or offline. The placeholder is the name of
     * the network throttling preset.
     * @example {3G} PH1
     */
    networkThrottling: 'Network ({PH1})',
    /**
     * @description Tooltip and accessible name of the button in the network throttling pill in the
     * status bar at the bottom of DevTools. Clicking the button turns off network throttling and
     * offline mode on the inspected page.
     */
    resetNetworkThrottling: 'Reset network throttling',
    /**
     * @description Text of a pill in the status bar at the bottom of DevTools. The pill tells the user
     * that the browser user agent string is overridden. The placeholder is the user agent preset name
     * or "Custom".
     * @example {Googlebot} PH1
     */
    userAgent: 'User agent ({PH1})',
    /**
     * @description Label shown inside the user agent pill in the status bar at the bottom of DevTools
     * when the overridden user agent string does not match a built-in preset.
     */
    customUserAgent: 'Custom',
    /**
     * @description Tooltip and accessible name of the button in the user agent pill in the status bar
     * at the bottom of DevTools. Clicking the button restores the default browser user agent.
     */
    resetUserAgent: 'Reset user agent',
    /**
     * @description Text of a pill in the status bar at the bottom of DevTools. The pill tells the user
     * that local network overrides are active for the current domain. The placeholder is the number
     * of override files for the current domain.
     * @example {3} PH1
     */
    localOverrides: 'Overrides ({PH1})',
    /**
     * @description Tooltip and accessible name of the button in the local overrides pill in the status
     * bar at the bottom of DevTools. Clicking the button disables local network overrides.
     */
    disableLocalOverrides: 'Disable local overrides',
    /**
     * @description Text of a pill in the status bar at the bottom of DevTools. The pill tells the user
     * that the browser cache is disabled while DevTools is open.
     */
    cacheDisabled: 'Cache disabled',
    /**
     * @description Tooltip and accessible name of the button in the disabled-cache pill in the status bar at
     * the bottom of DevTools. Clicking the button turns the browser cache back on.
     */
    enableCache: 'Enable cache',
    /**
     * @description Text of a pill in the status bar at the bottom of DevTools. The pill tells the user
     * that JavaScript is disabled on the inspected page.
     */
    javaScriptDisabled: 'JavaScript disabled',
    /**
     * @description Tooltip and accessible name of the button in the disabled-JavaScript pill in the status
     * bar at the bottom of DevTools. Clicking the button turns JavaScript back on for the inspected page.
     */
    enableJavaScript: 'Enable JavaScript',
    /**
     * @description Text of a status bar pill showing how many rendering settings are changed.
     * @example {2} PH1
     */
    rendering: 'Rendering ({PH1})',
    /**
     * @description Tooltip and accessible name of the status bar button that resets all rendering settings.
     */
    resetRendering: 'Reset rendering',
    /**
     * @description Menu item in the status bar Rendering pill that opens the setting for a CSS media feature.
     * @example {prefers-color-scheme} PH1
     */
    emulateCssMediaFeature: 'Emulate CSS media feature {PH1}',
    /**
     * @description Menu item in the status bar Rendering pill that opens the automatic dark mode setting.
     */
    enableAutoDarkMode: 'Enable automatic dark mode',
    /**
     * @description Label of a menu item in a submenu in the status bar at the bottom of DevTools.
     * Clicking it opens the panel or setting where the changed setting is configured.
     */
    inspectMenuItem: 'Inspect',
    /**
     * @description Label of a menu item in a submenu in the status bar at the bottom of DevTools.
     * Clicking it resets the changed setting back to its default value.
     */
    resetMenuItem: 'Reset',
    /**
     * @description Tooltip and accessible name of the button in the status bar at the bottom of DevTools.
     * The button opens a menu with the changed settings pills that do not fit.
     */
    morePills: 'Show more',
    /**
     * @description Text and tooltip of a button in the status bar at the bottom of DevTools. The button
     * changes all settings that have a pill in the status bar back to their default values.
     */
    resetAll: 'Reset all',
};
const str_ = i18n.i18n.registerUIStrings('panels/common/StateChangesStatusBarPills.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const { classMap, ifDefined, ref, repeat } = Directives;
const cpuThrottlingRateFormatter = i18n.NumberFormatter.defineFormatter({ maximumFractionDigits: 1 });
function appendPillMenuItems(section, menuItems) {
    for (const item of menuItems) {
        section.appendItem(item.title, item.onSelect, {
            jslogContext: item.jslogContext,
        });
    }
}
function openPillMenu(event, pill, onOpen, onClosed) {
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    const menu = new UI.ContextMenu.ContextMenu(event, {
        x: rect.left,
        y: rect.bottom,
        onSoftMenuClosed: onClosed,
    });
    appendPillMenuItems(menu.defaultSection(), pill.menuItems);
    onOpen?.(pill.id);
    void menu.show();
}
function openShowMoreMenu(event, overflowPills, onOpen, onClosed) {
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    const menu = new UI.ContextMenu.ContextMenu(event, {
        x: rect.left,
        y: rect.bottom,
        onSoftMenuClosed: onClosed,
    });
    for (const pill of overflowPills) {
        const subMenu = menu.defaultSection().appendSubMenuItem(pill.title, false, pill.id);
        if (pill.menuItems.length > 0) {
            appendPillMenuItems(subMenu.defaultSection(), pill.menuItems);
        }
        else {
            subMenu.defaultSection().appendItem(i18nString(UIStrings.inspectMenuItem), pill.onReveal, {
                jslogContext: 'inspect',
            });
        }
        subMenu.defaultSection().appendItem(i18nString(UIStrings.resetMenuItem), pill.onReset, {
            jslogContext: 'reset',
        });
    }
    onOpen();
    void menu.show();
}
export const DEFAULT_VIEW = (input, output, target) => {
    const overflowPills = input.pills.slice(input.visiblePillCount);
    const focusableElements = [];
    const handlePillClick = (event, pill) => {
        if (pill.menuItems.length > 0) {
            openPillMenu(event, pill, input.onPillMenuOpen, input.onPillMenuClosed);
        }
        else {
            pill.onReveal();
        }
    };
    const handlePillReset = (pill, index) => {
        const nextElement = focusableElements[index + 1];
        if (target.hasFocus() && nextElement instanceof HTMLElement) {
            nextElement.focus();
        }
        pill.onReset();
    };
    output.containerWidth = () => target.clientWidth;
    output.containerColumnGap = () => parseFloat(getComputedStyle(target).columnGap) || 0;
    output.pillWidths = [];
    // clang-format off
    render(html `
    <style>${stateChangesStatusBarPillsStyles}</style>
    ${input.pills.length === 0 ? nothing : html `
      <div class="pills" ${ref(element => {
        output.pillsColumnGap = element ? () => parseFloat(getComputedStyle(element).columnGap) || 0 : undefined;
    })}>${repeat(input.pills, pill => pill.id, (pill, index) => {
        const hasMenu = pill.menuItems.length > 0;
        const isExpanded = input.openMenuPillId === pill.id ? 'true' : 'false';
        return html `
        <span
          ${ref(element => {
            if (element instanceof HTMLElement && output.pillWidths) {
                output.pillWidths[index] = () => element.offsetWidth;
            }
        })}
          class=${classMap({ 'devtools-pill': true, pill: true, collapsed: index >= input.visiblePillCount })}
          jslog=${VisualLogging.item(pill.id)}>
          <button
            class="pill-label"
            type="button"
            aria-haspopup=${ifDefined(hasMenu ? 'menu' : undefined)}
            aria-expanded=${ifDefined(hasMenu ? isExpanded : undefined)}
            jslog=${VisualLogging.action('reveal').track({ click: true })}
            ${ref(element => {
            if (index < input.visiblePillCount) {
                focusableElements[index] = element;
            }
        })}
            @click=${(event) => handlePillClick(event, pill)}>${pill.title}</button>
          <devtools-button
            .iconName=${'cross'}
            .variant=${"icon" /* Buttons.Button.Variant.ICON */}
            .size=${"MICRO" /* Buttons.Button.Size.MICRO */}
            .title=${pill.resetTitle}
            .accessibleLabel=${pill.resetTitle}
            .jslogContext=${'reset'}
            @click=${() => handlePillReset(pill, index)}></devtools-button>
        </span>`;
    })}</div>
      <devtools-button
        ${ref(element => {
        output.moreButtonWidth = element instanceof HTMLElement ? () => element.offsetWidth : undefined;
        if (overflowPills.length > 0) {
            focusableElements[input.visiblePillCount] = element;
        }
    })}
        class=${classMap({ 'more-pills': true, collapsed: overflowPills.length === 0 })}
        .iconName=${'chevron-double-right'}
        .variant=${"icon" /* Buttons.Button.Variant.ICON */}
        .size=${"SMALL" /* Buttons.Button.Size.SMALL */}
        .title=${i18nString(UIStrings.morePills)}
        .accessibleLabel=${i18nString(UIStrings.morePills)}
        .accessibleExpanded=${input.showMoreMenuOpen}
        .jslogContext=${'more'}
        @click=${(event) => openShowMoreMenu(event, overflowPills, input.onShowMoreMenuOpen, input.onShowMoreMenuClosed)}></devtools-button>
      <devtools-button
        ${ref(element => {
        output.resetAllButtonWidth = element instanceof HTMLElement ? () => element.offsetWidth : undefined;
        focusableElements[input.visiblePillCount] = element;
    })}
        class="reset-all"
        .variant=${"text" /* Buttons.Button.Variant.TEXT */}
        .title=${i18nString(UIStrings.resetAll)}
        .jslogContext=${'state-reset-all'}
        @click=${input.onResetAll}>${i18nString(UIStrings.resetAll)}</devtools-button>
    `}
  `, target, { container: { attributes: { jslog: `${VisualLogging.section('state-changes')}` } } });
    // clang-format on
};
/** Maps each `StateKind` to the functions creating its status bar pill. */
const PILL_CONFIGS = {
    [DevToolsState.State.StateKind.CPU_THROTTLING]: {
        title: value => i18nString(UIStrings.cpuThrottling, { PH1: cpuThrottlingRateFormatter.format(Number(value)) }),
        resetTitle: () => i18nString(UIStrings.stopCpuThrottling),
    },
    [DevToolsState.State.StateKind.NETWORK_THROTTLING]: {
        title: value => i18nString(UIStrings.networkThrottling, { PH1: String(value) }),
        resetTitle: () => i18nString(UIStrings.resetNetworkThrottling),
    },
    [DevToolsState.State.StateKind.USER_AGENT]: {
        title: value => {
            const preset = EmulationModel.UserAgentGroups.findUserAgentPreset(String(value));
            return i18nString(UIStrings.userAgent, { PH1: preset?.title ?? i18nString(UIStrings.customUserAgent) });
        },
        resetTitle: () => i18nString(UIStrings.resetUserAgent),
    },
    [DevToolsState.State.StateKind.LOCAL_OVERRIDES]: {
        title: value => i18nString(UIStrings.localOverrides, { PH1: value.length }),
        resetTitle: () => i18nString(UIStrings.disableLocalOverrides),
        menuItems: (value, stateManager) => value.map(file => ({
            title: file,
            jslogContext: 'devtools-override',
            onSelect: () => void stateManager.reveal(DevToolsState.State.StateKind.LOCAL_OVERRIDES, file),
        })),
    },
    [DevToolsState.State.StateKind.CACHE_DISABLED]: {
        title: () => i18nString(UIStrings.cacheDisabled),
        resetTitle: () => i18nString(UIStrings.enableCache),
    },
    [DevToolsState.State.StateKind.JAVASCRIPT_DISABLED]: {
        title: () => i18nString(UIStrings.javaScriptDisabled),
        resetTitle: () => i18nString(UIStrings.enableJavaScript),
    },
};
const RENDERING_MENU_ITEM_TITLES = {
    [DevToolsState.State.StateKind.AUTO_DARK_MODE]: () => i18nString(UIStrings.enableAutoDarkMode),
    [DevToolsState.State.StateKind.PREFERS_COLOR_SCHEME]: () => i18nString(UIStrings.emulateCssMediaFeature, { PH1: 'prefers-color-scheme' }),
    [DevToolsState.State.StateKind.FORCED_COLORS]: () => i18nString(UIStrings.emulateCssMediaFeature, { PH1: 'forced-colors' }),
    [DevToolsState.State.StateKind.PREFERS_CONTRAST]: () => i18nString(UIStrings.emulateCssMediaFeature, { PH1: 'prefers-contrast' }),
    [DevToolsState.State.StateKind.PREFERS_REDUCED_MOTION]: () => i18nString(UIStrings.emulateCssMediaFeature, { PH1: 'prefers-reduced-motion' }),
};
function countFittingPills(pillWidths, maxWidth, gap) {
    let usedWidth = 0;
    for (let i = 0; i < pillWidths.length; i++) {
        usedWidth += pillWidths[i]() + (i > 0 ? gap : 0);
        if (usedWidth > maxWidth) {
            return i;
        }
    }
    return pillWidths.length;
}
/** Shows a pill for each state change in the status bar. The user can reveal or reset a change, or reset all changes. */
export class StateChangesStatusBarPills extends UI.Widget.Widget {
    static INJECT = [DevToolsState.StateManager.StateManager];
    #view;
    #viewOutput = {};
    #stateManager;
    #resizeObserver = new ResizeObserver(() => {
        if (this.#updateVisiblePillCount()) {
            this.requestUpdate();
        }
    });
    #visiblePillCount = Infinity;
    #showMoreMenuOpen = false;
    #openMenuPillId;
    #onShowMoreMenuOpen = () => {
        if (!this.#showMoreMenuOpen) {
            this.#showMoreMenuOpen = true;
            this.requestUpdate();
        }
    };
    #onShowMoreMenuClosed = () => {
        if (this.#showMoreMenuOpen) {
            this.#showMoreMenuOpen = false;
            this.requestUpdate();
        }
    };
    #onPillMenuOpen = (pillId) => {
        if (this.#openMenuPillId !== pillId) {
            this.#openMenuPillId = pillId;
            this.requestUpdate();
        }
    };
    #onPillMenuClosed = () => {
        if (this.#openMenuPillId !== undefined) {
            this.#openMenuPillId = undefined;
            this.requestUpdate();
        }
    };
    constructor(element, [stateManager], view = DEFAULT_VIEW) {
        super(element);
        this.#view = view;
        this.#stateManager = stateManager;
    }
    wasShown() {
        super.wasShown();
        this.#stateManager.addEventListener("StateChanged" /* DevToolsState.State.Events.STATE_CHANGED */, this.requestUpdate, this);
        this.#resizeObserver.observe(this.contentElement);
        this.requestUpdate();
    }
    willHide() {
        this.#resizeObserver.disconnect();
        this.#stateManager.removeEventListener("StateChanged" /* DevToolsState.State.Events.STATE_CHANGED */, this.requestUpdate, this);
        super.willHide();
    }
    performUpdate() {
        const pills = this.#toPills();
        const onResetAll = () => {
            for (const pill of pills) {
                pill.onReset();
            }
        };
        const renderView = () => {
            const visiblePillCount = Math.min(this.#visiblePillCount, pills.length);
            this.#view({
                pills,
                visiblePillCount,
                showMoreMenuOpen: this.#showMoreMenuOpen,
                openMenuPillId: this.#openMenuPillId,
                onResetAll,
                onShowMoreMenuOpen: this.#onShowMoreMenuOpen,
                onShowMoreMenuClosed: this.#onShowMoreMenuClosed,
                onPillMenuOpen: this.#onPillMenuOpen,
                onPillMenuClosed: this.#onPillMenuClosed,
            }, this.#viewOutput, this.contentElement);
        };
        renderView();
        if (this.#updateVisiblePillCount()) {
            renderView();
        }
    }
    #updateVisiblePillCount() {
        const pillWidths = this.#viewOutput.pillWidths;
        if (!pillWidths?.length) {
            this.#visiblePillCount = Infinity;
            return false;
        }
        const containerWidth = this.#viewOutput.containerWidth?.();
        const moreButtonWidth = this.#viewOutput.moreButtonWidth?.();
        const resetAllButtonWidth = this.#viewOutput.resetAllButtonWidth?.();
        if (!containerWidth || !moreButtonWidth || !resetAllButtonWidth) {
            return false;
        }
        const containerColumnGap = this.#viewOutput.containerColumnGap?.() ?? 0;
        const pillsColumnGap = this.#viewOutput.pillsColumnGap?.() ?? 0;
        const maxWidth = containerWidth - resetAllButtonWidth - containerColumnGap;
        let nextCount = countFittingPills(pillWidths, maxWidth, pillsColumnGap);
        if (nextCount < pillWidths.length) {
            nextCount = countFittingPills(pillWidths, maxWidth - moreButtonWidth - containerColumnGap, pillsColumnGap);
        }
        const displayedCount = Math.min(this.#visiblePillCount, pillWidths.length);
        this.#visiblePillCount = nextCount < pillWidths.length ? nextCount : Infinity;
        return nextCount !== displayedCount;
    }
    #toPills() {
        const pills = [];
        const renderingKinds = [];
        for (const { kind, value } of this.#stateManager.nonDefaultStates()) {
            if (DevToolsState.State.isInStateKindGroup(kind, DevToolsState.State.RenderingStateKind)) {
                renderingKinds.push(kind);
            }
            else {
                pills.push(this.#toPill(kind, value));
            }
        }
        if (renderingKinds.length > 0) {
            pills.push(this.#toRenderingPill(renderingKinds));
        }
        return pills;
    }
    #toPill(kind, value) {
        const config = PILL_CONFIGS[kind];
        return {
            id: kind,
            title: config.title(value),
            resetTitle: config.resetTitle(),
            onReveal: () => void this.#stateManager.reveal(kind),
            onReset: () => this.#stateManager.reset(kind),
            menuItems: config.menuItems?.(value, this.#stateManager) ?? [],
        };
    }
    #toRenderingPill(kinds) {
        return {
            id: 'rendering',
            title: i18nString(UIStrings.rendering, { PH1: kinds.length }),
            resetTitle: i18nString(UIStrings.resetRendering),
            onReveal: () => void this.#stateManager.reveal(kinds[0]),
            onReset: () => {
                for (const kind of kinds) {
                    this.#stateManager.reset(kind);
                }
            },
            menuItems: kinds.map(kind => ({
                title: RENDERING_MENU_ITEM_TITLES[kind](),
                jslogContext: kind,
                onSelect: () => void this.#stateManager.reveal(kind),
            })),
        };
    }
}
//# sourceMappingURL=StateChangesStatusBarPills.js.map