// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import '../../ui/components/adorners/adorners.js';
import '../../ui/components/icon_button/icon_button.js';
import '../../ui/components/lists/lists.js';
import '../../ui/components/node_text/node_text.js';
import '../../ui/legacy/components/data_grid/data_grid.js';
import '../../ui/legacy/legacy.js';
import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as WebMCP from '../../models/web_mcp/web_mcp.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as ObjectUI from '../../ui/legacy/components/object_ui/object_ui.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import { Directives, html, nothing, render, } from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as Console from '../console/console.js';
import * as ProtocolMonitor from '../protocol_monitor/protocol_monitor.js';
import webMCPViewStyles from './webMCPView.css.js';
const UIStrings = {
    /**
     * @description Section header for the available tools list in the WebMCP view of the Application panel.
     */
    toolRegistry: 'Available tools',
    /**
     * @description Header text displayed when no tools are registered in the WebMCP view of the Application panel.
     */
    noToolsPlaceholderTitle: 'Available `WebMCP` tools',
    /**
     * @description Informational text displayed when no tools are registered in the WebMCP view of the Application panel.
     */
    noToolsPlaceholder: 'Registered `WebMCP` tools for this page will appear here. No tools have been registered or detected yet.',
    /**
     * @description Header text displayed when no tool calls have been made in the WebMCP view of the Application panel.
     */
    noCallsPlaceholderTitle: 'Tool activity',
    /**
     * @description Informational text displayed when no tool calls have been made in the WebMCP view of the Application panel.
     */
    noCallsPlaceholder: 'Start interacting with your `WebMCP` agent to see real-time tool calls and executions here',
    /**
     * @description Tab title and section header for the tool details in the WebMCP view of the Application panel.
     */
    toolDetails: 'Details',
    /**
     * @description Tooltip and aria label for the button to reveal the tool's DOM node in the Elements panel.
     */
    viewInElementsPanel: 'View in Elements panel',
    /**
     * @description Label for the frame where a tool is registered in the WebMCP view of the Application panel.
     */
    frame: 'Frame',
    /**
     * @description Table column header and details label for the tool name in the WebMCP view of the Application panel.
     */
    name: 'Name',
    /**
     * @description Table column header for the tool call status in the WebMCP view of the Application panel.
     */
    status: 'Status',
    /**
     * @description Table column header and tab title for the tool call input in the WebMCP view of the Application panel.
     */
    input: 'Input',
    /**
     * @description Table column header and tab title for the tool call output in the WebMCP view of the Application panel.
     */
    output: 'Output',
    /**
     * @description Status text for a tool call that is in progress in the WebMCP view of the Application panel.
     */
    inProgress: 'In progress',
    /**
     * @description Tooltip text for the clear log button in the toolbar of the WebMCP view in the Application panel.
     */
    clearLog: 'Clear log',
    /**
     * @description Tooltip text for the close button in the sidebar of the WebMCP view in the Application panel.
     */
    close: 'Close',
    /**
     * @description Placeholder text for the filter input in the toolbar of the WebMCP view in the Application panel.
     */
    filter: 'Filter',
    /**
     * @description Tooltip text and button label for the tool types filter dropdown in the WebMCP view of the Application panel.
     */
    toolTypes: 'Tool types',
    /**
     * @description Tooltip text and button label for the status types filter dropdown in the WebMCP view of the Application panel.
     */
    statusTypes: 'Status types',
    /**
     * @description Tooltip text for the clear filters button in the toolbar of the WebMCP view in the Application panel.
     */
    clearFilters: 'Clear filters',
    /**
     * @description Filter option label for imperative tools in the WebMCP view of the Application panel.
     */
    imperative: 'Imperative',
    /**
     * @description Filter option label for declarative tools in the WebMCP view of the Application panel.
     */
    declarative: 'Declarative',
    /**
     * @description Status text and filter option for a tool call that ended in an error in the WebMCP view of the Application panel.
     */
    error: 'Error',
    /**
     * @description Status text and filter option for a tool call that was canceled in the WebMCP view of the Application panel.
     */
    canceled: 'Canceled',
    /**
     * @description Status text and filter option for a tool call that completed successfully in the WebMCP view of the Application panel.
     */
    completed: 'Completed',
    /**
     * @description Filter option for a tool call that is in progress in the WebMCP view of the Application panel.
     */
    pending: 'In progress',
    /**
     * @description Summary text displaying the total number of tool calls in the WebMCP view of the Application panel.
     * @example {2} PH1
     */
    totalCalls: '{PH1} total calls',
    /**
     * @description Summary text displaying the number of failed tool calls in the WebMCP view of the Application panel.
     * @example {1} PH1
     */
    failed: '{PH1} failed',
    /**
     * @description Summary text displaying the number of canceled tool calls in the WebMCP view of the Application panel.
     * @example {1} PH1
     */
    canceledCount: '{PH1} canceled',
    /**
     * @description Summary text displaying the number of in-progress tool calls in the WebMCP view of the Application panel.
     * @example {1} PH1
     */
    inProgressCount: '{PH1} in progress',
    /**
     * @description Context menu action to copy the name of a tool in the WebMCP view of the Application panel.
     */
    copyName: 'Copy name',
    /**
     * @description Context menu action to copy the description of a tool in the WebMCP view of the Application panel.
     */
    copyDescription: 'Copy description',
    /**
     * @description Context menu action to cancel an in-progress tool call in the WebMCP view of the Application panel.
     */
    cancelCall: 'Cancel',
    /**
     * @description Section header and button label to run a tool in the WebMCP view of the Application panel.
     */
    runTool: 'Run tool',
    /**
     * @description Context menu action to reveal a tool in the tool list in the WebMCP view of the Application panel.
     */
    revealTool: 'Reveal tool',
    /**
     * @description Context menu action, button title, and aria label to edit and run a tool in the WebMCP view of the Application panel.
     */
    editAndRun: 'Edit and run',
    /**
     * @description Button label for the paste button in the WebMCP view of the Application panel.
     */
    paste: 'Paste',
    /**
     * @description Tooltip text for the paste button in the WebMCP view of the Application panel.
     */
    pasteTooltip: 'Paste tool parameters from clipboard as JSON',
    /**
     * @description Notice displayed when a tool has been unregistered in the WebMCP view of the Application panel.
     */
    toolUnregisteredNotice: 'This tool has been unregistered',
    /**
     * @description Label for tool flags in the tool details section of the WebMCP view in the Application panel.
     */
    flags: 'Flags',
    /**
     * @description Label for the tool description in the tool details section of the WebMCP view in the Application panel.
     */
    description: 'Description',
    /**
     * @description Label for the tool origin in the tool details section of the WebMCP view in the Application panel.
     */
    origin: 'Origin',
    /**
     * @description Label for the tool output schema, which describes the structure of the tool's return value, in the tool details section of the WebMCP view in the Application panel.
     */
    outputSchema: 'Output schema',
};
const str_ = i18n.i18n.registerUIStrings('panels/application/WebMCPView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const { widget } = UI.Widget;
export var TabId;
(function (TabId) {
    TabId["DETAILS"] = "webmcp.tool-details";
    TabId["INPUT"] = "webmcp.call-inputs";
    TabId["OUTPUT"] = "webmcp.call-outputs";
})(TabId || (TabId = {}));
export function filterToolCalls(toolCalls, filterState) {
    let filtered = [...toolCalls];
    const statusTypes = filterState.statusTypes;
    if (statusTypes) {
        filtered = filtered.filter(call => {
            const { completed, error, pending, canceled } = statusTypes;
            if (completed && call.result?.status === "Completed" /* Protocol.WebMCP.InvocationStatus.Completed */) {
                return true;
            }
            if (error && call.result?.status === "Error" /* Protocol.WebMCP.InvocationStatus.Error */) {
                return true;
            }
            if (canceled && call.result?.status === "Canceled" /* Protocol.WebMCP.InvocationStatus.Canceled */) {
                return true;
            }
            if (pending && call.result === undefined) {
                return true;
            }
            return false;
        });
    }
    const toolTypes = filterState.toolTypes;
    if (toolTypes) {
        filtered = filtered.filter(call => {
            const { imperative, declarative } = toolTypes;
            if (imperative && !call.tool.isDeclarative) {
                return true;
            }
            if (declarative && call.tool.isDeclarative) {
                return true;
            }
            return false;
        });
    }
    if (filterState.text) {
        const regex = Platform.StringUtilities.createPlainTextSearchRegex(filterState.text, 'i');
        filtered = filtered.filter(call => {
            return regex.test(call.tool.name) || regex.test(call.input) ||
                (call.result?.output !== undefined && regex.test(JSON.stringify(call.result.output))) ||
                (call.result?.errorText && regex.test(call.result.errorText));
        });
    }
    return filtered;
}
function calculateToolStats(calls) {
    const stats = new Map();
    const totals = new Map();
    for (const call of calls) {
        let toolStats = stats.get(call.tool);
        if (!toolStats) {
            toolStats = new Map();
            stats.set(call.tool, toolStats);
        }
        toolStats.set(call.result?.status, (toolStats.get(call.result?.status) ?? 0) + 1);
        totals.set(call.result?.status, (totals.get(call.result?.status) ?? 0) + 1);
    }
    return { totals, stats };
}
function toolStatsIcon(status) {
    switch (status) {
        case "Completed" /* Protocol.WebMCP.InvocationStatus.Completed */:
            return { iconName: 'check-circle', iconColor: 'var(--sys-color-green)' };
        case "Error" /* Protocol.WebMCP.InvocationStatus.Error */:
            return { iconName: 'cross-circle-filled', iconColor: 'var(--sys-color-error)' };
        case "Canceled" /* Protocol.WebMCP.InvocationStatus.Canceled */:
            return { iconName: 'record-stop', iconColor: 'var(--sys-color-on-surface-light)' };
        case undefined:
            return { iconName: 'watch' };
    }
}
function getIconGroupsFromStats(toolStats) {
    const status = [
        "Completed" /* Protocol.WebMCP.InvocationStatus.Completed */,
        "Error" /* Protocol.WebMCP.InvocationStatus.Error */,
        "Canceled" /* Protocol.WebMCP.InvocationStatus.Canceled */,
        undefined,
    ];
    return status
        .map(status => ({
        ...toolStatsIcon(status),
        iconWidth: 'var(--sys-size-8)',
        iconHeight: 'var(--sys-size-8)',
        text: String(toolStats?.get(status) ?? 0),
        status,
    }))
        .filter(({ text }) => text !== '0');
}
export function parsePayload(payload) {
    if (payload === undefined) {
        return { valueObject: undefined, valueString: undefined };
    }
    if (typeof payload === 'string') {
        try {
            return { valueObject: JSON.parse(payload), valueString: undefined };
        }
        catch {
            return { valueObject: undefined, valueString: payload };
        }
    }
    return { valueObject: payload, valueString: undefined };
}
export function getJSONEditorParameters(tool) {
    const parsedSchema = parseToolSchema(tool.inputSchema);
    const metadataByCommand = new Map();
    metadataByCommand.set(tool.name, {
        parameters: parsedSchema.parameters,
        description: tool.description,
        replyArgs: [],
    });
    return {
        metadataByCommand,
        typesByName: parsedSchema.typesByName,
        enumsByName: parsedSchema.enumsByName,
    };
}
function renderFilterMenuButton(label, jslogContext, count, populateMenu) {
    const openMenu = (event) => {
        const buttonElement = event.currentTarget;
        const contextMenu = new UI.ContextMenu.ContextMenu(event, {
            useSoftMenu: true,
            keepOpen: true,
            x: buttonElement.getBoundingClientRect().left,
            y: buttonElement.getBoundingClientRect().top + buttonElement.offsetHeight,
            onSoftMenuClosed: () => setTimeout(() => buttonElement.removeAttribute('aria-expanded'), 50),
        });
        populateMenu(contextMenu);
        buttonElement.setAttribute('aria-expanded', 'true');
        void contextMenu.show();
    };
    // clang-format off
    return html `
    <button
      class="toolbar-button toolbar-item toolbar-has-dropdown"
      aria-haspopup="true"
      jslog=${VisualLogging.dropDown().track({ click: true }).context(jslogContext)}
      @click=${openMenu}
    ><devtools-adorner
        class=${Directives.classMap({ 'active-filters-count': true, hidden: count === 0 })}
        .name=${'countWrapper'}
      ><span>${count}</span></devtools-adorner><div class="toolbar-text">${label}</div><devtools-icon
        name="triangle-down"
        class="toolbar-dropdown-arrow"
      ></devtools-icon></button>`;
    // clang-format on
}
export const DEFAULT_VIEW = (input, output, target) => {
    const tools = input.tools;
    let editorWidget = null;
    const toolStats = calculateToolStats(input.toolCalls);
    const isFilterActive = Boolean(input.filters.text) || Boolean(input.filters.toolTypes) || Boolean(input.filters.statusTypes);
    const toolTypesCount = input.filters.toolTypes ? Object.values(input.filters.toolTypes).filter(Boolean).length : 0;
    const statusTypesCount = input.filters.statusTypes ? Object.values(input.filters.statusTypes).filter(Boolean).length : 0;
    const showToolTypesContextMenu = (contextMenu) => {
        const toggle = (key) => {
            const current = input.filters.toolTypes ?? {};
            const next = { ...current, [key]: !current[key] };
            let toolTypesToPass = next;
            if (!next.imperative && !next.declarative) {
                toolTypesToPass = undefined;
            }
            input.onFilterChange({ ...input.filters, toolTypes: toolTypesToPass });
        };
        contextMenu.defaultSection().appendCheckboxItem(i18nString(UIStrings.imperative), () => toggle('imperative'), { checked: input.filters.toolTypes?.imperative ?? false, jslogContext: 'webmcp.imperative' });
        contextMenu.defaultSection().appendCheckboxItem(i18nString(UIStrings.declarative), () => toggle('declarative'), { checked: input.filters.toolTypes?.declarative ?? false, jslogContext: 'webmcp.declarative' });
    };
    const showStatusTypesContextMenu = (contextMenu) => {
        const toggle = (key) => {
            const current = input.filters.statusTypes ?? {};
            const next = { ...current, [key]: !current[key] };
            let statusTypesToPass = next;
            if (!next.completed && !next.error && !next.pending && !next.canceled) {
                statusTypesToPass = undefined;
            }
            input.onFilterChange({ ...input.filters, statusTypes: statusTypesToPass });
        };
        contextMenu.defaultSection().appendCheckboxItem(i18nString(UIStrings.completed), () => toggle('completed'), { checked: input.filters.statusTypes?.['completed'] ?? false, jslogContext: 'webmcp.completed' });
        contextMenu.defaultSection().appendCheckboxItem(i18nString(UIStrings.error), () => toggle('error'), { checked: input.filters.statusTypes?.['error'] ?? false, jslogContext: 'webmcp.error' });
        contextMenu.defaultSection().appendCheckboxItem(i18nString(UIStrings.canceled), () => toggle('canceled'), { checked: input.filters.statusTypes?.['canceled'] ?? false, jslogContext: 'webmcp.canceled' });
        contextMenu.defaultSection().appendCheckboxItem(i18nString(UIStrings.pending), () => toggle('pending'), { checked: input.filters.statusTypes?.['pending'] ?? false, jslogContext: 'webmcp.pending' });
    };
    const iconName = (call) => {
        switch (call.result?.status) {
            case "Error" /* Protocol.WebMCP.InvocationStatus.Error */:
                return 'cross-circle-filled';
            case "Canceled" /* Protocol.WebMCP.InvocationStatus.Canceled */:
                return 'record-stop';
            case undefined:
                return 'watch';
            default:
                return '';
        }
    };
    const statusString = (call) => {
        switch (call.result?.status) {
            case "Error" /* Protocol.WebMCP.InvocationStatus.Error */:
                return i18nString(UIStrings.error);
            case "Canceled" /* Protocol.WebMCP.InvocationStatus.Canceled */:
                return i18nString(UIStrings.canceled);
            case "Completed" /* Protocol.WebMCP.InvocationStatus.Completed */:
                return i18nString(UIStrings.completed);
            default:
                return i18nString(UIStrings.inProgress);
        }
    };
    const onIconClick = (toolName, status) => {
        let statusTypes = undefined;
        if (status === "Completed" /* Protocol.WebMCP.InvocationStatus.Completed */) {
            statusTypes = { completed: true };
        }
        else if (status === "Error" /* Protocol.WebMCP.InvocationStatus.Error */) {
            statusTypes = { error: true };
        }
        else if (status === "Canceled" /* Protocol.WebMCP.InvocationStatus.Canceled */) {
            statusTypes = { canceled: true };
        }
        else if (status === undefined) {
            statusTypes = { pending: true };
        }
        input.onFilterChange({
            ...input.filters,
            text: toolName,
            statusTypes,
        });
    };
    const onToolContextMenu = (event, tool) => {
        const contextMenu = new UI.ContextMenu.ContextMenu(event);
        contextMenu.defaultSection().appendItem(i18nString(UIStrings.copyName), () => {
            Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(tool.name);
        }, { jslogContext: 'webmcp.copy-tool-name' });
        contextMenu.defaultSection().appendItem(i18nString(UIStrings.copyDescription), () => {
            Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(tool.description);
        }, { jslogContext: 'webmcp.copy-tool-description' });
        void contextMenu.show();
    };
    // clang-format off
    render(html `
    <style>${webMCPViewStyles}</style>
    <style>@scope to (devtools-widget > *) { ${UI.FilterBar.filterStyles} }</style>
    <devtools-split-view class="webmcp-view" direction="row" sidebar-position="second" name="webmcp-split-view" jslog=${VisualLogging.pane('webmcp-view')}>
      <div slot="main" class="call-log" jslog=${VisualLogging.section('call-log')}>
        <div class="webmcp-toolbar-container" role="toolbar" jslog=${VisualLogging.toolbar()}>
          <devtools-toolbar class="webmcp-toolbar" role="presentation" wrappable>
            <devtools-button title=${i18nString(UIStrings.clearLog)}
                             .iconName=${'clear'}
                             .variant=${"toolbar" /* Buttons.Button.Variant.TOOLBAR */}
                             .jslogContext=${'clear'}
                             @click=${input.onClearLogClick}></devtools-button>
            <div class="toolbar-divider"></div>
            <devtools-toolbar-input type="filter"
                                    placeholder=${i18nString(UIStrings.filter)}
                                    @change=${(e) => input.onFilterChange({ ...input.filters, text: e.detail })}
                                    .value=${input.filters.text}>
            </devtools-toolbar-input>
            <div class="toolbar-divider"></div>
            ${renderFilterMenuButton(i18nString(UIStrings.toolTypes), 'webmcp.tool-types', toolTypesCount, showToolTypesContextMenu)}
            <div class="toolbar-divider"></div>
            ${renderFilterMenuButton(i18nString(UIStrings.statusTypes), 'webmcp.status-types', statusTypesCount, showStatusTypesContextMenu)}
            <div class="toolbar-spacer"></div>
            <devtools-button title=${i18nString(UIStrings.clearFilters)}
                             .iconName=${'filter-clear'}
                             .variant=${"toolbar" /* Buttons.Button.Variant.TOOLBAR */}
                             .jslogContext=${'clear-filter'}
                             @click=${() => input.onFilterChange({ text: '' })}
                             ?hidden=${!isFilterActive}></devtools-button>
          </devtools-toolbar>
        </div>
        ${input.toolCalls.length > 0 ? html `
          <devtools-split-view name="webmcp-call-split-view"
                               direction="column"
                               sidebar-position="second"
                               show=${input.selectedCall ? 'both' : 'main'}>
            <div slot="main" style="display: flex; flex-direction: column; overflow: hidden; height: 100%;">
              <devtools-data-grid striped .template=${html `
                <table>
                  <style>${webMCPViewStyles}</style>
                  <tr>
                    <th id="name" weight="20">
                      ${i18nString(UIStrings.name)}
                    </th>
                    <th id="status" weight="20">${i18nString(UIStrings.status)}</th>
                            ${!input.selectedCall ? html `
                    <th id="input" weight="30">${i18nString(UIStrings.input)}</th>
                    <th id="output" weight="30">${i18nString(UIStrings.output)}</th>
                            ` : nothing}
                  </tr>
                      ${Directives.repeat(input.toolCalls, call => call.invocationId + '-' + (call.result?.status ?? ''), call => html `
                    <tr class=${Directives.classMap({
        'status-error': call.result?.status === "Error" /* Protocol.WebMCP.InvocationStatus.Error */,
        'status-cancelled': call.result?.status === "Canceled" /* Protocol.WebMCP.InvocationStatus.Canceled */,
        selected: call === input.selectedCall,
    })} jslog=${VisualLogging.tableRow().track({ click: true })} @click=${() => input.onCallSelect(call)}
                        @contextmenu=${(e) => {
        const contextMenu = e.detail;
        const isUnregistered = !input.tools.includes(call.tool);
        contextMenu.defaultSection().appendItem(i18nString(UIStrings.revealTool), () => {
            input.onRevealTool(call.tool);
        }, { jslogContext: 'webmcp.reveal-tool', disabled: isUnregistered });
        contextMenu.defaultSection().appendItem(i18nString(UIStrings.editAndRun), () => {
            const payload = parsePayload(call.input);
            input.onRevealTool(call.tool, payload.valueObject);
        }, { jslogContext: 'webmcp.edit-and-run', disabled: isUnregistered });
        if (call.result === undefined) {
            contextMenu.defaultSection().appendItem(i18nString(UIStrings.cancelCall), () => {
                call.cancel();
            }, { jslogContext: 'webmcp.cancel-call' });
        }
    }}>
                      <td @click=${(e) => {
        e.stopPropagation();
        input.onCallSelect(call, "webmcp.tool-details" /* TabId.DETAILS */);
    }}>
                        <div class="name-cell">
                          <span>${call.tool.name}</span>
                          <button class="run-tool-action-button"
                                  title=${i18nString(UIStrings.editAndRun)}
                                  aria-label=${i18nString(UIStrings.editAndRun)}
                                  jslog=${VisualLogging.action('edit-and-run').track({ click: true })}
                                  @click=${(e) => {
        e.stopPropagation();
        const payload = parsePayload(call.input);
        input.onRevealTool(call.tool, payload.valueObject);
    }}>
                            <devtools-icon name="goto-filled"></devtools-icon>
                          </button>
                        </div>
                      </td>
                      <td @click=${(e) => {
        e.stopPropagation();
        input.onCallSelect(call, "webmcp.call-outputs" /* TabId.OUTPUT */);
    }}>
                        <div class="status-cell">
                          ${iconName(call) ? html `<devtools-icon class="small" name=${iconName(call)}></devtools-icon>`
        : ''}
                          <span>${statusString(call)}</span>
                        </div>
                      </td>
                      ${!input.selectedCall ? html `
                        <td @click=${(e) => {
        e.stopPropagation();
        input.onCallSelect(call, "webmcp.call-inputs" /* TabId.INPUT */);
    }}>${call.input}</td>
                        <td @click=${(e) => {
        e.stopPropagation();
        input.onCallSelect(call, "webmcp.call-outputs" /* TabId.OUTPUT */);
    }}>${call.result?.output !== undefined ? JSON.stringify(call.result.output)
        : call.result?.errorText ?? ''}</td>
                        ` : nothing}
                    </tr>
                  `)}
                  </table>`}>
              </devtools-data-grid>
            </div>
            <div slot="sidebar" style="height: 100%; display: flex; flex-direction: column; overflow: hidden;">
              <devtools-tabbed-pane
                class="call-details-tabbed-pane"
                @select=${(e) => input.onTabSelect(e.detail.tabId)}>
                <devtools-button
                  slot="left"
                  .iconName=${'cross'}
                  .size=${"SMALL" /* Buttons.Button.Size.SMALL */}
                  .variant=${"icon" /* Buttons.Button.Variant.ICON */}
                  .jslogContext=${'close'}
                  title=${i18nString(UIStrings.close)}
                  @click=${() => input.onCallSelect(null)}
                ></devtools-button>
                <devtools-widget
                  id=${"webmcp.tool-details" /* TabId.DETAILS */}
                  ?selected=${Directives.live(input.selectedTab === "webmcp.tool-details" /* TabId.DETAILS */)}
                  label=${i18nString(UIStrings.toolDetails)}
                  ${widget(ToolDetailsWidget, { tool: input.selectedCall?.tool, isUnregistered: input.selectedCall ? !input.tools.includes(input.selectedCall.tool) : false })}>
                </devtools-widget>
                <devtools-widget
                  id=${"webmcp.call-inputs" /* TabId.INPUT */}
                  ?selected=${Directives.live(input.selectedTab === "webmcp.call-inputs" /* TabId.INPUT */)}
                  label=${i18nString(UIStrings.input)}
                  ${widget(PayloadWidget, parsePayload(input.selectedCall?.input))}>
                </devtools-widget>
                <devtools-widget
                  id=${"webmcp.call-outputs" /* TabId.OUTPUT */}
                  ?selected=${Directives.live(input.selectedTab === "webmcp.call-outputs" /* TabId.OUTPUT */)}
                  label=${i18nString(UIStrings.output)}
                  ${widget(PayloadWidget, {
        valueObject: input.selectedCall?.result?.output,
        errorText: input.selectedCall?.result?.errorText,
        symbolizedError: input.selectedCall?.result?.symbolizedError,
    })}>
                </devtools-widget>
              </devtools-tabbed-pane>
            </div>
          </devtools-split-view>
          <div class="webmcp-toolbar-container" role="toolbar" jslog=${VisualLogging.toolbar('summary')}>
            <devtools-toolbar class="webmcp-toolbar" role="presentation" wrappable>
              <span class="toolbar-text">${i18nString(UIStrings.totalCalls, { PH1: input.toolCalls.length })}</span>
              <div class="toolbar-divider"></div>
              <span class="toolbar-text status-error-text">${i18nString(UIStrings.failed, { PH1: toolStats.totals.get("Error" /* Protocol.WebMCP.InvocationStatus.Error */) ?? 0 })}</span>
              <div class="toolbar-divider"></div>
              <span class="toolbar-text status-cancelled-text">${i18nString(UIStrings.canceledCount, { PH1: toolStats.totals.get("Canceled" /* Protocol.WebMCP.InvocationStatus.Canceled */) ?? 0 })}</span>
              <div class="toolbar-divider"></div>
              <span class="toolbar-text">${i18nString(UIStrings.inProgressCount, { PH1: toolStats.totals.get(undefined) ?? 0 })}</span>
            </devtools-toolbar>
          </div>
        ` : html `
        ${UI.Widget.widget(UI.EmptyWidget.EmptyWidget, { header: i18nString(UIStrings.noCallsPlaceholderTitle),
        text: i18nString(UIStrings.noCallsPlaceholder) })}
        `}
      </div>
      <devtools-split-view slot="sidebar"
                           direction="column"
                           sidebar-position="second"
                           name="webmcp-details-split-view"
                           show=${input.selectedTool ? 'both' : 'main'}>
        <div slot="main" class="tool-list" jslog=${VisualLogging.section('tool-list')}>
          <div class="section-title">${i18nString(UIStrings.toolRegistry)}</div>
          ${tools.length === 0 ? html `
          ${UI.Widget.widget(UI.EmptyWidget.EmptyWidget, { header: i18nString(UIStrings.noToolsPlaceholderTitle),
        text: i18nString(UIStrings.noToolsPlaceholder) })}
          ` : html `
            <devtools-list class="square-corners">
              ${tools.map(tool => html `
                    <div class=${Directives.classMap({ 'tool-item': true, selected: tool === input.selectedTool?.tool })}
                         jslog=${VisualLogging.item().track({ click: true }).context('tool')}
                         @click=${() => input.onToolSelect(tool)}
                         @contextmenu=${(e) => onToolContextMenu(e, tool)}>
                    <div class="tool-name-container">
                      <div class="tool-name source-code">${tool.name}</div>
                    <div class="tool-icons">
                      ${getIconGroupsFromStats(toolStats.stats.get(tool)).map(group => html `
                        <icon-button
                          .data=${{
        groups: [group],
        clickHandler: () => onIconClick(tool.name, group.status),
    }}
                          jslog=${VisualLogging.action('filter-by-status').track({ click: true })}
                          @click=${(e) => e.stopPropagation()}></icon-button>`)}
                    </div>
                    </div>
                    <div class="tool-description">${tool.description}</div>
                </div>`)}
            </devtools-list>
          `}
        </div>
        <div slot="sidebar" class="tool-details" jslog=${VisualLogging.section('tool-details')}>
          <div class="section-title">
            <devtools-button
              .iconName=${'cross'}
              .size=${"SMALL" /* Buttons.Button.Size.SMALL */}
              .variant=${"icon" /* Buttons.Button.Variant.ICON */}
              .jslogContext=${'close'}
              title=${i18nString(UIStrings.close)}
              @click=${() => input.onToolSelect(null)}
            ></devtools-button>
            <span>${i18nString(UIStrings.toolDetails)}</span>
          </div>
          ${input.selectedTool ? html `
            <div class="sidebar-tool-details">
              ${widget(ToolDetailsWidget, { tool: input.selectedTool.tool })}
            </div>
            <div class="section-title">
              <span>${i18nString(UIStrings.runTool)}</span>
              <div style="flex: auto;"></div>
              <devtools-button
                .iconName=${'import'}
                .size=${"SMALL" /* Buttons.Button.Size.SMALL */}
                .variant=${"text" /* Buttons.Button.Variant.TEXT */}
                .jslogContext=${'paste'}
                title=${i18nString(UIStrings.pasteTooltip)}
                @click=${input.onPaste}
              >${i18nString(UIStrings.paste)}</devtools-button>
            </div>
            <devtools-widget
              class="json-editor-widget"
              ${widget(ProtocolMonitor.JSONEditor.JSONEditor, {
        displayTargetSelector: false,
        displayCommandInput: false,
        displayToolbar: false,
        ...getJSONEditorParameters(input.selectedTool.tool),
        commandToDisplay: {
            command: input.selectedTool.tool.name,
            parameters: input.selectedTool.parameters || {},
        },
    })}
              ${UI.Widget.widgetRef(ProtocolMonitor.JSONEditor.JSONEditor, e => { editorWidget = e; })}
              @submiteditor=${(e) => input.onRunTool({ data: e.detail })}
            ></devtools-widget>
            <devtools-button
              class="webmcp-run-tool-button"
              .variant=${"outlined" /* Buttons.Button.Variant.OUTLINED */}
              .size=${"SMALL" /* Buttons.Button.Size.SMALL */}
              .jslogContext=${'run-tool'}
              @click=${() => {
        if (editorWidget && input.selectedTool) {
            const params = editorWidget.getParameters();
            input.onRunTool({
                data: {
                    command: input.selectedTool.tool.name,
                    parameters: params,
                },
            });
        }
    }}>${i18nString(UIStrings.runTool)}</devtools-button>
          ` : nothing}
        </div>
      </devtools-split-view>
    </devtools-split-view>
  `, target);
    // clang-format on
};
export class WebMCPView extends UI.Widget.VBox {
    #view;
    #selectedTool = null;
    #selectedCall = null;
    #selectedTab = undefined;
    #lastDevToolsInvocationId = null;
    #filterState = {
        text: '',
    };
    constructor(target, view = DEFAULT_VIEW) {
        super(target);
        this.#view = view;
        SDK.TargetManager.TargetManager.instance().observeModels(WebMCP.WebMCPModel.WebMCPModel, {
            modelAdded: (model) => this.#webMCPModelAdded(model),
            modelRemoved: (model) => this.#webMCPModelRemoved(model),
        });
        this.requestUpdate();
    }
    #webMCPModelAdded(model) {
        model.addEventListener("ToolsAdded" /* WebMCP.WebMCPModel.Events.TOOLS_ADDED */, this.requestUpdate, this);
        model.addEventListener("ToolsRemoved" /* WebMCP.WebMCPModel.Events.TOOLS_REMOVED */, this.#toolsRemoved, this);
        model.addEventListener("ToolInvoked" /* WebMCP.WebMCPModel.Events.TOOL_INVOKED */, this.#toolInvoked, this);
        model.addEventListener("ToolResponded" /* WebMCP.WebMCPModel.Events.TOOL_RESPONDED */, this.requestUpdate, this);
    }
    #webMCPModelRemoved(model) {
        model.removeEventListener("ToolsAdded" /* WebMCP.WebMCPModel.Events.TOOLS_ADDED */, this.requestUpdate, this);
        model.removeEventListener("ToolsRemoved" /* WebMCP.WebMCPModel.Events.TOOLS_REMOVED */, this.#toolsRemoved, this);
        model.removeEventListener("ToolInvoked" /* WebMCP.WebMCPModel.Events.TOOL_INVOKED */, this.#toolInvoked, this);
        model.removeEventListener("ToolResponded" /* WebMCP.WebMCPModel.Events.TOOL_RESPONDED */, this.requestUpdate, this);
        if (this.#selectedTool && model.toolForId(this.#selectedTool.tool.toolId) === this.#selectedTool.tool) {
            this.#selectedTool = null;
        }
        if (this.#selectedCall && model.toolCallForId(this.#selectedCall.invocationId) === this.#selectedCall) {
            this.#selectedCall = null;
        }
        if (this.isShowing()) {
            this.requestUpdate();
        }
    }
    #toolInvoked(event) {
        const call = event.data;
        if (call.invocationId === this.#lastDevToolsInvocationId) {
            this.#selectedCall = call;
            this.#lastDevToolsInvocationId = null;
        }
        this.requestUpdate();
    }
    #toolsRemoved(event) {
        if (this.#selectedTool && event.data.includes(this.#selectedTool.tool)) {
            this.#selectedTool = null;
        }
        this.requestUpdate();
    }
    #handleClearLogClick = () => {
        const models = SDK.TargetManager.TargetManager.instance().models(WebMCP.WebMCPModel.WebMCPModel);
        for (const model of models) {
            model.clearCalls();
        }
        this.#selectedCall = null;
        this.requestUpdate();
    };
    #handleFilterChange = (filters) => {
        this.#filterState = filters;
        this.requestUpdate();
    };
    #getTools() {
        const models = SDK.TargetManager.TargetManager.instance().models(WebMCP.WebMCPModel.WebMCPModel);
        const tools = models.flatMap(model => model.tools.toArray());
        return tools.sort((a, b) => a.name.localeCompare(b.name));
    }
    revealTool(tool) {
        if (!this.#getTools().includes(tool)) {
            return;
        }
        this.#selectedTool = { tool };
        this.requestUpdate();
    }
    wasShown() {
        super.wasShown();
        this.requestUpdate();
    }
    performUpdate() {
        const models = SDK.TargetManager.TargetManager.instance().models(WebMCP.WebMCPModel.WebMCPModel);
        const toolCalls = models.flatMap(model => model.toolCalls);
        const filteredCalls = filterToolCalls(toolCalls, this.#filterState);
        const tools = this.#getTools();
        const input = {
            tools,
            selectedTool: this.#selectedTool,
            onToolSelect: tool => {
                this.#selectedTool = tool ? { tool } : null;
                this.requestUpdate();
            },
            onRevealTool: (tool, parameters) => {
                this.#selectedTool = { tool, parameters };
                this.requestUpdate();
            },
            selectedCall: this.#selectedCall,
            selectedTab: this.#selectedTab,
            onCallSelect: (call, tabId) => {
                if (call === null) {
                    this.#selectedCall = null;
                }
                else if (this.#selectedCall === null) {
                    this.#selectedCall = call;
                    this.#selectedTab = tabId;
                }
                else {
                    this.#selectedCall = call;
                    this.#selectedTab = undefined;
                }
                this.requestUpdate();
            },
            onTabSelect: tabId => {
                this.#selectedTab = tabId;
            },
            toolCalls: filteredCalls,
            filters: this.#filterState,
            onClearLogClick: this.#handleClearLogClick,
            onFilterChange: this.#handleFilterChange,
            onRunTool: async (event) => {
                if (this.#selectedTool) {
                    this.#selectedTool.parameters = event.data.parameters || {};
                    this.#lastDevToolsInvocationId = await this.#selectedTool.tool.invoke(this.#selectedTool.parameters) ?? null;
                    if (this.#lastDevToolsInvocationId) {
                        const models = SDK.TargetManager.TargetManager.instance().models(WebMCP.WebMCPModel.WebMCPModel);
                        const call = models.flatMap(model => model.toolCalls).find(c => c.invocationId === this.#lastDevToolsInvocationId);
                        if (call) {
                            this.#selectedCall = call;
                            this.#lastDevToolsInvocationId = null;
                        }
                    }
                    this.requestUpdate();
                }
            },
            onPaste: async () => {
                try {
                    const text = await navigator.clipboard.readText();
                    const json = JSON.parse(text);
                    if (typeof json !== 'object' || json === null || Array.isArray(json)) {
                        throw new Error('Pasted JSON must be an object');
                    }
                    if (this.#selectedTool) {
                        this.#selectedTool.parameters = json;
                        this.requestUpdate();
                    }
                }
                catch {
                }
            },
        };
        this.#view(input, undefined, this.contentElement);
        this.#selectedTab = undefined;
    }
}
const schemaObjectTreeCache = new WeakMap();
function getSchemaObjectTree(schema) {
    let objectTree = schemaObjectTreeCache.get(schema);
    if (!objectTree) {
        objectTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(new SDK.RemoteObject.LocalJSONObject(schema), {
            readOnly: true,
            propertiesMode: 1 /* ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED */,
        });
        objectTree.expanded = true;
        schemaObjectTreeCache.set(schema, objectTree);
    }
    return objectTree;
}
export const PAYLOAD_DEFAULT_VIEW = (input, output, target) => {
    if (input.valueObject === undefined && input.valueString === undefined && !input.errorText &&
        !input.symbolizedError) {
        render(nothing, target);
        return;
    }
    const isParsable = input.valueObject !== undefined;
    const createPayload = (parsedInput) => {
        const object = new SDK.RemoteObject.LocalJSONObject(parsedInput);
        const objectTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(object, {
            readOnly: true,
            propertiesMode: 1 /* ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED */,
        });
        objectTree.expanded = true;
        return html `<devtools-tree .template=${html `
          <style>${ObjectUI.ObjectPropertiesSection.objectValueStyles}</style>
          <style>${ObjectUI.ObjectPropertiesSection.objectPropertiesSectionStyles}</style>
          <ul role="tree">
            <li role=treeitem class="object-properties-section-root-element object-properties-section source-code" open>
              ${object.description}
              ${object.hasChildren ? ObjectUI.ObjectPropertiesSection.renderObjectTree(objectTree) : nothing}
            </li>
          </ul>
        `}></devtools-tree>`;
    };
    const createSourceText = (text) => html `<div class="payload-value source-code">${text}</div>`;
    const createErrorText = (text) => html `<div class="payload-value source-code error-text">${text}</div>`;
    const createException = (error) => {
        if (!error) {
            return nothing;
        }
        return html `
      <div class="payload-value source-code error-text">
        <devtools-widget
          ${UI.Widget.widget(Console.SymbolizedErrorWidget.SymbolizedErrorWidget, { error })}
        ></devtools-widget>
      </div>
    `;
    };
    render(html `
    <style>${webMCPViewStyles}</style>
    <div class="call-payload-view">
      <div class="call-payload-content">
            ${isParsable ?
        createPayload(input.valueObject) :
        (input.valueString !== undefined ?
            createSourceText(input.valueString) :
            (input.symbolizedError ? createException(input.symbolizedError) :
                (input.errorText ? createErrorText(input.errorText) : nothing)))}
      </div>
    </div>
  `, target);
};
export class PayloadWidget extends UI.Widget.Widget {
    #valueObject;
    #valueString;
    #errorText;
    #symbolizedErrorPromise;
    #symbolizedError;
    #view;
    constructor(element, view = PAYLOAD_DEFAULT_VIEW) {
        super(element);
        this.#view = view;
    }
    set valueObject(valueObject) {
        this.#valueObject = valueObject;
        this.requestUpdate();
    }
    get valueObject() {
        return this.#valueObject;
    }
    set valueString(valueString) {
        this.#valueString = valueString;
        this.requestUpdate();
    }
    get valueString() {
        return this.#valueString;
    }
    set errorText(errorText) {
        this.#errorText = errorText;
        this.requestUpdate();
    }
    get errorText() {
        return this.#errorText;
    }
    async #updateSymbolizedError(symbolizedErrorPromise) {
        if (this.#symbolizedErrorPromise === symbolizedErrorPromise) {
            return;
        }
        this.#symbolizedErrorPromise = symbolizedErrorPromise;
        this.#symbolizedError = undefined;
        this.requestUpdate();
        const symbolizedError = await symbolizedErrorPromise;
        if (this.#symbolizedErrorPromise === symbolizedErrorPromise) {
            this.#symbolizedError = symbolizedError || null;
            this.requestUpdate();
        }
    }
    set symbolizedError(symbolizedErrorPromise) {
        void this.#updateSymbolizedError(symbolizedErrorPromise);
    }
    get symbolizedError() {
        return this.#symbolizedErrorPromise;
    }
    wasShown() {
        super.wasShown();
        this.requestUpdate();
    }
    performUpdate() {
        const input = {
            valueObject: this.#valueObject,
            valueString: this.#valueString,
            errorText: this.#errorText,
            symbolizedError: this.#symbolizedError,
        };
        this.#view(input, undefined, this.contentElement);
    }
}
// clang-format off
const TOOL_DETAILS_VIEW = (input, output, target) => {
    if (!input.tool) {
        render(nothing, target);
        return;
    }
    const tool = input.tool;
    const origin = input.origin;
    const flags = tool.flags;
    const outputSchema = tool.outputSchema;
    const formatter = new Intl.ListFormat(i18n.DevToolsLocale.DevToolsLocale.instance().locale, {
        style: 'short',
        type: 'unit',
    });
    const formattedFlags = formatter.format(flags);
    render(html `
    <style>${webMCPViewStyles}</style>
    <div class="tool-details-grid">
      <div class="label">${i18nString(UIStrings.name)}</div>
      <div class="value source-code">${tool.name}</div>
      <div class="label">${i18nString(UIStrings.description)}</div>
      <div class="value">${tool.description}</div>
      ${flags.length > 0 ? html `
      <div class="label">${i18nString(UIStrings.flags)}</div>
      <div class="value">${formattedFlags}</div>
      ` : nothing}
      ${outputSchema ? html `
      <div class="label">${i18nString(UIStrings.outputSchema)}</div>
      <div class="value schema">
        ${widget(ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget, {
        objectTree: getSchemaObjectTree(outputSchema),
        skipProto: true,
        showOverflow: false,
    })}
      </div>
      ` : nothing}
      ${tool.frame ? html `
      <div class="label">${i18nString(UIStrings.frame)}</div>
      <div class="value">${Components.Linkifier.Linkifier.linkifyRevealable(tool.frame, tool.frame.displayName())}</div>
      ` : nothing}
      ${origin instanceof SDK.DOMModel.DOMNode ? html `
      <div class="label">${i18nString(UIStrings.origin)}</div>
      <div class="value tool-origin-container">
        <span
            class="node-text-container source-code tool-origin-node"
            data-label="true"
            @mouseenter=${() => input.highlightNode(origin)}
            @mouseleave=${input.clearHighlight}>
          <devtools-node-text .data=${{
        nodeId: origin.getAttribute('id') || undefined,
        nodeTitle: origin.nodeNameInCorrectCase(),
        nodeClasses: origin.getAttribute('class')?.split(/\s+/).filter(s => Boolean(s)),
    }}>
          </devtools-node-text>
        </span>
        <devtools-button class="show-element"
           .title=${i18nString(UIStrings.viewInElementsPanel)}
           aria-label=${i18nString(UIStrings.viewInElementsPanel)}
           .iconName=${'select-element'}
           .jslogContext=${'elements.select-element'}
           .size=${"SMALL" /* Buttons.Button.Size.SMALL */}
           .variant=${"icon" /* Buttons.Button.Variant.ICON */}
           @click=${() => input.revealNode(origin)}
           ></devtools-button>
      </div>` : origin ? html `
      <div class="label">${i18nString(UIStrings.origin)}</div>
      <div class="value stack-trace">
        ${widget(Components.JSPresentationUtils.StackTracePreviewContent, { stackTrace: origin, options: { expandable: true } })}
      </div>` : nothing}
    </div>
    ${input.isUnregistered ? html `
      <div class="call-to-action">
        <div class="call-to-action-body">
          <div class="explanation">
            <devtools-icon class="inline-icon medium" name="warning-filled"></devtools-icon>
            ${i18nString(UIStrings.toolUnregisteredNotice)}
          </div>
        </div>
      </div>
    ` : nothing}
  `, target);
};
// clang-format on
export class ToolDetailsWidget extends UI.Widget.Widget {
    #tool = null;
    #origin;
    #isUnregistered = false;
    #view;
    constructor(element, view = TOOL_DETAILS_VIEW) {
        super(element);
        this.#view = view;
    }
    set isUnregistered(isUnregistered) {
        if (this.#isUnregistered === isUnregistered) {
            return;
        }
        this.#isUnregistered = isUnregistered;
        this.requestUpdate();
    }
    get isUnregistered() {
        return this.#isUnregistered;
    }
    set tool(tool) {
        if (this.#tool === tool) {
            return;
        }
        this.#tool = tool;
        this.#origin = undefined;
        if (this.#tool) {
            void this.#setToolOrigin(this.#tool);
        }
        this.requestUpdate();
    }
    async #setToolOrigin(tool) {
        const origin = await (tool.node ? tool.node.resolvePromise() : tool.stackTrace);
        if (this.#tool === tool && origin) {
            this.#origin = origin;
            this.requestUpdate();
        }
    }
    get tool() {
        return this.#tool;
    }
    #highlightNode = (node) => {
        node.highlight();
    };
    #clearHighlight = () => {
        SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
    };
    #revealNode = (node) => {
        void Common.Revealer.reveal(node);
        void node.scrollIntoView();
    };
    performUpdate() {
        const viewInput = {
            tool: this.#tool,
            isUnregistered: this.#isUnregistered,
            origin: this.#origin,
            highlightNode: this.#highlightNode,
            clearHighlight: this.#clearHighlight,
            revealNode: this.#revealNode,
        };
        this.#view(viewInput, undefined, this.contentElement);
    }
    wasShown() {
        super.wasShown();
        this.requestUpdate();
    }
}
const parsedSchemaCache = new WeakMap();
export function parseToolSchema(schema) {
    if (typeof schema === 'object' && schema !== null) {
        const cached = parsedSchemaCache.get(schema);
        if (cached) {
            return cached;
        }
    }
    const typesByName = new Map();
    const enumsByName = new Map();
    const simpleTypesByName = new Map();
    let typeCount = 0;
    function createEnumRecord(values) {
        const enumRecord = {};
        for (const val of values) {
            enumRecord[String(val)] = String(val);
        }
        return enumRecord;
    }
    function preScanDefinition(name, def) {
        if (typeof def === 'boolean') {
            return;
        }
        if (def.type === 'string' && def.enum) {
            enumsByName.set(name, createEnumRecord(def.enum));
        }
        else if (def.type && typeof def.type === 'string' && def.type !== 'object' && def.type !== 'array') {
            let paramType = "string" /* ProtocolMonitor.JSONEditor.ParameterType.STRING */;
            switch (def.type) {
                case 'number':
                case 'integer':
                    paramType = "number" /* ProtocolMonitor.JSONEditor.ParameterType.NUMBER */;
                    break;
                case 'boolean':
                    paramType = "boolean" /* ProtocolMonitor.JSONEditor.ParameterType.BOOLEAN */;
                    break;
            }
            simpleTypesByName.set(name, paramType);
        }
    }
    function parseDefinition(name, def) {
        if (typeof def === 'boolean') {
            return;
        }
        if (def.type === 'object' && def.properties) {
            const nestedParams = [];
            for (const [key, value] of Object.entries(def.properties)) {
                const isOpt = !(def.required || []).includes(key);
                nestedParams.push(parseProperty(key, value, isOpt));
            }
            typesByName.set(name, nestedParams);
        }
    }
    // First pass: populate enums and simple types
    if (schema.definitions) {
        for (const [name, def] of Object.entries(schema.definitions)) {
            preScanDefinition(name, def);
        }
    }
    if (schema.$defs) {
        for (const [name, def] of Object.entries(schema.$defs)) {
            preScanDefinition(name, def);
        }
    }
    // Second pass: parse objects
    if (schema.definitions) {
        for (const [name, def] of Object.entries(schema.definitions)) {
            parseDefinition(name, def);
        }
    }
    if (schema.$defs) {
        for (const [name, def] of Object.entries(schema.$defs)) {
            parseDefinition(name, def);
        }
    }
    function parseProperty(name, propDef, optional) {
        if (typeof propDef === 'boolean') {
            return {
                name,
                optional,
                description: '',
                type: "string" /* ProtocolMonitor.JSONEditor.ParameterType.STRING */,
                isCorrectType: true,
            };
        }
        const prop = propDef;
        if (prop.$ref) {
            const typeRef = prop.$ref.split('/').pop() || '';
            let paramType = "object" /* ProtocolMonitor.JSONEditor.ParameterType.OBJECT */;
            if (enumsByName.has(typeRef)) {
                paramType = "string" /* ProtocolMonitor.JSONEditor.ParameterType.STRING */;
            }
            else {
                const simpleType = simpleTypesByName.get(typeRef);
                if (simpleType !== undefined) {
                    paramType = simpleType;
                }
            }
            return {
                name,
                optional,
                description: prop.description || '',
                type: paramType,
                typeRef,
                isCorrectType: true,
            };
        }
        const typeStr = Array.isArray(prop.type) ? prop.type[0] : prop.type;
        let type = typeStr === 'integer' ? 'number' : typeStr;
        if (!typeStr) {
            if (prop.properties) {
                type = 'object';
            }
            else if (prop.items) {
                type = 'array';
            }
            else {
                type = 'unknown';
            }
        }
        const description = prop.description || '';
        let paramType = "unknown" /* ProtocolMonitor.JSONEditor.ParameterType.UNKNOWN */;
        switch (type) {
            case 'string':
                paramType = "string" /* ProtocolMonitor.JSONEditor.ParameterType.STRING */;
                break;
            case 'number':
                paramType = "number" /* ProtocolMonitor.JSONEditor.ParameterType.NUMBER */;
                break;
            case 'boolean':
                paramType = "boolean" /* ProtocolMonitor.JSONEditor.ParameterType.BOOLEAN */;
                break;
            case 'object':
                paramType = "object" /* ProtocolMonitor.JSONEditor.ParameterType.OBJECT */;
                break;
            case 'array':
                paramType = "array" /* ProtocolMonitor.JSONEditor.ParameterType.ARRAY */;
                break;
        }
        const base = {
            name,
            optional,
            description,
            type: paramType,
            isCorrectType: true,
        };
        if (type === 'object') {
            if (prop.properties) {
                const typeRef = `Object_${++typeCount}`;
                const nestedParams = [];
                for (const [key, value] of Object.entries(prop.properties)) {
                    const isOpt = !(prop.required || []).includes(key);
                    nestedParams.push(parseProperty(key, value, isOpt));
                }
                typesByName.set(typeRef, nestedParams);
                base.typeRef = typeRef;
            }
            else {
                base.isKeyEditable = true;
            }
        }
        else if (type === 'array') {
            const items = prop.items && !Array.isArray(prop.items) && typeof prop.items !== 'boolean' ? prop.items : undefined;
            if (items) {
                const itemTypeStr = Array.isArray(items.type) ? items.type[0] : items.type;
                if (items.$ref) {
                    base.typeRef = items.$ref.split('/').pop() || '';
                }
                else if (itemTypeStr === 'object' && items.properties) {
                    const typeRef = `Object_${++typeCount}`;
                    const nestedParams = [];
                    for (const [key, value] of Object.entries(items.properties)) {
                        const isOpt = !(items.required || []).includes(key);
                        nestedParams.push(parseProperty(key, value, isOpt));
                    }
                    typesByName.set(typeRef, nestedParams);
                    base.typeRef = typeRef;
                }
                else if (itemTypeStr) {
                    const itemType = itemTypeStr === 'integer' ? 'number' : itemTypeStr;
                    if (itemType === 'string' && items.enum) {
                        const typeRef = `Enum_${++typeCount}`;
                        enumsByName.set(typeRef, createEnumRecord(items.enum));
                        base.typeRef = typeRef;
                    }
                    else {
                        base.typeRef = itemType;
                    }
                }
                else {
                    base.typeRef = 'string';
                }
            }
            else {
                base.typeRef = 'string';
            }
        }
        else if (type === 'string' && prop.enum) {
            const typeRef = `Enum_${++typeCount}`;
            enumsByName.set(typeRef, createEnumRecord(prop.enum));
            base.typeRef = typeRef;
        }
        return base;
    }
    const parameters = [];
    if ((schema.type === 'object' || !schema.type) && schema.properties) {
        for (const [key, value] of Object.entries(schema.properties)) {
            const isOpt = !(schema.required || []).includes(key);
            parameters.push(parseProperty(key, value, isOpt));
        }
    }
    const result = { parameters, typesByName, enumsByName };
    if (typeof schema === 'object' && schema !== null) {
        parsedSchemaCache.set(schema, result);
    }
    return result;
}
//# sourceMappingURL=WebMCPView.js.map