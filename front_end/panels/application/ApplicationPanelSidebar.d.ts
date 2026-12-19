import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import type * as WebMCP from '../../models/web_mcp/web_mcp.js';
import * as UI from '../../ui/legacy/legacy.js';
import { ApplicationPanelTreeElement, ExpandableApplicationPanelTreeElement } from './ApplicationPanelTreeElement.js';
import { BackgroundServiceModel } from './BackgroundServiceModel.js';
import { BounceTrackingMitigationsTreeElement } from './BounceTrackingMitigationsTreeElement.js';
import { DeviceBoundSessionsModel } from './DeviceBoundSessionsModel.js';
import { RootTreeElement as DeviceBoundSessionsRootTreeElement } from './DeviceBoundSessionsTreeElement.js';
import { type ExtensionStorage } from './ExtensionStorageModel.js';
import { type Database as IndexedDBModelDatabase, type DatabaseId, type Index, IndexedDBModel, type ObjectStore } from './IndexedDBModel.js';
import type * as PreloadingHelper from './preloading/helper/helper.js';
import { PreloadingSummaryTreeElement } from './PreloadingTreeElement.js';
import { ReportingApiTreeElement } from './ReportingApiTreeElement.js';
import type { ResourcesPanel } from './ResourcesPanel.js';
import { ServiceWorkerCacheTreeElement } from './ServiceWorkerCacheTreeElement.js';
import { StorageBucketsTreeParentElement } from './StorageBucketsTreeElement.js';
import { type SubAppEntry } from './SubAppsView.js';
import { TrustTokensTreeElement } from './TrustTokensTreeElement.js';
import { WebMCPTreeElement } from './WebMCPTreeElement.js';
export interface SidebarSection {
    title: Platform.UIString.LocalizedString;
    jslogContext: string;
    ariaLabel?: string;
    children: readonly UI.TreeOutline.TreeElement[];
}
export interface ViewInput {
    sections: readonly SidebarSection[];
    onTreeElementHover: (treeElement: UI.TreeOutline.TreeElement | undefined) => void;
    onMouseLeave: () => void;
}
export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export declare class ApplicationPanelSidebar extends UI.Widget.VBox implements SDK.TargetManager.Observer {
    #private;
    panel: ResourcesPanel;
    serviceWorkersTreeElement: ServiceWorkersTreeElement;
    localStorageListTreeElement: ExpandableApplicationPanelTreeElement;
    sessionStorageListTreeElement: ExpandableApplicationPanelTreeElement;
    extensionStorageListTreeElement: ExpandableApplicationPanelTreeElement;
    indexedDBListTreeElement: IndexedDBTreeElement;
    cookieListTreeElement: ExpandableApplicationPanelTreeElement;
    trustTokensTreeElement: TrustTokensTreeElement;
    privateVerificationTokensTreeElement?: ApplicationPanelTreeElement;
    cacheStorageListTreeElement: ServiceWorkerCacheTreeElement;
    storageBucketsTreeElement: StorageBucketsTreeParentElement | undefined;
    private backForwardCacheListTreeElement?;
    backgroundFetchTreeElement: BackgroundServiceTreeElement;
    backgroundSyncTreeElement: BackgroundServiceTreeElement;
    bounceTrackingMitigationsTreeElement: BounceTrackingMitigationsTreeElement;
    notificationsTreeElement: BackgroundServiceTreeElement;
    paymentHandlerTreeElement: BackgroundServiceTreeElement;
    periodicBackgroundSyncTreeElement: BackgroundServiceTreeElement;
    pushMessagingTreeElement: BackgroundServiceTreeElement;
    reportingApiTreeElement: ReportingApiTreeElement;
    webMcpTreeElement?: WebMCPTreeElement;
    subAppsTreeElement: SubAppsTreeElement;
    adsTreeElement?: ApplicationPanelTreeElement;
    storageTreeElement?: StorageTreeElement;
    deviceBoundSessionsRootTreeElement: DeviceBoundSessionsRootTreeElement | undefined;
    deviceBoundSessionsModel: DeviceBoundSessionsModel | undefined;
    preloadingSummaryTreeElement: PreloadingSummaryTreeElement | undefined;
    private readonly resourcesSection;
    private domStorageTreeElements;
    private extensionIdToStorageTreeParentElement;
    private extensionStorageModels;
    private extensionStorageTreeElements;
    private domains;
    private target?;
    private previousHoveredElement?;
    constructor(element: HTMLElement | undefined, panel: ResourcesPanel, view?: View);
    constructor(panel: ResourcesPanel, view?: View);
    private get sidebarTree();
    private get applicationTreeElement();
    wasShown(): void;
    performUpdate(): void;
    targetAdded(target: SDK.Target.Target): void;
    targetRemoved(target: SDK.Target.Target): void;
    private initialize;
    private domStorageModelAdded;
    private domStorageModelRemoved;
    private extensionStorageModelAdded;
    private extensionStorageModelRemoved;
    private indexedDBModelAdded;
    private indexedDBModelRemoved;
    private storageBucketsModelAdded;
    private storageBucketsModelRemoved;
    private resetWithFrames;
    private treeElementAdded;
    private reset;
    private frameNavigated;
    private addCookieDocument;
    private domStorageAdded;
    private addDOMStorage;
    private domStorageRemoved;
    private removeDOMStorage;
    private extensionStorageAdded;
    private useTreeViewForExtensionStorage;
    private getExtensionStorageAreaParent;
    private addExtensionStorage;
    private extensionStorageRemoved;
    private removeExtensionStorage;
    showResource(resource: SDK.Resource.Resource, line?: number, column?: number): Promise<void>;
    showFrame(frame: SDK.ResourceTreeModel.ResourceTreeFrame): Promise<void>;
    showPreloadingRuleSetView(revealInfo: PreloadingHelper.PreloadingForward.RuleSetView): void;
    showPreloadingAttemptViewWithFilter(filter: PreloadingHelper.PreloadingForward.AttemptViewWithFilter): void;
    showStorageBucket(bucketInfo: Protocol.Storage.StorageBucketInfo): void;
    showStorage(): void;
    showWebMCPTool(tool: WebMCP.WebMCPModel.Tool): Promise<void>;
}
export declare class BackgroundServiceTreeElement extends ApplicationPanelTreeElement {
    #private;
    private serviceName;
    private view;
    private model;
    constructor(storagePanel: ResourcesPanel, serviceName: Protocol.BackgroundService.ServiceName);
    private getIconType;
    initialize(model: BackgroundServiceModel | null): void;
    get itemURL(): Platform.DevToolsPath.UrlString;
    get selectable(): boolean;
    onselect(selectedByUser?: boolean): boolean;
}
export declare class ServiceWorkersTreeElement extends ApplicationPanelTreeElement {
    private view?;
    constructor(storagePanel: ResourcesPanel);
    get itemURL(): Platform.DevToolsPath.UrlString;
    onselect(selectedByUser?: boolean): boolean;
}
export declare class AppManifestTreeElement extends ApplicationPanelTreeElement {
    #private;
    private view;
    constructor(storagePanel: ResourcesPanel);
    get itemURL(): Platform.DevToolsPath.UrlString;
    onselect(selectedByUser?: boolean): boolean;
    selectWithoutTriggeringOnSelect(): void;
    generateChildren(): void;
    onInvoke(): void;
}
export declare class SubAppsTreeElement extends ApplicationPanelTreeElement {
    #private;
    constructor(storagePanel: ResourcesPanel);
    get itemURL(): Platform.DevToolsPath.UrlString;
    onselect(selectedByUser?: boolean): boolean;
    /**
     * Fetches the Sub Apps of the inspected app, or its Sibling Sub Apps when
     * the inspected app is itself a Sub App. Only the most recent update is
     * applied; results of superseded updates are dropped.
     */
    update(resourceTreeModel: SDK.ResourceTreeModel.ResourceTreeModel): Promise<void>;
    get latestUpdateForTest(): Promise<void> | undefined;
    getSubApps(): SubAppEntry[];
}
export declare class StorageTreeElement extends ApplicationPanelTreeElement {
    private view?;
    constructor(storagePanel: ResourcesPanel);
    get itemURL(): Platform.DevToolsPath.UrlString;
    onselect(selectedByUser?: boolean): boolean;
}
export declare class IndexedDBTreeElement extends ExpandableApplicationPanelTreeElement {
    private idbDatabaseTreeElements;
    private storageBucket?;
    constructor(storagePanel: ResourcesPanel, storageBucket?: Protocol.Storage.StorageBucket);
    private initialize;
    addIndexedDBForModel(model: IndexedDBModel): void;
    removeIndexedDBForModel(model: IndexedDBModel): void;
    onattach(): void;
    private handleContextMenuEvent;
    refreshIndexedDB(): void;
    private databaseInTree;
    private indexedDBAdded;
    private addIndexedDB;
    private indexedDBRemoved;
    private removeIDBDatabaseTreeElement;
    private indexedDBLoaded;
    private indexedDBLoadedForTest;
    private indexedDBContentUpdated;
    private idbDatabaseTreeElement;
}
export declare class IDBDatabaseTreeElement extends ApplicationPanelTreeElement {
    model: IndexedDBModel;
    databaseId: DatabaseId;
    private readonly idbObjectStoreTreeElements;
    private database?;
    private view?;
    constructor(storagePanel: ResourcesPanel, model: IndexedDBModel, databaseId: DatabaseId);
    get itemURL(): Platform.DevToolsPath.UrlString;
    onattach(): void;
    private handleContextMenuEvent;
    private refreshIndexedDB;
    indexedDBContentUpdated(objectStoreName: string): void;
    update(database: IndexedDBModelDatabase, entriesUpdated: boolean): void;
    private updateTooltip;
    get selectable(): boolean;
    onselect(selectedByUser?: boolean): boolean;
    private objectStoreRemoved;
    clear(): void;
}
export declare class IDBObjectStoreTreeElement extends ApplicationPanelTreeElement {
    private model;
    private databaseId;
    private readonly idbIndexTreeElements;
    private objectStore;
    private view;
    constructor(storagePanel: ResourcesPanel, model: IndexedDBModel, databaseId: DatabaseId, objectStore: ObjectStore);
    get itemURL(): Platform.DevToolsPath.UrlString;
    onattach(): void;
    markNeedsRefresh(): void;
    private handleContextMenuEvent;
    private refreshObjectStore;
    private clearObjectStore;
    update(objectStore: ObjectStore, entriesUpdated: boolean): void;
    private updateTooltip;
    onselect(selectedByUser?: boolean): boolean;
    private indexRemoved;
    clear(): void;
}
export declare class IDBIndexTreeElement extends ApplicationPanelTreeElement {
    private model;
    private databaseId;
    private objectStore;
    private index;
    private refreshObjectStore;
    private view?;
    constructor(storagePanel: ResourcesPanel, model: IndexedDBModel, databaseId: DatabaseId, objectStore: ObjectStore, index: Index, refreshObjectStore: () => void);
    get itemURL(): Platform.DevToolsPath.UrlString;
    markNeedsRefresh(): void;
    refreshIndex(): void;
    update(objectStore: ObjectStore, index: Index, entriesUpdated: boolean): void;
    private updateTooltip;
    onselect(selectedByUser?: boolean): boolean;
    clear(): void;
}
export declare class DOMStorageTreeElement extends ApplicationPanelTreeElement {
    #private;
    private readonly domStorage;
    constructor(storagePanel: ResourcesPanel, domStorage: SDK.DOMStorageModel.DOMStorage);
    get itemURL(): Platform.DevToolsPath.UrlString;
    onselect(selectedByUser?: boolean): boolean;
    onattach(): void;
    private handleContextMenuEvent;
}
export declare class ExtensionStorageTreeElement extends ApplicationPanelTreeElement {
    private readonly extensionStorage;
    constructor(storagePanel: ResourcesPanel, extensionStorage: ExtensionStorage);
    get storageArea(): Protocol.Extensions.StorageArea;
    get itemURL(): Platform.DevToolsPath.UrlString;
    onselect(selectedByUser?: boolean): boolean;
    onattach(): void;
    private handleContextMenuEvent;
}
export declare class ExtensionStorageTreeParentElement extends ApplicationPanelTreeElement {
    private readonly extensionId;
    constructor(storagePanel: ResourcesPanel, extensionId: string, extensionName: string);
    get itemURL(): Platform.DevToolsPath.UrlString;
}
export declare class CookieTreeElement extends ApplicationPanelTreeElement {
    #private;
    private readonly target;
    constructor(storagePanel: ResourcesPanel, frame: SDK.ResourceTreeModel.ResourceTreeFrame, cookieUrl: Common.ParsedURL.ParsedURL);
    get itemURL(): Platform.DevToolsPath.UrlString;
    cookieDomain(): string;
    onattach(): void;
    private handleContextMenuEvent;
    onselect(selectedByUser?: boolean): boolean;
}
export declare class ResourcesSection implements SDK.TargetManager.Observer {
    #private;
    panel: ResourcesPanel;
    private treeElementForFrameId;
    private treeElementForTargetId;
    constructor(storagePanel: ResourcesPanel, treeElementOrOnFramesChanged?: UI.TreeOutline.TreeElement | (() => void), getSectionTreeElement?: () => UI.TreeOutline.TreeElement | undefined);
    get treeElement(): UI.TreeOutline.TreeElement | undefined;
    topLevelFrameTreeElements(): readonly FrameTreeElement[];
    private initialize;
    targetAdded(target: SDK.Target.Target): void;
    private workerAdded;
    targetRemoved(_target: SDK.Target.Target): void;
    private addFrameAndParents;
    private expandFrame;
    revealResource(resource: SDK.Resource.Resource, line?: number, column?: number): Promise<void>;
    revealAndSelectFrame(frame: SDK.ResourceTreeModel.ResourceTreeFrame): void;
    private frameAdded;
    private frameDetached;
    private frameNavigated;
    private resourceAdded;
    private windowOpened;
    private windowDestroyed;
    private windowChanged;
    reset(): void;
}
export declare class FrameTreeElement extends ApplicationPanelTreeElement {
    private section;
    private frame;
    private readonly categoryElements;
    private readonly treeElementForResource;
    private treeElementForWindow;
    private treeElementForWorker;
    private view;
    constructor(section: ResourcesSection, frame: SDK.ResourceTreeModel.ResourceTreeFrame);
    getIconTypeForFrame(frame: SDK.ResourceTreeModel.ResourceTreeFrame): 'frame-crossed' | 'frame' | 'iframe-crossed' | 'iframe';
    frameNavigated(frame: SDK.ResourceTreeModel.ResourceTreeFrame): Promise<void>;
    get itemURL(): Platform.DevToolsPath.UrlString;
    onselect(selectedByUser?: boolean): boolean;
    set hovered(hovered: boolean);
    appendResource(resource: SDK.Resource.Resource): void;
    windowOpened(targetInfo: Protocol.Target.TargetInfo): void;
    workerCreated(targetInfo: Protocol.Target.TargetInfo): void;
    windowChanged(targetInfo: Protocol.Target.TargetInfo): void;
    windowDestroyed(targetId: Protocol.Target.TargetID): void;
    appendChild(treeElement: UI.TreeOutline.TreeElement, comparator?: ((arg0: UI.TreeOutline.TreeElement, arg1: UI.TreeOutline.TreeElement) => number) | undefined): void;
    /**
     * Order elements by type (first frames, then resources, last Document resources)
     * and then each of these groups in the alphabetical order.
     */
    private static presentationOrderCompare;
}
export declare class FrameResourceTreeElement extends ApplicationPanelTreeElement {
    private readonly panel;
    private resource;
    private previewPromise;
    constructor(storagePanel: ResourcesPanel, resource: SDK.Resource.Resource);
    static forResource(resource: SDK.Resource.Resource): FrameResourceTreeElement | undefined;
    get itemURL(): Platform.DevToolsPath.UrlString;
    private preparePreview;
    onselect(selectedByUser?: boolean): boolean;
    ondblclick(_event: Event): boolean;
    onattach(): void;
    private ondragstart;
    private handleContextMenuEvent;
    revealResource(lineNumber?: number, columnNumber?: number): Promise<void>;
}
