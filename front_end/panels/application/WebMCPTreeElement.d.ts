import type * as Platform from '../../core/platform/platform.js';
import type * as WebMCP from '../../models/web_mcp/web_mcp.js';
import { ApplicationPanelTreeElement } from './ApplicationPanelTreeElement.js';
import type { ResourcesPanel } from './ResourcesPanel.js';
export declare class WebMCPTreeElement extends ApplicationPanelTreeElement {
    #private;
    constructor(storagePanel: ResourcesPanel);
    get itemURL(): Platform.DevToolsPath.UrlString;
    onselect(selectedByUser?: boolean): boolean;
    revealTool(tool: WebMCP.WebMCPModel.Tool): void;
}
