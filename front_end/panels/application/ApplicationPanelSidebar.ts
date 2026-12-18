// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/*
 * Copyright (C) 2007, 2008, 2010 Apple Inc.  All rights reserved.
 * Copyright (C) 2009 Joseph Pecoraro
 * Copyright (C) 2013 Samsung Electronics. All rights reserved.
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

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as AiAssistance from '../../models/ai_assistance/ai_assistance.js';
import type * as WebMCP from '../../models/web_mcp/web_mcp.js';
import {createIcon} from '../../ui/kit/kit.js';
import * as SourceFrame from '../../ui/legacy/components/source_frame/source_frame.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, render} from '../../ui/lit/lit.js';
import * as PanelsCommon from '../common/common.js';

import {ApplicationPanelTreeElement, ExpandableApplicationPanelTreeElement} from './ApplicationPanelTreeElement.js';
import {AppManifestView, Events as AppManifestViewEvents} from './AppManifestView.js';
import {BackForwardCacheTreeElement} from './BackForwardCacheTreeElement.js';
import {BackgroundServiceModel} from './BackgroundServiceModel.js';
import {BackgroundServiceView} from './BackgroundServiceView.js';
import {BounceTrackingMitigationsTreeElement} from './BounceTrackingMitigationsTreeElement.js';
import * as ApplicationComponents from './components/components.js';
import {DeviceBoundSessionsModel} from './DeviceBoundSessionsModel.js';
import {RootTreeElement as DeviceBoundSessionsRootTreeElement} from './DeviceBoundSessionsTreeElement.js';
import {
  Events as ExtensionStorageModelEvents,
  type ExtensionStorage,
  ExtensionStorageModel,
} from './ExtensionStorageModel.js';
import {FrameDetailsReportView} from './FrameDetailsView.js';
import {
  type Database as IndexedDBModelDatabase,
  type DatabaseId,
  Events as IndexedDBModelEvents,
  type Index,
  IndexedDBModel,
  type ObjectStore,
} from './IndexedDBModel.js';
import {IDBDatabaseView, IDBDataView} from './IndexedDBViews.js';
import {OpenedWindowDetailsView, WorkerDetailsView} from './OpenedWindowDetailsView.js';
import type * as PreloadingHelper from './preloading/helper/helper.js';
import {
  PreloadingSummaryTreeElement,
} from './PreloadingTreeElement.js';
import {PrivateVerificationTokensView} from './PrivateVerificationTokensView.js';
import {ReportingApiTreeElement} from './ReportingApiTreeElement.js';
import type {ResourcesPanel} from './ResourcesPanel.js';
import resourcesSidebarStyles from './resourcesSidebar.css.js';
import {ServiceWorkerCacheTreeElement} from './ServiceWorkerCacheTreeElement.js';
import {ServiceWorkersView} from './ServiceWorkersView.js';
import {StorageBucketsTreeParentElement} from './StorageBucketsTreeElement.js';
import {StorageView} from './StorageView.js';
import {type SubAppEntry, SubAppsView} from './SubAppsView.js';
import {TrustTokensTreeElement} from './TrustTokensTreeElement.js';
import {WebMCPTreeElement} from './WebMCPTreeElement.js';

const {ifDefined, repeat} = Directives;
const {clonedRef} = UI.UIUtils;

function syncSectionChildren(
    listItem: Element|undefined,
    title: Platform.UIString.LocalizedString,
    children: readonly UI.TreeOutline.TreeElement[],
    ): void {
  if (!listItem) {
    return;
  }
  const sectionTreeElement = UI.TreeOutline.TreeElement.getTreeElementBylistItemNode(listItem);
  if (!sectionTreeElement) {
    return;
  }
  sectionTreeElement.setCollapsible(false);
  UI.ARIAUtils.markAsHeading(sectionTreeElement.listItemElement, 3);
  UI.ARIAUtils.setLabel(sectionTreeElement.childrenListElement, title);
  const nextSet = new Set(children);
  for (const existing of [...sectionTreeElement.children()]) {
    if (!nextSet.has(existing)) {
      sectionTreeElement.removeChild(existing);
    }
  }
  for (let i = 0; i < children.length; ++i) {
    const child = children[i];
    if (sectionTreeElement.childAt(i) !== child) {
      if (child.parent) {
        child.parent.removeChild(child);
      }
      sectionTreeElement.insertChild(child, i);
    }
  }
}

const UIStrings = {
  /**
   * @description Tree item label for Sub Apps in the sidebar of the Application panel.
   */
  subApps: 'Sub apps',
  /**
   * @description Tree item label for Sibling Sub Apps in the sidebar of the Application panel.
   */
  siblingSubApps: 'Sibling sub apps',
  /**
   * @description Section header for the application section in the sidebar of the Application panel.
   */
  application: 'Application',
  /**
   * @description Tree item label for ads in the sidebar of the Application panel.
   */
  ads: 'Ads',
  /**
   * @description Tooltip for the experimental feature icon next to the ads item in the sidebar of the Application panel.
   */
  experimental: 'Experimental',
  /**
   * @description Tree item label for storage in the sidebar of the Application panel.
   */
  storage: 'Storage',
  /**
   * @description Empty state text displayed when no local storage is detected in the Application panel.
   */
  noLocalStorage: 'No local storage detected',
  /**
   * @description Tree item label for local storage in the sidebar of the Application panel.
   */
  localStorage: 'Local storage',
  /**
   * @description Informational text describing the local storage view in the Application panel.
   */
  localStorageDescription: 'On this page you can view, add, edit, and delete local storage key-value pairs',
  /**
   * @description Tree item label for session storage in the sidebar of the Application panel.
   */
  sessionStorage: 'Session storage',
  /**
   * @description Empty state text displayed when no session storage is detected in the Application panel.
   */
  noSessionStorage: 'No session storage detected',
  /**
   * @description Informational text describing the session storage view in the Application panel.
   */
  sessionStorageDescription: 'On this page you can view, add, edit, and delete session storage key-value pairs',
  /**
   * @description Tree item label for extension storage in the sidebar of the Application panel.
   */
  extensionStorage: 'Extension storage',
  /**
   * @description Empty state text displayed when no extension storage is detected in the Application panel.
   */
  noExtensionStorage: 'No extension storage detected',
  /**
   * @description Informational text describing the extension storage view in the Application panel.
   */
  extensionStorageDescription: 'On this page you can view, add, edit, and delete extension storage key-value pairs',
  /**
   * @description Label for extension session storage in the Application panel.
   */
  extensionSessionStorage: 'Session',
  /**
   * @description Label for extension local storage in the Application panel.
   */
  extensionLocalStorage: 'Local',
  /**
   * @description Label for extension sync storage in the Application panel.
   */
  extensionSyncStorage: 'Sync',
  /**
   * @description Label for extension managed storage in the Application panel.
   */
  extensionManagedStorage: 'Managed',
  /**
   * @description Tree item label for cookies in the sidebar of the Application panel.
   */
  cookies: 'Cookies',
  /**
   * @description Empty state text displayed when no cookies are set in the Application panel.
   */
  noCookies: 'No cookies set',
  /**
   * @description Informational text describing the cookies view in the Application panel.
   */
  cookiesDescription: 'On this page you can view, add, edit, and delete cookies',
  /**
   * @description Tree item label for background services in the sidebar of the Application panel.
   */
  backgroundServices: 'Background services',
  /**
   * @description Tree item label for frames in the sidebar of the Application panel.
   */
  frames: 'Frames',
  /**
   * @description Tree item label for the web app manifest in the sidebar of the Application panel.
   */
  manifest: 'Manifest',
  /**
   * @description Tree item label for IndexedDB in the sidebar of the Application panel.
   */
  indexeddb: 'IndexedDB',
  /**
   * @description Empty state text displayed when no IndexedDB database is detected in the Application panel.
   */
  noIndexeddb: 'No IndexedDB detected',
  /**
   * @description Informational text describing the IndexedDB view in the Application panel.
   */
  indexeddbDescription: 'On this page you can view and delete IndexedDB key-value pairs and databases',
  /**
   * @description Context menu item to refresh IndexedDB in the Application panel sidebar.
   */
  refreshIndexeddb: 'Refresh IndexedDB',
  /**
   * @description Tooltip for an empty database showing its version in the IndexedDB tree item in the Application panel sidebar.
   * @example {1.0} PH1
   */
  versionSEmpty: 'Version: {PH1} (empty)',
  /**
   * @description Tooltip for a database showing its version in the IndexedDB tree item in the Application panel sidebar.
   * @example {1.0} PH1
   */
  versionS: 'Version: {PH1}',
  /**
   * @description Context menu item to clear data in the Application panel sidebar.
   */
  clear: 'Clear',
  /**
   * @description Tooltip for an object store showing its key path in the IndexedDB tree item in the Application panel sidebar.
   * @example {"key path"} PH1
   */
  keyPathS: 'Key path: {PH1}',
  /**
   * @description Tree item label for local files in the sidebar of the Application panel.
   */
  localFiles: 'Local files',
  /**
   * @description Tooltip for a cookie domain showing which frames use its cookies in the Application panel sidebar.
   * @example {https://example.com} PH1
   */
  cookiesUsedByFramesFromS: 'Cookies used by frames from {PH1}',
  /**
   * @description Tree item label for opened windows in the sidebar of the Application panel.
   */
  openedWindows: 'Opened windows',
  /**
   * @description Informational text describing the opened windows view in the Application panel.
   */
  openedWindowsDescription: 'On this page you can view windows opened via `window.open()`',
  /**
   * @description Tree item label for Web Workers in the sidebar of the Application panel.
   */
  webWorkers: 'Web Workers',
  /**
   * @description Tree item label in the frame tree when no document is detected in the Application panel sidebar.
   */
  documentNotAvailable: 'No document detected',
  /**
   * @description Informational text explaining that a document was generated dynamically via document.write().
   */
  theContentOfThisDocumentHasBeen: 'The content of this document has been generated dynamically via `document.write()`',
  /**
   * @description Tree item label for an opened window without a title in the sidebar of the Application panel.
   */
  windowWithoutTitle: 'Window without title',
  /**
   * @description Fallback tree item label for a worker without a title or URL in the sidebar of the Application panel.
   */
  worker: 'worker',
  /**
   * @description Informational text describing the dedicated workers view in the Application panel.
   */
  workerDescription: 'On this page you can view dedicated workers added by the parent frame',
  /**
   * @description Accessibility announcement indicating that invoking the element scrolls to the top of the manifest.
   */
  onInvokeManifestAlert: 'Manifest: invoke to scroll to the top of manifest',
  /**
   * @description Accessibility announcement indicating that invoking the element scrolls to a section in the manifest.
   * @example {"Identity"} PH1
   */
  beforeInvokeAlert: '{PH1}: invoke to scroll to this section in manifest',
  /**
   * @description Accessibility announcement indicating that the manifest view was scrolled to a section.
   * @example {"Identity"} PH1
   */
  onInvokeAlert: 'Scrolled to {PH1}',
  /**
   * @description Accessibility label for the Application panel sidebar.
   */
  applicationSidebarPanel: 'Application panel sidebar',
  /**
   * @description Informational text describing a frame's resources in the Application panel.
   */
  resourceDescription: 'On this page you can view the frame’s resources',
  /**
   * @description Tree item label in the Application panel sidebar for private verification tokens, a Privacy Sandbox API that allows sites to convey limited, privacy-preserving information across origins (https://github.com/explainers-by-googlers/private-verification-tokens).
   */
  privateVerificationTokens: 'Private verification tokens',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/application/ApplicationPanelSidebar.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

function assertNotMainTarget(targetId: Protocol.Target.TargetID|'main'): asserts targetId is Protocol.Target.TargetID {
  if (targetId === 'main') {
    throw new Error('Unexpected main target id');
  }
}

function nameForExtensionStorageArea(storageArea: Protocol.Extensions.StorageArea): string {
  switch (storageArea) {
    case Protocol.Extensions.StorageArea.Session:
      return i18nString(UIStrings.extensionSessionStorage);
    case Protocol.Extensions.StorageArea.Local:
      return i18nString(UIStrings.extensionLocalStorage);
    case Protocol.Extensions.StorageArea.Sync:
      return i18nString(UIStrings.extensionSyncStorage);
    case Protocol.Extensions.StorageArea.Managed:
      return i18nString(UIStrings.extensionManagedStorage);
    default:
      throw new Error(`Unrecognized storage type: ${storageArea}`);
  }
}

export interface SidebarSection {
  title: Platform.UIString.LocalizedString;
  jslogContext: string;
  ariaLabel?: string;
  children: readonly UI.TreeOutline.TreeElement[];
}

export interface ViewInput {
  sections: readonly SidebarSection[];
  onTreeElementHover: (treeElement: UI.TreeOutline.TreeElement|undefined) => void;
  onMouseLeave: () => void;
}

export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;

export const DEFAULT_VIEW: View = (input, _output, target) => {
  // clang-format off
  render(html`
    <devtools-tree
      class="resources-sidebar filter-all"
      autofocus
      navigation-variant
      hide-overflow
      @mousemove=${(event: MouseEvent) => {
        const targetNode = event.composedPath()[0];
        if (!(targetNode instanceof Node)) {
          return;
        }
        const listNode = UI.UIUtils.enclosingNodeOrSelfWithNodeName(targetNode, 'li');
        input.onTreeElementHover(
            listNode ? UI.TreeOutline.TreeElement.getTreeElementBylistItemNode(listNode) : undefined);
      }}
      @mouseleave=${input.onMouseLeave}
      .template=${html`
        <style>${resourcesSidebarStyles}</style>
        <ul role="tree" aria-label=${i18nString(UIStrings.applicationSidebarPanel)}>
          ${repeat(input.sections, section => section.jslogContext, section => html`
            <li role="treeitem"
                class="storage-group-list-item always-parent"
                aria-label=${ifDefined(section.ariaLabel)}
                jslog-context=${section.jslogContext}
                selectable="false"
                open
                ${clonedRef(el => syncSectionChildren(el, section.title, section.children))}>
              ${section.title}
              <ul role="group" aria-label=${section.title}></ul>
            </li>`)}
        </ul>`}
    ></devtools-tree>`,
    target, {container: {attributes: {style: 'contain: layout style;'}}});
  // clang-format on
};

export class ApplicationPanelSidebar extends UI.Widget.VBox implements SDK.TargetManager.Observer {
  panel: ResourcesPanel;
  readonly #view: View;
  readonly #applicationChildren: UI.TreeOutline.TreeElement[] = [];
  readonly #storageChildren: UI.TreeOutline.TreeElement[] = [];
  readonly #backgroundServiceChildren: UI.TreeOutline.TreeElement[] = [];
  readonly #manifestTreeElement: AppManifestTreeElement;
  serviceWorkersTreeElement: ServiceWorkersTreeElement;
  localStorageListTreeElement: ExpandableApplicationPanelTreeElement;
  sessionStorageListTreeElement: ExpandableApplicationPanelTreeElement;
  extensionStorageListTreeElement: ExpandableApplicationPanelTreeElement;
  indexedDBListTreeElement: IndexedDBTreeElement;
  cookieListTreeElement: ExpandableApplicationPanelTreeElement;
  trustTokensTreeElement: TrustTokensTreeElement;
  privateVerificationTokensTreeElement?: ApplicationPanelTreeElement;
  cacheStorageListTreeElement: ServiceWorkerCacheTreeElement;
  storageBucketsTreeElement: StorageBucketsTreeParentElement|undefined;
  private backForwardCacheListTreeElement?: BackForwardCacheTreeElement;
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
  deviceBoundSessionsRootTreeElement: DeviceBoundSessionsRootTreeElement|undefined;
  deviceBoundSessionsModel: DeviceBoundSessionsModel|undefined;
  preloadingSummaryTreeElement: PreloadingSummaryTreeElement|undefined;
  private readonly resourcesSection: ResourcesSection;
  private domStorageTreeElements: Map<SDK.DOMStorageModel.DOMStorage, DOMStorageTreeElement>;
  #reselectRemovedDOMStorage: {storageKey: string, isLocalStorage: boolean}|null = null;
  private extensionIdToStorageTreeParentElement: Map<string, ExtensionStorageTreeParentElement>;
  private extensionStorageModels: ExtensionStorageModel[];
  private extensionStorageTreeElements: Map<string, ExtensionStorageTreeElement>;
  private domains: Record<string, boolean>;
  // Holds main frame target.
  private target?: SDK.Target.Target;
  private previousHoveredElement?: FrameTreeElement;

  constructor(element: HTMLElement|undefined, panel: ResourcesPanel, view?: View);
  constructor(panel: ResourcesPanel, view?: View);
  constructor(
      elementOrPanel: HTMLElement|undefined|ResourcesPanel,
      panelOrView?: ResourcesPanel|View,
      view: View = DEFAULT_VIEW,
  ) {
    const isElement = elementOrPanel instanceof HTMLElement || elementOrPanel === undefined;
    const panel = (isElement ? panelOrView : elementOrPanel) as ResourcesPanel;
    super(isElement ? elementOrPanel : undefined);
    this.#view = (isElement ? view : panelOrView as View) ?? DEFAULT_VIEW;
    this.panel = panel;

    const manifestTreeElement = new AppManifestTreeElement(panel);
    this.#manifestTreeElement = manifestTreeElement;
    this.#applicationChildren.push(manifestTreeElement);
    manifestTreeElement.generateChildren();
    this.subAppsTreeElement = new SubAppsTreeElement(panel);
    this.#applicationChildren.push(this.subAppsTreeElement);
    this.serviceWorkersTreeElement = new ServiceWorkersTreeElement(panel);
    this.#applicationChildren.push(this.serviceWorkersTreeElement);
    this.storageTreeElement = new StorageTreeElement(panel);
    this.#applicationChildren.push(this.storageTreeElement);
    this.webMcpTreeElement = new WebMCPTreeElement(panel);
    this.#applicationChildren.push(this.webMcpTreeElement);

    if (Root.Runtime.hostConfig.devToolsAdsPanel?.enabled) {
      const adsTreeElement = new ApplicationPanelTreeElement(panel, i18nString(UIStrings.ads), false, 'ads');
      adsTreeElement.listItemElement.classList.add('ads-tree-element');
      const icon = createIcon('ads');
      adsTreeElement.setLeadingIcons([icon]);
      adsTreeElement.setTrailingIcons([
        html`<devtools-icon name="experiment" class="medium" title=${
            i18nString(UIStrings.experimental)}></devtools-icon>`,
      ]);
      adsTreeElement.itemURL = 'ads://' as Platform.DevToolsPath.UrlString;
      let adsView: ApplicationComponents.AdsView.AdsView;
      adsTreeElement.onselect = (selectedByUser?: boolean): boolean => {
        ApplicationPanelTreeElement.prototype.onselect.call(adsTreeElement, selectedByUser);
        if (!adsView) {
          adsView = new ApplicationComponents.AdsView.AdsView();
        }
        adsTreeElement.showView(adsView);
        UI.UIUserMetrics.UIUserMetrics.instance().panelShown('ads');
        return false;
      };
      this.adsTreeElement = adsTreeElement;
      this.#applicationChildren.push(this.adsTreeElement);
    }

    this.localStorageListTreeElement = new ExpandableApplicationPanelTreeElement(
        panel, i18nString(UIStrings.localStorage), i18nString(UIStrings.noLocalStorage),
        i18nString(UIStrings.localStorageDescription), 'local-storage');
    this.localStorageListTreeElement.setLink('https://developer.chrome.com/docs/devtools/storage/localstorage/' as
                                             Platform.DevToolsPath.UrlString);
    const localStorageIcon = createIcon('table');
    this.localStorageListTreeElement.setLeadingIcons([localStorageIcon]);

    this.#storageChildren.push(this.localStorageListTreeElement);
    this.sessionStorageListTreeElement = new ExpandableApplicationPanelTreeElement(
        panel, i18nString(UIStrings.sessionStorage), i18nString(UIStrings.noSessionStorage),
        i18nString(UIStrings.sessionStorageDescription), 'session-storage');
    this.sessionStorageListTreeElement.setLink('https://developer.chrome.com/docs/devtools/storage/sessionstorage/' as
                                               Platform.DevToolsPath.UrlString);
    const sessionStorageIcon = createIcon('table');
    this.sessionStorageListTreeElement.setLeadingIcons([sessionStorageIcon]);

    this.#storageChildren.push(this.sessionStorageListTreeElement);

    this.extensionStorageListTreeElement = new ExpandableApplicationPanelTreeElement(
        panel, i18nString(UIStrings.extensionStorage), i18nString(UIStrings.noExtensionStorage),
        i18nString(UIStrings.extensionStorageDescription), 'extension-storage');
    this.extensionStorageListTreeElement.setLink(
        'https://developer.chrome.com/docs/extensions/reference/api/storage/' as Platform.DevToolsPath.UrlString);
    const extensionStorageIcon = createIcon('table');
    this.extensionStorageListTreeElement.setLeadingIcons([extensionStorageIcon]);

    this.#storageChildren.push(this.extensionStorageListTreeElement);

    this.indexedDBListTreeElement = new IndexedDBTreeElement(panel);
    this.indexedDBListTreeElement.setLink('https://developer.chrome.com/docs/devtools/storage/indexeddb/' as
                                          Platform.DevToolsPath.UrlString);
    this.#storageChildren.push(this.indexedDBListTreeElement);

    this.cookieListTreeElement =
        new ExpandableApplicationPanelTreeElement(panel, i18nString(UIStrings.cookies), i18nString(UIStrings.noCookies),
                                                  i18nString(UIStrings.cookiesDescription), 'cookies');
    this.cookieListTreeElement.setLink('https://developer.chrome.com/docs/devtools/storage/cookies/' as
                                       Platform.DevToolsPath.UrlString);
    const cookieIcon = createIcon('cookie');
    this.cookieListTreeElement.setLeadingIcons([cookieIcon]);
    this.#storageChildren.push(this.cookieListTreeElement);

    this.trustTokensTreeElement = new TrustTokensTreeElement(panel);
    this.#storageChildren.push(this.trustTokensTreeElement);

    if (Root.Runtime.hostConfig.devToolsPrivateVerificationTokens?.enabled) {
      const privateVerificationTokensTreeElement =
          new ApplicationPanelTreeElement(panel, i18nString(UIStrings.privateVerificationTokens),
                                          /* expandable= */ false, 'private-verification-tokens');
      privateVerificationTokensTreeElement.setLeadingIcons([createIcon('database')]);
      privateVerificationTokensTreeElement.itemURL = Platform.DevToolsPath.urlString`privateVerificationTokens://`;
      let pvtView: PrivateVerificationTokensView;
      privateVerificationTokensTreeElement.onselect = (selectedByUser?: boolean): boolean => {
        ApplicationPanelTreeElement.prototype.onselect.call(privateVerificationTokensTreeElement, selectedByUser);
        if (!pvtView) {
          pvtView = new PrivateVerificationTokensView();
        }
        privateVerificationTokensTreeElement.showView(pvtView);
        UI.UIUserMetrics.UIUserMetrics.instance().panelShown('private-verification-tokens');
        return false;
      };
      this.privateVerificationTokensTreeElement = privateVerificationTokensTreeElement;
      this.#storageChildren.push(this.privateVerificationTokensTreeElement);
    }

    this.cacheStorageListTreeElement = new ServiceWorkerCacheTreeElement(panel);
    this.#storageChildren.push(this.cacheStorageListTreeElement);

    this.storageBucketsTreeElement = new StorageBucketsTreeParentElement(panel);
    this.#storageChildren.push(this.storageBucketsTreeElement);

    this.backForwardCacheListTreeElement = new BackForwardCacheTreeElement(panel);
    this.#backgroundServiceChildren.push(this.backForwardCacheListTreeElement);
    this.backgroundFetchTreeElement =
        new BackgroundServiceTreeElement(panel, Protocol.BackgroundService.ServiceName.BackgroundFetch);
    this.#backgroundServiceChildren.push(this.backgroundFetchTreeElement);
    this.backgroundSyncTreeElement =
        new BackgroundServiceTreeElement(panel, Protocol.BackgroundService.ServiceName.BackgroundSync);
    this.#backgroundServiceChildren.push(this.backgroundSyncTreeElement);

    this.bounceTrackingMitigationsTreeElement = new BounceTrackingMitigationsTreeElement(panel);
    this.#backgroundServiceChildren.push(this.bounceTrackingMitigationsTreeElement);

    this.notificationsTreeElement =
        new BackgroundServiceTreeElement(panel, Protocol.BackgroundService.ServiceName.Notifications);
    this.#backgroundServiceChildren.push(this.notificationsTreeElement);
    this.paymentHandlerTreeElement =
        new BackgroundServiceTreeElement(panel, Protocol.BackgroundService.ServiceName.PaymentHandler);
    this.#backgroundServiceChildren.push(this.paymentHandlerTreeElement);
    this.periodicBackgroundSyncTreeElement =
        new BackgroundServiceTreeElement(panel, Protocol.BackgroundService.ServiceName.PeriodicBackgroundSync);
    this.#backgroundServiceChildren.push(this.periodicBackgroundSyncTreeElement);

    this.preloadingSummaryTreeElement = new PreloadingSummaryTreeElement(panel);
    this.#backgroundServiceChildren.push(this.preloadingSummaryTreeElement);
    this.preloadingSummaryTreeElement.constructChildren(panel);

    this.pushMessagingTreeElement =
        new BackgroundServiceTreeElement(panel, Protocol.BackgroundService.ServiceName.PushMessaging);
    this.#backgroundServiceChildren.push(this.pushMessagingTreeElement);
    this.reportingApiTreeElement = new ReportingApiTreeElement(panel);
    this.#backgroundServiceChildren.push(this.reportingApiTreeElement);

    if (Root.Runtime.hostConfig.deviceBoundSessionsDebugging?.enabled) {
      this.deviceBoundSessionsModel = new DeviceBoundSessionsModel();
      this.deviceBoundSessionsRootTreeElement =
          new DeviceBoundSessionsRootTreeElement(panel, this.deviceBoundSessionsModel);
      this.#backgroundServiceChildren.push(this.deviceBoundSessionsRootTreeElement);
    }

    this.resourcesSection = new ResourcesSection(
        panel,
        () => {
          if (this.isShowing()) {
            this.requestUpdate();
          }
        },
        () => this.sidebarTree?.rootElement().lastChild() ?? undefined,
    );

    this.domStorageTreeElements = new Map();
    this.extensionIdToStorageTreeParentElement = new Map();
    this.extensionStorageTreeElements = new Map();
    this.extensionStorageModels = [];
    this.domains = {};

    SDK.TargetManager.TargetManager.instance().observeTargets(this, {scoped: true});
    SDK.TargetManager.TargetManager.instance().addModelListener(SDK.ResourceTreeModel.ResourceTreeModel,
                                                                SDK.ResourceTreeModel.Events.FrameNavigated,
                                                                this.frameNavigated, this, {scoped: true});

    // Render synchronously so that `<devtools-tree>` queues its mutation observer callback to attach
    // the section tree items and their children before our post-attach microtask below runs.
    this.performUpdate();

    const selection = this.panel.lastSelectedItemPath();
    if (!selection.length) {
      manifestTreeElement.onselect(false);
    }

    // `<devtools-tree>` attaches the section tree elements from a mutation observer callback, which runs
    // before this microtask, so tree outline listeners and initial tree selection are wired afterwards.
    void Promise.resolve().then(() => {
      if (!this.sidebarTree) {
        return;
      }
      this.sidebarTree.addEventListener(UI.TreeOutline.Events.ElementAttached, this.treeElementAdded, this);
      this.treeElementAdded({data: this.sidebarTree.rootElement()});
      const currentSelection = this.panel.lastSelectedItemPath();
      if (!currentSelection.length && !this.sidebarTree.selectedTreeElement) {
        manifestTreeElement.selectWithoutTriggeringOnSelect();
      }
    });

    SDK.TargetManager.TargetManager.instance().observeModels(SDK.DOMStorageModel.DOMStorageModel, {
      modelAdded: (model: SDK.DOMStorageModel.DOMStorageModel) => this.domStorageModelAdded(model),
      modelRemoved: (model: SDK.DOMStorageModel.DOMStorageModel) => this.domStorageModelRemoved(model),
    },
                                                             {scoped: true});

    SDK.TargetManager.TargetManager.instance().observeModels(ExtensionStorageModel, {
      modelAdded: (model: ExtensionStorageModel) => this.extensionStorageModelAdded(model),
      modelRemoved: (model: ExtensionStorageModel) => this.extensionStorageModelRemoved(model),
    },
                                                             {scoped: true});

    SDK.TargetManager.TargetManager.instance().observeModels(IndexedDBModel, {
      modelAdded: (model: IndexedDBModel) => this.indexedDBModelAdded(model),
      modelRemoved: (model: IndexedDBModel) => this.indexedDBModelRemoved(model),
    },
                                                             {scoped: true});
    SDK.TargetManager.TargetManager.instance().observeModels(SDK.StorageBucketsModel.StorageBucketsModel, {
      modelAdded: (model: SDK.StorageBucketsModel.StorageBucketsModel) => this.storageBucketsModelAdded(model),
      modelRemoved: (model: SDK.StorageBucketsModel.StorageBucketsModel) => this.storageBucketsModelRemoved(model),
    },
                                                             {scoped: true});
  }

  private get sidebarTree(): UI.TreeOutline.TreeOutline|null {
    return this.#manifestTreeElement.treeOutline;
  }

  // Accessed in web_tests.
  private get applicationTreeElement(): UI.TreeOutline.TreeElement|null {
    return this.sidebarTree?.rootElement().firstChild() ?? null;
  }

  override wasShown(): void {
    super.wasShown();
    this.requestUpdate();
  }

  override performUpdate(): void {
    const input: ViewInput = {
      sections: [
        {
          title: i18nString(UIStrings.application),
          jslogContext: 'application',
          children: this.#applicationChildren,
        },
        {
          title: i18nString(UIStrings.storage),
          jslogContext: 'storage',
          children: this.#storageChildren,
        },
        {
          title: i18nString(UIStrings.backgroundServices),
          jslogContext: 'background-services',
          children: this.#backgroundServiceChildren,
        },
        {
          title: i18nString(UIStrings.frames),
          jslogContext: 'frames',
          ariaLabel: 'Resources Section',
          children: this.resourcesSection.topLevelFrameTreeElements(),
        },
      ],
      onTreeElementHover: this.#onTreeElementHover,
      onMouseLeave: this.#onMouseLeave,
    };
    this.#view(input, undefined, this.contentElement);
  }

  targetAdded(target: SDK.Target.Target): void {
    if (target !== target.outermostTarget()) {
      return;
    }

    this.target = target;

    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    if (!resourceTreeModel) {
      return;
    }

    if (resourceTreeModel.cachedResourcesLoaded()) {
      this.initialize();
    }

    resourceTreeModel.addEventListener(SDK.ResourceTreeModel.Events.CachedResourcesLoaded, this.initialize, this);
    resourceTreeModel.addEventListener(SDK.ResourceTreeModel.Events.WillLoadCachedResources, this.resetWithFrames,
                                       this);
  }

  targetRemoved(target: SDK.Target.Target): void {
    if (target !== this.target) {
      return;
    }
    delete this.target;

    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    if (resourceTreeModel) {
      resourceTreeModel.removeEventListener(SDK.ResourceTreeModel.Events.CachedResourcesLoaded, this.initialize, this);
      resourceTreeModel.removeEventListener(SDK.ResourceTreeModel.Events.WillLoadCachedResources, this.resetWithFrames,
                                            this);
    }

    this.resetWithFrames();
  }

  private initialize(): void {
    for (const frame of SDK.ResourceTreeModel.ResourceTreeModel.frames(this.target?.targetManager() ??
                                                                       SDK.TargetManager.TargetManager.instance())) {
      this.addCookieDocument(frame);
    }

    const backgroundServiceModel = this.target?.model(BackgroundServiceModel) || null;
    this.backgroundFetchTreeElement.initialize(backgroundServiceModel);
    this.backgroundSyncTreeElement.initialize(backgroundServiceModel);
    this.notificationsTreeElement.initialize(backgroundServiceModel);
    this.paymentHandlerTreeElement.initialize(backgroundServiceModel);
    this.periodicBackgroundSyncTreeElement.initialize(backgroundServiceModel);
    this.pushMessagingTreeElement.initialize(backgroundServiceModel);
    this.storageBucketsTreeElement?.initialize();

    const preloadingModel = this.target?.model(SDK.PreloadingModel.PreloadingModel);
    if (preloadingModel) {
      this.preloadingSummaryTreeElement?.initialize(preloadingModel);
    }

    const resourceTreeModel = this.target?.model(SDK.ResourceTreeModel.ResourceTreeModel);
    if (resourceTreeModel) {
      void this.subAppsTreeElement.update(resourceTreeModel);
    }
  }

  private domStorageModelAdded(model: SDK.DOMStorageModel.DOMStorageModel): void {
    model.enable();
    model.storages().forEach(this.addDOMStorage.bind(this));
    model.addEventListener(SDK.DOMStorageModel.Events.DOM_STORAGE_ADDED, this.domStorageAdded, this);
    model.addEventListener(SDK.DOMStorageModel.Events.DOM_STORAGE_REMOVED, this.domStorageRemoved, this);
  }

  private domStorageModelRemoved(model: SDK.DOMStorageModel.DOMStorageModel): void {
    model.storages().forEach(this.removeDOMStorage.bind(this));
    model.removeEventListener(SDK.DOMStorageModel.Events.DOM_STORAGE_ADDED, this.domStorageAdded, this);
    model.removeEventListener(SDK.DOMStorageModel.Events.DOM_STORAGE_REMOVED, this.domStorageRemoved, this);
  }

  private extensionStorageModelAdded(model: ExtensionStorageModel): void {
    this.extensionStorageModels.push(model);
    model.enable();
    model.storages().forEach(this.addExtensionStorage.bind(this));
    model.addEventListener(ExtensionStorageModelEvents.EXTENSION_STORAGE_ADDED, this.extensionStorageAdded, this);
    model.addEventListener(ExtensionStorageModelEvents.EXTENSION_STORAGE_REMOVED, this.extensionStorageRemoved, this);
  }

  private extensionStorageModelRemoved(model: ExtensionStorageModel): void {
    console.assert(this.extensionStorageModels.includes(model));
    this.extensionStorageModels.splice(this.extensionStorageModels.indexOf(model), 1);
    model.storages().forEach(this.removeExtensionStorage.bind(this));
    model.removeEventListener(ExtensionStorageModelEvents.EXTENSION_STORAGE_ADDED, this.extensionStorageAdded, this);
    model.removeEventListener(ExtensionStorageModelEvents.EXTENSION_STORAGE_REMOVED, this.extensionStorageRemoved,
                              this);
  }

  private indexedDBModelAdded(model: IndexedDBModel): void {
    model.enable();
    this.indexedDBListTreeElement.addIndexedDBForModel(model);
  }

  private indexedDBModelRemoved(model: IndexedDBModel): void {
    this.indexedDBListTreeElement.removeIndexedDBForModel(model);
  }
  private storageBucketsModelAdded(model: SDK.StorageBucketsModel.StorageBucketsModel): void {
    model.enable();
  }

  private storageBucketsModelRemoved(model: SDK.StorageBucketsModel.StorageBucketsModel): void {
    this.storageBucketsTreeElement?.removeBucketsForModel(model);
  }

  private resetWithFrames(): void {
    this.resourcesSection.reset();
    this.reset();
  }

  private treeElementAdded(event: Common.EventTarget.EventTargetEvent<UI.TreeOutline.TreeElement>): void {
    // On tree item selection its itemURL and those of its parents are persisted.
    // On reload/navigation we check for matches starting from the root on the
    // path to the current element. Matching nodes are expanded until we hit a
    // mismatch. This way we ensure that the longest matching path starting from
    // the root is expanded, even if we cannot match the whole path.
    const selection = this.panel.lastSelectedItemPath();
    if (!selection.length) {
      return;
    }
    const getElementPath =
        (element: UI.TreeOutline.TreeElement): Array<UI.TreeOutline.TreeElement|ApplicationPanelTreeElement> => {
          const elementPath = [element as UI.TreeOutline.TreeElement | ApplicationPanelTreeElement];
          for (let parent = element.parent as UI.TreeOutline.TreeElement | ApplicationPanelTreeElement | null;
               parent && 'itemURL' in parent && parent.itemURL; parent = parent.parent) {
            elementPath.push(parent);
          }
          return elementPath;
        };

    let bestMatchDepth = 0;
    if (this.sidebarTree?.selectedTreeElement) {
      const selectedPath = getElementPath(this.sidebarTree.selectedTreeElement);
      let i = selection.length - 1;
      let j = selectedPath.length - 1;
      while (i >= 0 && j >= 0 && selection[i] === (selectedPath[j] as ApplicationPanelTreeElement).itemURL) {
        bestMatchDepth++;
        i--;
        j--;
      }
    }

    let elementToSelect: UI.TreeOutline.TreeElement|null = null;
    for (let element: UI.TreeOutline.TreeElement|null = event.data; element;
         element = element.traverseNextTreeElement(false, event.data, true)) {
      const elementPath = getElementPath(element);

      let i = selection.length - 1;
      let j = elementPath.length - 1;
      let matchDepth = 0;
      while (i >= 0 && j >= 0 && selection[i] === (elementPath[j] as ApplicationPanelTreeElement).itemURL) {
        matchDepth++;
        if (i > 0 && !elementPath[j].expanded) {
          elementPath[j].expand();
        }
        if (matchDepth > bestMatchDepth) {
          bestMatchDepth = matchDepth;
          elementToSelect = elementPath[j];
        }
        i--;
        j--;
      }
    }
    if (elementToSelect && !elementToSelect.selected) {
      elementToSelect.select();
    }
  }

  private reset(): void {
    this.domains = {};
    this.cookieListTreeElement.removeChildren();
    this.deviceBoundSessionsModel?.clearVisibleSites();
    this.deviceBoundSessionsModel?.clearEvents();
  }

  private frameNavigated(event: Common.EventTarget.EventTargetEvent<SDK.ResourceTreeModel.ResourceTreeFrame>): void {
    const frame = event.data;

    if (frame.isOutermostFrame()) {
      this.reset();
      void this.subAppsTreeElement.update(frame.resourceTreeModel());
      const selectedElement = this.sidebarTree?.selectedTreeElement;
      if (selectedElement instanceof ExpandableApplicationPanelTreeElement) {
        // Only update AI Assistance storage context for expandable category headers,
        // as all other tree elements are re-rendered on reset.
        const item = selectedElement.createGenericStorageAiContext();
        if (item) {
          UI.Context.Context.instance().setFlavor(AiAssistance.StorageItem.StorageItem, item);
        }
      }
    }
    this.addCookieDocument(frame);
  }

  private addCookieDocument(frame: SDK.ResourceTreeModel.ResourceTreeFrame): void {
    // In case the current frame was unreachable, show its cookies
    // instead of the error interstitials because they might help to
    // debug why the frame was unreachable.
    const urlToParse = frame.unreachableUrl() || frame.url;
    const parsedURL = Common.ParsedURL.ParsedURL.fromString(urlToParse);
    if (!parsedURL || (parsedURL.scheme !== 'http' && parsedURL.scheme !== 'https' && parsedURL.scheme !== 'file')) {
      return;
    }

    const domain = parsedURL.securityOrigin();
    if (!this.domains[domain]) {
      this.domains[domain] = true;
      const cookieDomainTreeElement = new CookieTreeElement(this.panel, frame, parsedURL);
      this.cookieListTreeElement.appendChild(cookieDomainTreeElement);

      // Update device bound session visibility for new cookie domain.
      if (this.deviceBoundSessionsModel) {
        const target = frame.resourceTreeModel().target();
        const networkAgent = target.networkAgent();
        void networkAgent.invoke_fetchSchemefulSite({origin: domain}).then(response => {
          if (response.getError() || !this.deviceBoundSessionsModel) {
            return;
          }
          // Confirm the domain is still present first.
          if (this.domains[domain]) {
            this.deviceBoundSessionsModel.addVisibleSite(response.schemefulSite);
          }
        });
      }
    }
  }

  private domStorageAdded(event: Common.EventTarget.EventTargetEvent<SDK.DOMStorageModel.DOMStorage>): void {
    const domStorage = (event.data);
    this.addDOMStorage(domStorage);
  }

  private addDOMStorage(domStorage: SDK.DOMStorageModel.DOMStorage): void {
    console.assert(!this.domStorageTreeElements.get(domStorage));
    console.assert(Boolean(domStorage.storageKey));

    const domStorageTreeElement = new DOMStorageTreeElement(this.panel, domStorage);
    this.domStorageTreeElements.set(domStorage, domStorageTreeElement);
    if (domStorage.isLocalStorage) {
      this.localStorageListTreeElement.appendChild(domStorageTreeElement, comparator);
    } else {
      this.sessionStorageListTreeElement.appendChild(domStorageTreeElement, comparator);
    }
    if (this.#reselectRemovedDOMStorage && this.#reselectRemovedDOMStorage.storageKey === domStorage.storageKey &&
        this.#reselectRemovedDOMStorage.isLocalStorage === domStorage.isLocalStorage) {
      this.#reselectRemovedDOMStorage = null;
      if (!domStorageTreeElement.selected) {
        domStorageTreeElement.select();
      }
    }

    function comparator(a: UI.TreeOutline.TreeElement, b: UI.TreeOutline.TreeElement): number {
      const aTitle = a.titleAsText().toLocaleLowerCase();
      const bTitle = b.titleAsText().toLocaleUpperCase();
      return aTitle.localeCompare(bTitle);
    }
  }

  private domStorageRemoved(event: Common.EventTarget.EventTargetEvent<SDK.DOMStorageModel.DOMStorage>): void {
    const domStorage = (event.data);
    this.removeDOMStorage(domStorage);
  }

  private removeDOMStorage(domStorage: SDK.DOMStorageModel.DOMStorage): void {
    const treeElement = this.domStorageTreeElements.get(domStorage);
    if (!treeElement) {
      return;
    }
    const wasSelected = treeElement.selected;
    const parentListTreeElement = treeElement.parent;
    if (parentListTreeElement) {
      parentListTreeElement.removeChild(treeElement);
      if (wasSelected) {
        if (domStorage.storageKey) {
          const pendingReselect = {storageKey: domStorage.storageKey, isLocalStorage: domStorage.isLocalStorage};
          this.#reselectRemovedDOMStorage = pendingReselect;
          queueMicrotask(() => {
            if (this.#reselectRemovedDOMStorage === pendingReselect) {
              this.#reselectRemovedDOMStorage = null;
            }
          });
        }
        parentListTreeElement.select();
      }
    }
    this.domStorageTreeElements.delete(domStorage);
  }

  private extensionStorageAdded(event: Common.EventTarget.EventTargetEvent<ExtensionStorage>): void {
    const extensionStorage = event.data;
    this.addExtensionStorage(extensionStorage);
  }

  private useTreeViewForExtensionStorage(extensionStorage: ExtensionStorage): boolean {
    // If the origin the storage is associated with matches the top-level
    // target (e.g, an extension service worker or top-level
    // chrome-extension:// page), there is likely only one extension in the
    // context we are inspecting and we can show the storage as a direct child.
    // In other contexts (where multiple extensions may be injected) use a tree
    // view where storage areas are children of the extension they are
    // associated with.
    return !extensionStorage.matchesTarget(this.target);
  }

  private getExtensionStorageAreaParent(extensionStorage: ExtensionStorage): ApplicationPanelTreeElement|undefined {
    if (!this.useTreeViewForExtensionStorage(extensionStorage)) {
      return this.extensionStorageListTreeElement;
    }

    const existingParent = this.extensionIdToStorageTreeParentElement.get(extensionStorage.extensionId);
    if (existingParent) {
      return existingParent;
    }

    const parent =
        new ExtensionStorageTreeParentElement(this.panel, extensionStorage.extensionId, extensionStorage.name);
    this.extensionIdToStorageTreeParentElement.set(extensionStorage.extensionId, parent);
    this.extensionStorageListTreeElement?.appendChild(parent);
    return parent;
  }

  private addExtensionStorage(extensionStorage: ExtensionStorage): void {
    if (this.extensionStorageModels.find(
            m => m !== extensionStorage.model &&
                m.storageForIdAndArea(extensionStorage.extensionId, extensionStorage.storageArea))) {
      // There's at least one model that already has this storage area, so no need
      // to do anything.
      return;
    }

    console.assert(Boolean(this.extensionStorageListTreeElement));
    console.assert(!this.extensionStorageTreeElements.get(extensionStorage.key));

    const extensionStorageTreeElement = new ExtensionStorageTreeElement(this.panel, extensionStorage);
    this.extensionStorageTreeElements.set(extensionStorage.key, extensionStorageTreeElement);
    this.getExtensionStorageAreaParent(extensionStorage)?.appendChild(extensionStorageTreeElement, comparator);

    function comparator(a: UI.TreeOutline.TreeElement, b: UI.TreeOutline.TreeElement): number {
      const getStorageArea = (e: UI.TreeOutline.TreeElement): Protocol.Extensions.StorageArea =>
          (e as ExtensionStorageTreeElement).storageArea;
      const order = [
        Protocol.Extensions.StorageArea.Session,
        Protocol.Extensions.StorageArea.Local,
        Protocol.Extensions.StorageArea.Sync,
        Protocol.Extensions.StorageArea.Managed,
      ];
      return order.indexOf(getStorageArea(a)) - order.indexOf(getStorageArea(b));
    }
  }

  private extensionStorageRemoved(event: Common.EventTarget.EventTargetEvent<ExtensionStorage>): void {
    const extensionStorage = event.data;
    this.removeExtensionStorage(extensionStorage);
  }

  private removeExtensionStorage(extensionStorage: ExtensionStorage): void {
    if (this.extensionStorageModels.find(
            (m => m.storageForIdAndArea(extensionStorage.extensionId, extensionStorage.storageArea)))) {
      // There's at least one model that still has this storage area, so no need
      // to do anything.
      return;
    }

    const treeElement = this.extensionStorageTreeElements.get(extensionStorage.key);
    if (!treeElement) {
      return;
    }
    const wasSelected = treeElement.selected;
    const parentListTreeElement = treeElement.parent;
    if (parentListTreeElement) {
      parentListTreeElement.removeChild(treeElement);
      if (this.useTreeViewForExtensionStorage(extensionStorage) && parentListTreeElement.childCount() === 0) {
        this.extensionStorageListTreeElement?.removeChild(parentListTreeElement);
        this.extensionIdToStorageTreeParentElement.delete(extensionStorage.extensionId);
      } else if (wasSelected) {
        parentListTreeElement.select();
      }
    }
    this.extensionStorageTreeElements.delete(extensionStorage.key);
  }

  async showResource(resource: SDK.Resource.Resource, line?: number, column?: number): Promise<void> {
    this.requestUpdate();
    await this.updateComplete;
    await this.resourcesSection.revealResource(resource, line, column);
  }

  async showFrame(frame: SDK.ResourceTreeModel.ResourceTreeFrame): Promise<void> {
    this.requestUpdate();
    await this.updateComplete;
    this.resourcesSection.revealAndSelectFrame(frame);
  }

  showPreloadingRuleSetView(revealInfo: PreloadingHelper.PreloadingForward.RuleSetView): void {
    if (this.preloadingSummaryTreeElement) {
      this.preloadingSummaryTreeElement.expandAndRevealRuleSet(revealInfo);
    }
  }

  showPreloadingAttemptViewWithFilter(filter: PreloadingHelper.PreloadingForward.AttemptViewWithFilter): void {
    if (this.preloadingSummaryTreeElement) {
      this.preloadingSummaryTreeElement.expandAndRevealAttempts(filter);
    }
  }

  showStorageBucket(bucketInfo: Protocol.Storage.StorageBucketInfo): void {
    const bucketsModel = SDK.TargetManager.TargetManager.instance().primaryPageTarget()?.model(
        SDK.StorageBucketsModel.StorageBucketsModel);
    if (bucketsModel) {
      this.storageBucketsTreeElement?.getBucketTreeElement(bucketsModel, bucketInfo)?.revealAndSelect(true);
    }
  }

  // Selects the Storage tree element in the sidebar (which opens the StorageView component for the main Storage tab).
  showStorage(): void {
    this.storageTreeElement?.select();
  }

  async showWebMCPTool(tool: WebMCP.WebMCPModel.Tool): Promise<void> {
    this.requestUpdate();
    await this.updateComplete;
    this.webMcpTreeElement?.revealTool(tool);
  }

  readonly #onTreeElementHover = (element: UI.TreeOutline.TreeElement|undefined): void => {
    if (this.previousHoveredElement === element) {
      return;
    }

    if (this.previousHoveredElement) {
      this.previousHoveredElement.hovered = false;
      delete this.previousHoveredElement;
    }

    if (element instanceof FrameTreeElement) {
      this.previousHoveredElement = element;
      element.hovered = true;
    }
  };

  readonly #onMouseLeave = (): void => {
    if (this.previousHoveredElement) {
      this.previousHoveredElement.hovered = false;
      delete this.previousHoveredElement;
    }
  };
}

export class BackgroundServiceTreeElement extends ApplicationPanelTreeElement {
  private serviceName: Protocol.BackgroundService.ServiceName;
  private view: BackgroundServiceView|null;
  private model: BackgroundServiceModel|null;
  #selected: boolean;

  constructor(storagePanel: ResourcesPanel, serviceName: Protocol.BackgroundService.ServiceName) {
    super(storagePanel, BackgroundServiceView.getUIString(serviceName), false,
          Platform.StringUtilities.toKebabCase(serviceName));

    this.serviceName = serviceName;

    /* Whether the element has been selected. */
    this.#selected = false;

    this.view = null;

    this.model = null;

    const backgroundServiceIcon = createIcon(this.getIconType());
    this.setLeadingIcons([backgroundServiceIcon]);
  }

  private getIconType(): string {
    switch (this.serviceName) {
      case Protocol.BackgroundService.ServiceName.BackgroundFetch:
        return 'arrow-up-down';
      case Protocol.BackgroundService.ServiceName.BackgroundSync:
        return 'sync';
      case Protocol.BackgroundService.ServiceName.PushMessaging:
        return 'cloud';
      case Protocol.BackgroundService.ServiceName.Notifications:
        return 'bell';
      case Protocol.BackgroundService.ServiceName.PaymentHandler:
        return 'credit-card';
      case Protocol.BackgroundService.ServiceName.PeriodicBackgroundSync:
        return 'watch';
      default:
        console.error(`Service ${this.serviceName} does not have a dedicated icon`);
        return 'table';
    }
  }

  initialize(model: BackgroundServiceModel|null): void {
    this.model = model;
    if (this.view && model) {
      this.view.model = model;
    }
    // Show the view if the model was initialized after selection.
    if (this.#selected && !this.view) {
      this.onselect(false);
    }
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    return `background-service://${this.serviceName}` as Platform.DevToolsPath.UrlString;
  }

  override get selectable(): boolean {
    if (!this.model) {
      return false;
    }
    return super.selectable;
  }

  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    this.#selected = true;

    if (!this.model) {
      return false;
    }

    if (!this.view) {
      this.view = new BackgroundServiceView();
      this.view.serviceName = this.serviceName;
      this.view.model = this.model;
    }
    this.showView(this.view);
    UI.Context.Context.instance().setFlavor(BackgroundServiceView, this.view);
    UI.UIUserMetrics.UIUserMetrics.instance().panelShown('background_service_' + this.serviceName);
    return false;
  }
}

export class ServiceWorkersTreeElement extends ApplicationPanelTreeElement {
  private view?: ServiceWorkersView;

  constructor(storagePanel: ResourcesPanel) {
    super(storagePanel, i18n.i18n.lockedString('Service workers'), false, 'service-workers');
    const icon = createIcon('gears');
    this.setLeadingIcons([icon]);
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    return 'service-workers://' as Platform.DevToolsPath.UrlString;
  }

  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view = new ServiceWorkersView();
    }
    this.showView(this.view);
    UI.UIUserMetrics.UIUserMetrics.instance().panelShown('service-workers');
    return false;
  }
}

export class AppManifestTreeElement extends ApplicationPanelTreeElement {
  private view: AppManifestView;
  #suppressNextOnSelect = false;
  constructor(storagePanel: ResourcesPanel) {
    super(storagePanel, i18nString(UIStrings.manifest), true, 'manifest');
    const icon = createIcon('document');
    this.setLeadingIcons([icon]);
    self.onInvokeElement(this.listItemElement, this.onInvoke.bind(this));
    this.view = new AppManifestView();
    UI.ARIAUtils.setLabel(this.listItemElement, i18nString(UIStrings.onInvokeManifestAlert));
    const handleExpansion = (hasManifest: boolean): void => {
      this.setExpandable(hasManifest);
    };
    this.view.addEventListener(AppManifestViewEvents.MANIFEST_DETECTED, event => handleExpansion(event.data));
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    return 'manifest://' as Platform.DevToolsPath.UrlString;
  }

  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    if (this.#suppressNextOnSelect) {
      return false;
    }
    this.showView(this.view);
    UI.UIUserMetrics.UIUserMetrics.instance().panelShown('app-manifest');
    return false;
  }

  selectWithoutTriggeringOnSelect(): void {
    this.#suppressNextOnSelect = true;
    this.select();
    this.#suppressNextOnSelect = false;
  }

  generateChildren(): void {
    const staticSections = this.view.getStaticSections();
    for (const section of staticSections) {
      const childTitle = section.title;
      const child = new ApplicationPanelTreeElement(this.resourcesPanel, childTitle, false, section.jslogContext || '');
      child.onselect = (selectedByUser?: boolean): boolean => {
        if (selectedByUser) {
          this.showView(this.view);
          this.view.scrollToSection(childTitle);
        }
        return true;
      };

      const icon = createIcon('document');
      child.setLeadingIcons([icon]);

      child.listItemElement.addEventListener('keydown', (event: Event) => {
        if ((event as KeyboardEvent).key !== 'Tab' || (event as KeyboardEvent).shiftKey) {
          return;
        }

        if (this.view.focusOnSection(childTitle)) {
          event.consume(true);
        }
      });
      UI.ARIAUtils.setLabel(child.listItemElement,
                            i18nString(UIStrings.beforeInvokeAlert, {PH1: child.listItemElement.title}));
      this.appendChild(child);
    }
  }

  onInvoke(): void {
    this.view.getManifestElement().scrollIntoView();
    UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.onInvokeAlert, {PH1: this.listItemElement.title}));
  }
}

export class SubAppsTreeElement extends ApplicationPanelTreeElement {
  #view?: SubAppsView;
  #subApps: SubAppEntry[] = [];
  #isSubApp = false;
  #latestUpdate?: Promise<void>;

  constructor(storagePanel: ResourcesPanel) {
    super(storagePanel, i18nString(UIStrings.subApps), false, 'sub-apps');
    const icon = createIcon('table');
    this.setLeadingIcons([icon]);
    this.hidden = true;
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    return 'sub-apps://' as Platform.DevToolsPath.UrlString;
  }

  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    if (!this.#view) {
      this.#view = new SubAppsView();
    }
    this.#view.subApps = this.#subApps;
    this.#view.isSiblingSubApps = this.#isSubApp;
    this.showView(this.#view);
    UI.UIUserMetrics.UIUserMetrics.instance().panelShown('sub-apps');
    return false;
  }

  /**
   * Fetches the Sub Apps of the inspected app, or its Sibling Sub Apps when
   * the inspected app is itself a Sub App. Only the most recent update is
   * applied; results of superseded updates are dropped.
   */
  update(resourceTreeModel: SDK.ResourceTreeModel.ResourceTreeModel): Promise<void> {
    const subAppsFetch = Promise.all([resourceTreeModel.getSubApps(), resourceTreeModel.getSiblingSubApps()]);
    const update: Promise<void> = subAppsFetch.then(([subApps, siblingSubApps]) => {
      if (update !== this.#latestUpdate) {
        return;
      }
      if (siblingSubApps.length > 0) {
        this.#setSubApps(siblingSubApps, /* isSubApp= */ true);
      } else {
        this.#setSubApps(subApps, /* isSubApp= */ false);
      }
    });
    this.#latestUpdate = update;
    return update;
  }

  get latestUpdateForTest(): Promise<void>|undefined {
    return this.#latestUpdate;
  }

  #setSubApps(subApps: SubAppEntry[], isSubApp: boolean): void {
    this.#subApps = subApps;
    this.#isSubApp = isSubApp;
    this.hidden = subApps.length === 0;
    const title = isSubApp ? i18nString(UIStrings.siblingSubApps) : i18nString(UIStrings.subApps);
    this.title = title;
    UI.ARIAUtils.setLabel(this.listItemElement, title);
    if (this.#view) {
      this.#view.subApps = this.#subApps;
      this.#view.isSiblingSubApps = this.#isSubApp;
    }
  }

  getSubApps(): SubAppEntry[] {
    return this.#subApps;
  }
}

export class StorageTreeElement extends ApplicationPanelTreeElement {
  private view?: StorageView;
  constructor(storagePanel: ResourcesPanel) {
    super(storagePanel, i18nString(UIStrings.storage), false, 'storage');
    const icon = createIcon('database');
    this.setLeadingIcons([icon]);
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    return 'storage://' as Platform.DevToolsPath.UrlString;
  }

  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view = new StorageView();
    }
    this.showView(this.view);
    UI.UIUserMetrics.UIUserMetrics.instance().panelShown(
        Host.UserMetrics.PanelCodes[Host.UserMetrics.PanelCodes.storage]);
    return false;
  }
}

export class IndexedDBTreeElement extends ExpandableApplicationPanelTreeElement {
  private idbDatabaseTreeElements = new Set<IDBDatabaseTreeElement>();
  private storageBucket?: Protocol.Storage.StorageBucket;
  constructor(storagePanel: ResourcesPanel, storageBucket?: Protocol.Storage.StorageBucket) {
    super(storagePanel, i18nString(UIStrings.indexeddb), i18nString(UIStrings.noIndexeddb),
          i18nString(UIStrings.indexeddbDescription), 'indexed-db');
    const icon = createIcon('database');
    this.setLeadingIcons([icon]);
    this.storageBucket = storageBucket;
    this.initialize();
  }

  private initialize(): void {
    SDK.TargetManager.TargetManager.instance().addModelListener(IndexedDBModel, IndexedDBModelEvents.DatabaseAdded,
                                                                this.indexedDBAdded, this, {scoped: true});
    SDK.TargetManager.TargetManager.instance().addModelListener(IndexedDBModel, IndexedDBModelEvents.DatabaseRemoved,
                                                                this.indexedDBRemoved, this, {scoped: true});
    SDK.TargetManager.TargetManager.instance().addModelListener(IndexedDBModel, IndexedDBModelEvents.DatabaseLoaded,
                                                                this.indexedDBLoaded, this, {scoped: true});
    SDK.TargetManager.TargetManager.instance().addModelListener(IndexedDBModel,
                                                                IndexedDBModelEvents.IndexedDBContentUpdated,
                                                                this.indexedDBContentUpdated, this, {scoped: true});
    this.idbDatabaseTreeElements.clear();

    for (const indexedDBModel of SDK.TargetManager.TargetManager.instance().models(IndexedDBModel, {scoped: true})) {
      const databases = indexedDBModel.databases();
      for (let j = 0; j < databases.length; ++j) {
        this.addIndexedDB(indexedDBModel, databases[j]);
      }
    }
  }

  addIndexedDBForModel(model: IndexedDBModel): void {
    for (const databaseId of model.databases()) {
      this.addIndexedDB(model, databaseId);
    }
  }

  removeIndexedDBForModel(model: IndexedDBModel): void {
    for (const idbDatabaseTreeElement of this.idbDatabaseTreeElements) {
      if (idbDatabaseTreeElement.model === model) {
        this.removeIDBDatabaseTreeElement(idbDatabaseTreeElement);
      }
    }
  }

  override onattach(): void {
    super.onattach();
    this.listItemElement.addEventListener('contextmenu', this.handleContextMenuEvent.bind(this), true);
  }

  private handleContextMenuEvent(event: MouseEvent): void {
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(i18nString(UIStrings.refreshIndexeddb), this.refreshIndexedDB.bind(this),
                                            {jslogContext: 'refresh-indexeddb'});
    void contextMenu.show();
  }

  refreshIndexedDB(): void {
    for (const indexedDBModel of SDK.TargetManager.TargetManager.instance().models(IndexedDBModel, {scoped: true})) {
      void indexedDBModel.refreshDatabaseNames();
    }
  }

  private databaseInTree(databaseId: DatabaseId): boolean {
    if (this.storageBucket) {
      return databaseId.inBucket(this.storageBucket);
    }
    return true;
  }

  private indexedDBAdded({
    data: {databaseId, model},
  }: Common.EventTarget.EventTargetEvent<{databaseId: DatabaseId, model: IndexedDBModel}>): void {
    this.addIndexedDB(model, databaseId);
  }

  private addIndexedDB(model: IndexedDBModel, databaseId: DatabaseId): void {
    if (!this.databaseInTree(databaseId)) {
      return;
    }
    const idbDatabaseTreeElement = new IDBDatabaseTreeElement(this.resourcesPanel, model, databaseId);
    this.idbDatabaseTreeElements.add(idbDatabaseTreeElement);
    this.appendChild(idbDatabaseTreeElement);
    model.refreshDatabase(databaseId);
  }

  private indexedDBRemoved({
    data: {databaseId, model},
  }: Common.EventTarget.EventTargetEvent<{databaseId: DatabaseId, model: IndexedDBModel}>): void {
    const idbDatabaseTreeElement = this.idbDatabaseTreeElement(model, databaseId);
    if (!idbDatabaseTreeElement) {
      return;
    }
    this.removeIDBDatabaseTreeElement(idbDatabaseTreeElement);
  }

  private removeIDBDatabaseTreeElement(idbDatabaseTreeElement: IDBDatabaseTreeElement): void {
    idbDatabaseTreeElement.clear();
    this.removeChild(idbDatabaseTreeElement);
    this.idbDatabaseTreeElements.delete(idbDatabaseTreeElement);
    this.setExpandable(this.childCount() > 0);
  }

  private indexedDBLoaded(
      {data: {database, model, entriesUpdated}}: Common.EventTarget
          .EventTargetEvent<{database: IndexedDBModelDatabase, model: IndexedDBModel, entriesUpdated: boolean}>): void {
    const idbDatabaseTreeElement = this.idbDatabaseTreeElement(model, database.databaseId);
    if (!idbDatabaseTreeElement) {
      return;
    }
    idbDatabaseTreeElement.update(database, entriesUpdated);
    this.indexedDBLoadedForTest();
  }

  private indexedDBLoadedForTest(): void {
    // For sniffing in tests.
  }

  private indexedDBContentUpdated({
    data: {databaseId, objectStoreName, model},
  }: Common.EventTarget.EventTargetEvent<{databaseId: DatabaseId, objectStoreName: string, model: IndexedDBModel}>):
      void {
    const idbDatabaseTreeElement = this.idbDatabaseTreeElement(model, databaseId);
    if (!idbDatabaseTreeElement) {
      return;
    }
    idbDatabaseTreeElement.indexedDBContentUpdated(objectStoreName);
  }

  private idbDatabaseTreeElement(model: IndexedDBModel, databaseId: DatabaseId): IDBDatabaseTreeElement|null {
    for (const element of this.idbDatabaseTreeElements) {
      if (element.databaseId.equals(databaseId) && element.model === model) {
        return element;
      }
    }
    return null;
  }
}

export class IDBDatabaseTreeElement extends ApplicationPanelTreeElement {
  model: IndexedDBModel;
  databaseId: DatabaseId;
  private readonly idbObjectStoreTreeElements: Map<string, IDBObjectStoreTreeElement>;
  private database?: IndexedDBModelDatabase;
  private view?: IDBDatabaseView;

  constructor(storagePanel: ResourcesPanel, model: IndexedDBModel, databaseId: DatabaseId) {
    super(storagePanel, databaseId.name, false, 'indexed-db-database');
    this.model = model;
    this.databaseId = databaseId;
    this.idbObjectStoreTreeElements = new Map();
    const icon = createIcon('database');
    this.setLeadingIcons([icon]);
    this.model.addEventListener(IndexedDBModelEvents.DatabaseNamesRefreshed, this.refreshIndexedDB, this);
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    return 'indexedDB://' + this.databaseId.storageBucket.storageKey + '/' +
        (this.databaseId.storageBucket.name ?? '') + '/' + this.databaseId.name as Platform.DevToolsPath.UrlString;
  }

  override onattach(): void {
    super.onattach();
    this.listItemElement.addEventListener('contextmenu', this.handleContextMenuEvent.bind(this), true);
  }

  private handleContextMenuEvent(event: MouseEvent): void {
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(i18nString(UIStrings.refreshIndexeddb), this.refreshIndexedDB.bind(this),
                                            {jslogContext: 'refresh-indexeddb'});
    void contextMenu.show();
  }

  private refreshIndexedDB(): void {
    this.model.refreshDatabase(this.databaseId);
  }

  indexedDBContentUpdated(objectStoreName: string): void {
    const treeElement = this.idbObjectStoreTreeElements.get(objectStoreName);
    if (treeElement) {
      treeElement.markNeedsRefresh();
    }
  }

  update(database: IndexedDBModelDatabase, entriesUpdated: boolean): void {
    this.database = database;
    const objectStoreNames = new Set<string>();
    for (const objectStoreName of [...this.database.objectStores.keys()].sort()) {
      const objectStore = this.database.objectStores.get(objectStoreName);
      if (!objectStore) {
        continue;
      }
      objectStoreNames.add(objectStore.name);
      let treeElement = this.idbObjectStoreTreeElements.get(objectStore.name);
      if (!treeElement) {
        treeElement = new IDBObjectStoreTreeElement(this.resourcesPanel, this.model, this.databaseId, objectStore);
        this.idbObjectStoreTreeElements.set(objectStore.name, treeElement);
        this.appendChild(treeElement);
      }
      treeElement.update(objectStore, entriesUpdated);
    }
    for (const objectStoreName of this.idbObjectStoreTreeElements.keys()) {
      if (!objectStoreNames.has(objectStoreName)) {
        this.objectStoreRemoved(objectStoreName);
      }
    }

    if (this.view) {
      this.view.update(database);
    }

    this.updateTooltip();
  }

  private updateTooltip(): void {
    const version = this.database ? this.database.version : '-';
    if (Object.keys(this.idbObjectStoreTreeElements).length === 0) {
      this.tooltip = i18nString(UIStrings.versionSEmpty, {PH1: version});
    } else {
      this.tooltip = i18nString(UIStrings.versionS, {PH1: version});
    }
  }

  override get selectable(): boolean {
    if (!this.database) {
      return false;
    }
    return super.selectable;
  }

  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    if (!this.database) {
      return false;
    }
    if (!this.view) {
      this.view = new IDBDatabaseView(this.model, this.database);
    }

    this.showView(this.view);
    UI.UIUserMetrics.UIUserMetrics.instance().panelShown('indexed-db');
    return false;
  }

  private objectStoreRemoved(objectStoreName: string): void {
    const objectStoreTreeElement = this.idbObjectStoreTreeElements.get(objectStoreName);
    if (objectStoreTreeElement) {
      objectStoreTreeElement.clear();
      this.removeChild(objectStoreTreeElement);
    }
    this.idbObjectStoreTreeElements.delete(objectStoreName);
    this.updateTooltip();
  }

  clear(): void {
    for (const objectStoreName of this.idbObjectStoreTreeElements.keys()) {
      this.objectStoreRemoved(objectStoreName);
    }
  }
}

export class IDBObjectStoreTreeElement extends ApplicationPanelTreeElement {
  private model: IndexedDBModel;
  private databaseId: DatabaseId;
  private readonly idbIndexTreeElements: Map<string, IDBIndexTreeElement>;
  private objectStore: ObjectStore;
  private view: IDBDataView|null;

  constructor(storagePanel: ResourcesPanel, model: IndexedDBModel, databaseId: DatabaseId, objectStore: ObjectStore) {
    super(storagePanel, objectStore.name, false, 'indexed-db-object-store');
    this.model = model;
    this.databaseId = databaseId;
    this.idbIndexTreeElements = new Map();
    this.objectStore = objectStore;
    this.view = null;
    const icon = createIcon('table');
    this.setLeadingIcons([icon]);
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    return 'indexedDB://' + this.databaseId.storageBucket.storageKey + '/' +
        (this.databaseId.storageBucket.name ?? '') + '/' + this.databaseId.name + '/' +
        this.objectStore.name as Platform.DevToolsPath.UrlString;
  }

  override onattach(): void {
    super.onattach();
    this.listItemElement.addEventListener('contextmenu', this.handleContextMenuEvent.bind(this), true);
  }

  markNeedsRefresh(): void {
    if (this.view) {
      this.view.markNeedsRefresh();
    }
    for (const treeElement of this.idbIndexTreeElements.values()) {
      treeElement.markNeedsRefresh();
    }
  }

  private handleContextMenuEvent(event: MouseEvent): void {
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(i18nString(UIStrings.clear), this.clearObjectStore.bind(this),
                                            {jslogContext: 'clear'});
    void contextMenu.show();
  }

  private refreshObjectStore(): void {
    if (this.view) {
      this.view.refreshData();
    }
    for (const treeElement of this.idbIndexTreeElements.values()) {
      treeElement.refreshIndex();
    }
  }

  private async clearObjectStore(): Promise<void> {
    await this.model.clearObjectStore(this.databaseId, this.objectStore.name);
    this.update(this.objectStore, true);
  }

  update(objectStore: ObjectStore, entriesUpdated: boolean): void {
    this.objectStore = objectStore;

    const indexNames = new Set<string>();
    for (const index of this.objectStore.indexes.values()) {
      indexNames.add(index.name);
      let treeElement = this.idbIndexTreeElements.get(index.name);
      if (!treeElement) {
        treeElement = new IDBIndexTreeElement(this.resourcesPanel, this.model, this.databaseId, this.objectStore, index,
                                              this.refreshObjectStore.bind(this));
        this.idbIndexTreeElements.set(index.name, treeElement);
        this.appendChild(treeElement);
      }
      treeElement.update(this.objectStore, index, entriesUpdated);
    }
    for (const indexName of this.idbIndexTreeElements.keys()) {
      if (!indexNames.has(indexName)) {
        this.indexRemoved(indexName);
      }
    }
    for (const [indexName, treeElement] of this.idbIndexTreeElements.entries()) {
      if (!indexNames.has(indexName)) {
        this.removeChild((treeElement));
        this.idbIndexTreeElements.delete((indexName));
      }
    }

    if (this.childCount()) {
      this.expand();
    }

    if (this.view && entriesUpdated) {
      this.view.update(this.objectStore, null);
    }

    this.updateTooltip();
  }

  private updateTooltip(): void {
    const keyPathString = this.objectStore.keyPathString;
    let tooltipString = keyPathString !== null ? i18nString(UIStrings.keyPathS, {PH1: keyPathString}) : '';
    if (this.objectStore.autoIncrement) {
      tooltipString += '\n' + i18n.i18n.lockedString('autoIncrement');
    }
    this.tooltip = tooltipString;
  }

  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view =
          new IDBDataView(this.model, this.databaseId, this.objectStore, null, this.refreshObjectStore.bind(this));
    }

    this.showView(this.view);
    UI.UIUserMetrics.UIUserMetrics.instance().panelShown('indexed-db');
    return false;
  }

  private indexRemoved(indexName: string): void {
    const indexTreeElement = this.idbIndexTreeElements.get(indexName);
    if (indexTreeElement) {
      indexTreeElement.clear();
      this.removeChild(indexTreeElement);
    }
    this.idbIndexTreeElements.delete(indexName);
  }

  clear(): void {
    for (const indexName of this.idbIndexTreeElements.keys()) {
      this.indexRemoved(indexName);
    }
    if (this.view) {
      this.view.clear();
    }
  }
}

export class IDBIndexTreeElement extends ApplicationPanelTreeElement {
  private model: IndexedDBModel;
  private databaseId: DatabaseId;
  private objectStore: ObjectStore;
  private index: Index;
  private refreshObjectStore: () => void;
  private view?: IDBDataView;

  constructor(storagePanel: ResourcesPanel, model: IndexedDBModel, databaseId: DatabaseId, objectStore: ObjectStore,
              index: Index, refreshObjectStore: () => void) {
    super(storagePanel, index.name, false, 'indexed-db');
    this.model = model;
    this.databaseId = databaseId;
    this.objectStore = objectStore;
    this.index = index;
    this.refreshObjectStore = refreshObjectStore;
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    return 'indexedDB://' + this.databaseId.storageBucket.storageKey + '/' +
        (this.databaseId.storageBucket.name ?? '') + '/' + this.databaseId.name + '/' + this.objectStore.name + '/' +
        this.index.name as Platform.DevToolsPath.UrlString;
  }

  markNeedsRefresh(): void {
    if (this.view) {
      this.view.markNeedsRefresh();
    }
  }

  refreshIndex(): void {
    if (this.view) {
      this.view.refreshData();
    }
  }

  update(objectStore: ObjectStore, index: Index, entriesUpdated: boolean): void {
    this.objectStore = objectStore;
    this.index = index;

    if (this.view && entriesUpdated) {
      this.view.update(this.objectStore, this.index);
    }

    this.updateTooltip();
  }

  private updateTooltip(): void {
    const tooltipLines = [];
    const keyPathString = this.index.keyPathString;
    tooltipLines.push(i18nString(UIStrings.keyPathS, {PH1: keyPathString}));
    if (this.index.unique) {
      tooltipLines.push(i18n.i18n.lockedString('unique'));
    }
    if (this.index.multiEntry) {
      tooltipLines.push(i18n.i18n.lockedString('multiEntry'));
    }
    this.tooltip = tooltipLines.join('\n');
  }

  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view = new IDBDataView(this.model, this.databaseId, this.objectStore, this.index, this.refreshObjectStore);
    }

    this.showView(this.view);
    UI.UIUserMetrics.UIUserMetrics.instance().panelShown('indexed-db');
    return false;
  }

  clear(): void {
    if (this.view) {
      this.view.clear();
    }
  }
}

export class DOMStorageTreeElement extends ApplicationPanelTreeElement {
  private readonly domStorage: SDK.DOMStorageModel.DOMStorage;
  constructor(storagePanel: ResourcesPanel, domStorage: SDK.DOMStorageModel.DOMStorage) {
    super(storagePanel,
          domStorage.storageKey ? SDK.StorageKeyManager.parseStorageKey(domStorage.storageKey).origin :
                                  i18nString(UIStrings.localFiles),
          false, domStorage.isLocalStorage ? 'local-storage-for-domain' : 'session-storage-for-domain');
    this.domStorage = domStorage;
    const icon = createIcon('table');
    this.setLeadingIcons([icon]);
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    return 'storage://' + this.domStorage.storageKey + '/' + (this.domStorage.isLocalStorage ? 'local' : 'session') as
        Platform.DevToolsPath.UrlString;
  }

  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    UI.UIUserMetrics.UIUserMetrics.instance().panelShown('dom-storage');
    this.resourcesPanel.showDOMStorage(this.domStorage);
    const storageItem = this.#getStorageItem();
    UI.Context.Context.instance().setFlavor(AiAssistance.StorageItem.StorageItem, storageItem);
    return false;
  }

  /**
   * Resolves the DOM storage partition context (`localStorage` or `sessionStorage`)
   * associated with this tree element for AI assistance.
   */
  #getStorageItem(): AiAssistance.StorageItem.StorageItem|null {
    const target = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
    const mainPageOrigin =
        target?.inspectedURL() ? Common.ParsedURL.ParsedURL.extractOrigin(target.inspectedURL()) : '';
    if (!mainPageOrigin || !this.domStorage.storageKey) {
      return null;
    }
    const origin = SDK.StorageKeyManager.parseStorageKey(this.domStorage.storageKey).origin;
    const storageType = this.domStorage.isLocalStorage ? 'localStorage' : 'sessionStorage';
    return new AiAssistance.StorageItem.DOMStorageItem(mainPageOrigin, origin, this.domStorage.storageKey, storageType);
  }

  override onattach(): void {
    super.onattach();
    this.listItemElement.addEventListener('contextmenu', this.handleContextMenuEvent.bind(this), true);
    const storageItem = this.#getStorageItem();
    if (storageItem) {
      this.createAiButton(() => this.#getStorageItem());
    }
  }

  private handleContextMenuEvent(event: MouseEvent): void {
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(i18nString(UIStrings.clear), () => this.domStorage.clear(),
                                            {jslogContext: 'clear'});

    const storageItem = this.#getStorageItem();
    if (storageItem) {
      const openAiAssistanceId = 'ai-assistance.application-panel-context';
      if (UI.ActionRegistry.ActionRegistry.instance().hasAction(openAiAssistanceId)) {
        UI.Context.Context.instance().setFlavor(AiAssistance.StorageItem.StorageItem, storageItem);
        contextMenu.footerSection().appendAction(openAiAssistanceId);
      }
    }

    void contextMenu.show();
  }
}

export class ExtensionStorageTreeElement extends ApplicationPanelTreeElement {
  private readonly extensionStorage: ExtensionStorage;
  constructor(storagePanel: ResourcesPanel, extensionStorage: ExtensionStorage) {
    super(storagePanel, nameForExtensionStorageArea(extensionStorage.storageArea), false,
          'extension-storage-for-domain');
    this.extensionStorage = extensionStorage;
    const icon = createIcon('table');
    this.setLeadingIcons([icon]);
  }

  get storageArea(): Protocol.Extensions.StorageArea {
    return this.extensionStorage.storageArea;
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    return 'extension-storage://' + this.extensionStorage.extensionId + '/' + this.extensionStorage.storageArea as
        Platform.DevToolsPath.UrlString;
  }

  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    this.resourcesPanel.showExtensionStorage(this.extensionStorage);
    UI.UIUserMetrics.UIUserMetrics.instance().panelShown('extension-storage');
    return false;
  }

  override onattach(): void {
    super.onattach();
    this.listItemElement.addEventListener('contextmenu', this.handleContextMenuEvent.bind(this), true);
  }

  private handleContextMenuEvent(event: MouseEvent): void {
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(i18nString(UIStrings.clear), () => this.extensionStorage.clear(),
                                            {jslogContext: 'clear'});
    void contextMenu.show();
  }
}

export class ExtensionStorageTreeParentElement extends ApplicationPanelTreeElement {
  private readonly extensionId: string;
  constructor(storagePanel: ResourcesPanel, extensionId: string, extensionName: string) {
    super(storagePanel, extensionName || extensionId, true, 'extension-storage-for-domain');
    this.extensionId = extensionId;
    const icon = createIcon('table');
    this.setLeadingIcons([icon]);
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    return 'extension-storage://' + this.extensionId as Platform.DevToolsPath.UrlString;
  }
}

export class CookieTreeElement extends ApplicationPanelTreeElement {
  private readonly target: SDK.Target.Target;
  readonly #cookieDomain: string;

  constructor(storagePanel: ResourcesPanel, frame: SDK.ResourceTreeModel.ResourceTreeFrame,
              cookieUrl: Common.ParsedURL.ParsedURL) {
    super(storagePanel, cookieUrl.securityOrigin() || i18nString(UIStrings.localFiles), false, 'cookies-for-frame');
    this.target = frame.resourceTreeModel().target();
    this.#cookieDomain = cookieUrl.securityOrigin();
    this.tooltip = i18nString(UIStrings.cookiesUsedByFramesFromS, {PH1: this.#cookieDomain});
    const icon = createIcon('cookie');
    this.setLeadingIcons([icon]);
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    return 'cookies://' + this.#cookieDomain as Platform.DevToolsPath.UrlString;
  }

  cookieDomain(): string {
    return this.#cookieDomain;
  }

  /**
   * Resolves the cookie domain security context associated with this tree element
   * for AI assistance.
   */
  #getStorageItem(): AiAssistance.StorageItem.StorageItem|null {
    const primaryTarget = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
    const mainPageOrigin =
        primaryTarget?.inspectedURL() ? Common.ParsedURL.ParsedURL.extractOrigin(primaryTarget.inspectedURL()) : '';
    if (!mainPageOrigin || !this.#cookieDomain) {
      return null;
    }
    return new AiAssistance.StorageItem.CookieItem(mainPageOrigin, this.#cookieDomain);
  }

  override onattach(): void {
    super.onattach();
    this.listItemElement.addEventListener('contextmenu', this.handleContextMenuEvent.bind(this), true);
    const storageItem = this.#getStorageItem();
    if (storageItem) {
      this.createAiButton(() => this.#getStorageItem());
    }
  }

  private handleContextMenuEvent(event: Event): void {
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(i18nString(UIStrings.clear),
                                            () => this.resourcesPanel.clearCookies(this.target, this.#cookieDomain),
                                            {jslogContext: 'clear'});

    const storageItem = this.#getStorageItem();
    if (storageItem) {
      const openAiAssistanceId = 'ai-assistance.application-panel-context';
      if (UI.ActionRegistry.ActionRegistry.instance().hasAction(openAiAssistanceId)) {
        UI.Context.Context.instance().setFlavor(AiAssistance.StorageItem.StorageItem, storageItem);
        contextMenu.footerSection().appendAction(openAiAssistanceId);
      }
    }

    void contextMenu.show();
  }

  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    this.resourcesPanel.showCookies(this.target, this.#cookieDomain);
    UI.UIUserMetrics.UIUserMetrics.instance().panelShown(
        Host.UserMetrics.PanelCodes[Host.UserMetrics.PanelCodes.cookies]);
    const storageItem = this.#getStorageItem();
    UI.Context.Context.instance().setFlavor(AiAssistance.StorageItem.StorageItem, storageItem);
    return false;
  }
}

export class ResourcesSection implements SDK.TargetManager.Observer {
  panel: ResourcesPanel;
  readonly #legacyTreeElement?: UI.TreeOutline.TreeElement;
  readonly #onFramesChanged?: () => void;
  readonly #getSectionTreeElement?: () => UI.TreeOutline.TreeElement | undefined;
  readonly #topLevelFrameTreeElements: FrameTreeElement[] = [];
  private treeElementForFrameId: Map<string, FrameTreeElement>;
  private treeElementForTargetId: Map<string, FrameTreeElement>;

  constructor(
      storagePanel: ResourcesPanel,
      treeElementOrOnFramesChanged?: UI.TreeOutline.TreeElement|(() => void),
      getSectionTreeElement?: () => UI.TreeOutline.TreeElement | undefined,
  ) {
    this.panel = storagePanel;
    this.#getSectionTreeElement = getSectionTreeElement;
    if (typeof treeElementOrOnFramesChanged === 'function') {
      this.#onFramesChanged = treeElementOrOnFramesChanged;
    } else if (treeElementOrOnFramesChanged) {
      this.#legacyTreeElement = treeElementOrOnFramesChanged;
      UI.ARIAUtils.setLabel(this.#legacyTreeElement.listItemNode, 'Resources Section');
    }
    this.treeElementForFrameId = new Map();
    this.treeElementForTargetId = new Map();

    const frameManager = SDK.FrameManager.FrameManager.instance();
    frameManager.addEventListener(SDK.FrameManager.Events.FRAME_ADDED_TO_TARGET,
                                  event => this.frameAdded(event.data.frame), this);
    frameManager.addEventListener(SDK.FrameManager.Events.FRAME_REMOVED,
                                  event => this.frameDetached(event.data.frameId), this);
    frameManager.addEventListener(SDK.FrameManager.Events.FRAME_NAVIGATED,
                                  event => this.frameNavigated(event.data.frame), this);
    frameManager.addEventListener(SDK.FrameManager.Events.RESOURCE_ADDED,
                                  event => this.resourceAdded(event.data.resource), this);

    if (this.panel.mode !== 'node') {
      SDK.TargetManager.TargetManager.instance().addModelListener(SDK.ChildTargetManager.ChildTargetManager,
                                                                  SDK.ChildTargetManager.Events.TARGET_CREATED,
                                                                  this.windowOpened, this, {scoped: true});
      SDK.TargetManager.TargetManager.instance().addModelListener(SDK.ChildTargetManager.ChildTargetManager,
                                                                  SDK.ChildTargetManager.Events.TARGET_INFO_CHANGED,
                                                                  this.windowChanged, this, {scoped: true});
      SDK.TargetManager.TargetManager.instance().addModelListener(SDK.ChildTargetManager.ChildTargetManager,
                                                                  SDK.ChildTargetManager.Events.TARGET_DESTROYED,
                                                                  this.windowDestroyed, this, {scoped: true});

      SDK.TargetManager.TargetManager.instance().observeTargets(this, {scoped: true});
    }
  }

  // Accessed in legacy_test_runner.
  get treeElement(): UI.TreeOutline.TreeElement|undefined {
    return this.#legacyTreeElement ?? this.#getSectionTreeElement?.();
  }

  topLevelFrameTreeElements(): readonly FrameTreeElement[] {
    return [...this.#topLevelFrameTreeElements];
  }

  private initialize(): void {
    const frameManager = SDK.FrameManager.FrameManager.instance();
    for (const frame of frameManager.getAllFrames()) {
      if (!this.treeElementForFrameId.get(frame.id)) {
        this.addFrameAndParents(frame);
      }
      const childTargetManager = frame.resourceTreeModel().target().model(SDK.ChildTargetManager.ChildTargetManager);
      if (childTargetManager) {
        for (const targetInfo of childTargetManager.targetInfos()) {
          this.windowOpened({data: targetInfo});
        }
      }
    }
  }

  targetAdded(target: SDK.Target.Target): void {
    if (target.type() === SDK.Target.Type.Worker || target.type() === SDK.Target.Type.ServiceWorker) {
      void this.workerAdded(target);
    }
    if (target.type() === SDK.Target.Type.FRAME && target === target.outermostTarget()) {
      // Process existing frames, e.g. after prerendering activation or
      // switching between outermost targets.
      this.initialize();
    }
  }

  private async workerAdded(target: SDK.Target.Target): Promise<void> {
    const parentTarget = target.parentTarget();
    if (!parentTarget) {
      return;
    }
    const parentTargetId = parentTarget.id();
    const frameTreeElement = this.treeElementForTargetId.get(parentTargetId);
    const targetId = target.id();
    assertNotMainTarget(targetId);
    const {targetInfo} = await parentTarget.targetAgent().invoke_getTargetInfo({targetId});
    if (frameTreeElement && targetInfo) {
      frameTreeElement.workerCreated(targetInfo);
    }
  }

  targetRemoved(_target: SDK.Target.Target): void {
  }

  private addFrameAndParents(frame: SDK.ResourceTreeModel.ResourceTreeFrame): void {
    const parentFrame = frame.parentFrame();
    if (parentFrame && !this.treeElementForFrameId.get(parentFrame.id)) {
      this.addFrameAndParents(parentFrame);
    }
    this.frameAdded(frame);
  }

  private expandFrame(frame: SDK.ResourceTreeModel.ResourceTreeFrame|null): boolean {
    if (!frame) {
      return false;
    }
    let treeElement = this.treeElementForFrameId.get(frame.id);
    if (!treeElement && !this.expandFrame(frame.parentFrame())) {
      return false;
    }
    treeElement = this.treeElementForFrameId.get(frame.id);
    if (!treeElement) {
      return false;
    }
    treeElement.expand();
    return true;
  }

  async revealResource(resource: SDK.Resource.Resource, line?: number, column?: number): Promise<void> {
    if (!this.expandFrame(resource.frame())) {
      return;
    }
    const resourceTreeElement = FrameResourceTreeElement.forResource(resource);
    if (resourceTreeElement) {
      await resourceTreeElement.revealResource(line, column);
    }
  }

  revealAndSelectFrame(frame: SDK.ResourceTreeModel.ResourceTreeFrame): void {
    const frameTreeElement = this.treeElementForFrameId.get(frame.id);
    frameTreeElement?.reveal();
    frameTreeElement?.select();
  }

  private frameAdded(frame: SDK.ResourceTreeModel.ResourceTreeFrame): void {
    if (!SDK.TargetManager.TargetManager.instance().isInScope(frame.resourceTreeModel())) {
      return;
    }
    const parentFrame = frame.parentFrame();
    const parentTreeElement = parentFrame ? this.treeElementForFrameId.get(parentFrame.id) : this.#legacyTreeElement;
    if (parentFrame && !parentTreeElement) {
      return;
    }

    const existingElement = this.treeElementForFrameId.get(frame.id);
    if (existingElement) {
      this.treeElementForFrameId.delete(frame.id);
      const existingTopLevelIndex = this.#topLevelFrameTreeElements.indexOf(existingElement);
      if (existingTopLevelIndex !== -1) {
        this.#topLevelFrameTreeElements.splice(existingTopLevelIndex, 1);
      }
      if (existingElement.parent) {
        existingElement.parent.removeChild(existingElement);
      }
    }

    const frameTreeElement = new FrameTreeElement(this, frame);
    this.treeElementForFrameId.set(frame.id, frameTreeElement);
    const targetId = frame.resourceTreeModel().target().id();
    if (!this.treeElementForTargetId.get(targetId)) {
      this.treeElementForTargetId.set(targetId, frameTreeElement);
    }
    if (parentTreeElement) {
      parentTreeElement.appendChild(frameTreeElement);
    }
    if (!parentFrame) {
      this.#topLevelFrameTreeElements.push(frameTreeElement);
      this.#onFramesChanged?.();
    }

    for (const resource of frame.resources()) {
      this.resourceAdded(resource);
    }
  }

  private frameDetached(frameId: Protocol.Page.FrameId): void {
    const frameTreeElement = this.treeElementForFrameId.get(frameId);
    if (!frameTreeElement) {
      return;
    }

    this.treeElementForFrameId.delete(frameId);
    const topLevelIndex = this.#topLevelFrameTreeElements.indexOf(frameTreeElement);
    if (topLevelIndex !== -1) {
      this.#topLevelFrameTreeElements.splice(topLevelIndex, 1);
      this.#onFramesChanged?.();
    }
    if (frameTreeElement.parent) {
      frameTreeElement.parent.removeChild(frameTreeElement);
    }
  }

  private frameNavigated(frame: SDK.ResourceTreeModel.ResourceTreeFrame): void {
    if (!SDK.TargetManager.TargetManager.instance().isInScope(frame.resourceTreeModel())) {
      return;
    }
    const frameTreeElement = this.treeElementForFrameId.get(frame.id);
    if (frameTreeElement) {
      void frameTreeElement.frameNavigated(frame);
    }
  }

  private resourceAdded(resource: SDK.Resource.Resource): void {
    const frame = resource.frame();
    if (!frame) {
      return;
    }
    if (!SDK.TargetManager.TargetManager.instance().isInScope(frame.resourceTreeModel())) {
      return;
    }
    const frameTreeElement = this.treeElementForFrameId.get(frame.id);
    if (!frameTreeElement) {
      // This is a frame's main resource, it will be retained
      // and re-added by the resource manager;
      return;
    }
    frameTreeElement.appendResource(resource);
  }

  private windowOpened(event: Common.EventTarget.EventTargetEvent<Protocol.Target.TargetInfo>): void {
    const targetInfo = event.data;
    // Events for DevTools windows are ignored because they do not have an openerId
    if (targetInfo.openerId && targetInfo.type === 'page') {
      const frameTreeElement = this.treeElementForFrameId.get(targetInfo.openerId);
      if (frameTreeElement) {
        this.treeElementForTargetId.set(targetInfo.targetId, frameTreeElement);
        frameTreeElement.windowOpened(targetInfo);
      }
    }
  }

  private windowDestroyed(event: Common.EventTarget.EventTargetEvent<Protocol.Target.TargetID>): void {
    const targetId = event.data;
    const frameTreeElement = this.treeElementForTargetId.get(targetId);
    if (frameTreeElement) {
      frameTreeElement.windowDestroyed(targetId);
      this.treeElementForTargetId.delete(targetId);
    }
  }

  private windowChanged(event: Common.EventTarget.EventTargetEvent<Protocol.Target.TargetInfo>): void {
    const targetInfo = event.data;
    // Events for DevTools windows are ignored because they do not have an openerId
    if (targetInfo.openerId && targetInfo.type === 'page') {
      const frameTreeElement = this.treeElementForFrameId.get(targetInfo.openerId);
      if (frameTreeElement) {
        frameTreeElement.windowChanged(targetInfo);
      }
    }
  }

  reset(): void {
    for (const frameTreeElement of this.#topLevelFrameTreeElements) {
      frameTreeElement.parent?.removeChild(frameTreeElement);
    }
    this.#topLevelFrameTreeElements.length = 0;
    this.#legacyTreeElement?.removeChildren();
    this.treeElementForFrameId.clear();
    this.treeElementForTargetId.clear();
    this.#onFramesChanged?.();
  }
}

export class FrameTreeElement extends ApplicationPanelTreeElement {
  private section: ResourcesSection;
  private frame: SDK.ResourceTreeModel.ResourceTreeFrame;
  private readonly categoryElements: Map<string, ExpandableApplicationPanelTreeElement>;
  private readonly treeElementForResource: Map<string, FrameResourceTreeElement>;
  private treeElementForWindow: Map<Protocol.Target.TargetID, FrameWindowTreeElement>;
  private treeElementForWorker: Map<Protocol.Target.TargetID, WorkerTreeElement>;
  private view: FrameDetailsReportView|null;

  constructor(section: ResourcesSection, frame: SDK.ResourceTreeModel.ResourceTreeFrame) {
    super(section.panel, '', false, 'frame');
    this.section = section;
    this.frame = frame;
    this.categoryElements = new Map();
    this.treeElementForResource = new Map();
    this.treeElementForWindow = new Map();
    this.treeElementForWorker = new Map();
    void this.frameNavigated(frame);
    this.view = null;
  }

  getIconTypeForFrame(frame: SDK.ResourceTreeModel.ResourceTreeFrame): 'frame-crossed'|'frame'|'iframe-crossed'|
      'iframe' {
    if (frame.isOutermostFrame()) {
      return frame.unreachableUrl() ? 'frame-crossed' : 'frame';
    }
    return frame.unreachableUrl() ? 'iframe-crossed' : 'iframe';
  }

  async frameNavigated(frame: SDK.ResourceTreeModel.ResourceTreeFrame): Promise<void> {
    const icon = createIcon(this.getIconTypeForFrame(frame), frame.unreachableUrl() ? 'red-icon' : undefined);
    this.setLeadingIcons([icon]);
    this.invalidateChildren();

    if (this.title !== frame.displayName()) {
      this.title = frame.displayName();
      UI.ARIAUtils.setLabel(this.listItemElement, this.title);
      if (this.parent) {
        const parent = this.parent;
        // Insert frame at new position to preserve correct alphabetical order
        parent.removeChild(this);
        parent.appendChild(this);
      }
    }
    this.categoryElements.clear();
    this.treeElementForResource.clear();
    this.treeElementForWorker.clear();

    if (this.selected) {
      this.view = new FrameDetailsReportView();
      this.view.frame = this.frame;
      this.showView(this.view);
    } else {
      this.view = null;
    }

    // Service Workers' parent is always the outermost frame. We need to reconstruct
    // the service worker tree elements after those navigations which allow
    // the service workers to stay alive.
    if (frame.isOutermostFrame()) {
      const targets = SDK.TargetManager.TargetManager.instance().targets();
      for (const target of targets) {
        if (target.type() === SDK.Target.Type.ServiceWorker &&
            SDK.TargetManager.TargetManager.instance().isInScope(target)) {
          const targetId = target.id();
          assertNotMainTarget(targetId);
          const agent = frame.resourceTreeModel().target().targetAgent();
          const targetInfo = (await agent.invoke_getTargetInfo({targetId})).targetInfo;
          this.workerCreated(targetInfo);
        }
      }
    }
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    // This is used to persist over reloads/navigation which frame was selected.
    // A frame's title can change on DevTools refresh, so we resort to using
    // the URL instead (even though it is not guaranteed to be unique).
    if (this.frame.isOutermostFrame()) {
      return 'frame://' as Platform.DevToolsPath.UrlString;
    }
    return 'frame://' + encodeURI(this.frame.url) as Platform.DevToolsPath.UrlString;
  }

  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view = new FrameDetailsReportView();
      this.view.frame = this.frame;
    }
    UI.UIUserMetrics.UIUserMetrics.instance().panelShown('frame-details');
    this.showView(this.view);

    this.listItemElement.classList.remove('hovered');
    SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
    return false;
  }

  set hovered(hovered: boolean) {
    if (hovered) {
      this.listItemElement.classList.add('hovered');
      void this.frame.highlight();
    } else {
      this.listItemElement.classList.remove('hovered');
      SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
    }
  }

  appendResource(resource: SDK.Resource.Resource): void {
    const statusCode = resource.statusCode();
    if (statusCode >= 301 && statusCode <= 303) {
      return;
    }

    const resourceType = resource.resourceType();
    const categoryName = resourceType.name();
    let categoryElement =
        resourceType === Common.ResourceType.resourceTypes.Document ? this : this.categoryElements.get(categoryName);
    if (!categoryElement) {
      categoryElement = new ExpandableApplicationPanelTreeElement(
          this.section.panel, resource.resourceType().category().title(), '', i18nString(UIStrings.resourceDescription),
          categoryName, categoryName === 'Frames');
      this.categoryElements.set(resourceType.name(), categoryElement);
      this.appendChild(categoryElement, FrameTreeElement.presentationOrderCompare);
    }
    const resourceTreeElement = new FrameResourceTreeElement(this.section.panel, resource);
    categoryElement.appendChild(resourceTreeElement, FrameTreeElement.presentationOrderCompare);
    this.treeElementForResource.set(resource.url, resourceTreeElement);
  }

  windowOpened(targetInfo: Protocol.Target.TargetInfo): void {
    const categoryKey = 'opened-windows';
    let categoryElement = this.categoryElements.get(categoryKey);
    if (!categoryElement) {
      categoryElement =
          new ExpandableApplicationPanelTreeElement(this.section.panel, i18nString(UIStrings.openedWindows), '',
                                                    i18nString(UIStrings.openedWindowsDescription), categoryKey);
      this.categoryElements.set(categoryKey, categoryElement);
      this.appendChild(categoryElement, FrameTreeElement.presentationOrderCompare);
    }
    if (!this.treeElementForWindow.get(targetInfo.targetId)) {
      const windowTreeElement = new FrameWindowTreeElement(this.section.panel, targetInfo);
      categoryElement.appendChild(windowTreeElement);
      this.treeElementForWindow.set(targetInfo.targetId, windowTreeElement);
    }
  }

  workerCreated(targetInfo: Protocol.Target.TargetInfo): void {
    const categoryKey = targetInfo.type === 'service_worker' ? 'service-workers' : 'web-workers';
    const categoryName = targetInfo.type === 'service_worker' ? i18n.i18n.lockedString('Service workers') :
                                                                i18nString(UIStrings.webWorkers);
    let categoryElement = this.categoryElements.get(categoryKey);
    if (!categoryElement) {
      categoryElement = new ExpandableApplicationPanelTreeElement(this.section.panel, categoryName, '',
                                                                  i18nString(UIStrings.workerDescription), categoryKey);
      this.categoryElements.set(categoryKey, categoryElement);
      this.appendChild(categoryElement, FrameTreeElement.presentationOrderCompare);
    }
    if (!this.treeElementForWorker.get(targetInfo.targetId)) {
      const workerTreeElement = new WorkerTreeElement(this.section.panel, targetInfo);
      categoryElement.appendChild(workerTreeElement);
      this.treeElementForWorker.set(targetInfo.targetId, workerTreeElement);
    }
  }

  windowChanged(targetInfo: Protocol.Target.TargetInfo): void {
    const windowTreeElement = this.treeElementForWindow.get(targetInfo.targetId);
    if (!windowTreeElement) {
      return;
    }
    if (windowTreeElement.title !== targetInfo.title) {
      windowTreeElement.title = targetInfo.title;
    }
    windowTreeElement.update(targetInfo);
  }

  windowDestroyed(targetId: Protocol.Target.TargetID): void {
    const windowTreeElement = this.treeElementForWindow.get(targetId);
    if (windowTreeElement) {
      windowTreeElement.windowClosed();
    }
  }

  override appendChild(treeElement: UI.TreeOutline.TreeElement,
                       comparator: ((arg0: UI.TreeOutline.TreeElement, arg1: UI.TreeOutline.TreeElement) => number)|
                       undefined = FrameTreeElement.presentationOrderCompare): void {
    super.appendChild(treeElement, comparator);
  }

  /**
   * Order elements by type (first frames, then resources, last Document resources)
   * and then each of these groups in the alphabetical order.
   */
  private static presentationOrderCompare(treeElement1: UI.TreeOutline.TreeElement,
                                          treeElement2: UI.TreeOutline.TreeElement): number {
    function typeWeight(treeElement: UI.TreeOutline.TreeElement): number {
      if (treeElement instanceof ExpandableApplicationPanelTreeElement) {
        return 2;
      }
      if (treeElement instanceof FrameTreeElement) {
        return 1;
      }
      return 3;
    }

    const typeWeight1 = typeWeight(treeElement1);
    const typeWeight2 = typeWeight(treeElement2);
    return typeWeight1 - typeWeight2 || treeElement1.titleAsText().localeCompare(treeElement2.titleAsText());
  }
}

const resourceToFrameResourceTreeElement = new WeakMap<SDK.Resource.Resource, FrameResourceTreeElement>();

export class FrameResourceTreeElement extends ApplicationPanelTreeElement {
  private readonly panel: ResourcesPanel;
  private resource: SDK.Resource.Resource;
  private previewPromise: Promise<UI.Widget.AnyWidget>|null;

  constructor(storagePanel: ResourcesPanel, resource: SDK.Resource.Resource) {
    super(storagePanel, resource.isGenerated ? i18nString(UIStrings.documentNotAvailable) : resource.displayName, false,
          'frame-resource');
    this.panel = storagePanel;
    this.resource = resource;
    this.previewPromise = null;
    this.tooltip = resource.url;
    resourceToFrameResourceTreeElement.set(this.resource, this);

    const icon =
        createIcon('document', `navigator-file-tree-item navigator-${resource.resourceType().name()}-tree-item`);
    this.setLeadingIcons([icon]);
  }

  static forResource(resource: SDK.Resource.Resource): FrameResourceTreeElement|undefined {
    return resourceToFrameResourceTreeElement.get(resource);
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    return this.resource.url;
  }

  private preparePreview(): Promise<UI.Widget.AnyWidget> {
    if (this.previewPromise) {
      return this.previewPromise;
    }
    const viewPromise = PanelsCommon.PreviewFactory.PreviewFactory.createPreview(this.resource, this.resource.mimeType);
    this.previewPromise = viewPromise.then(view => view ?? new UI.EmptyWidget.EmptyWidget('', this.resource.url));
    return this.previewPromise;
  }

  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    if (this.resource.isGenerated) {
      this.panel.showCategoryView('', i18nString(UIStrings.documentNotAvailable),
                                  i18nString(UIStrings.theContentOfThisDocumentHasBeen), null);
    } else {
      void this.panel.scheduleShowView(this.preparePreview());
    }
    UI.UIUserMetrics.UIUserMetrics.instance().panelShown('frame-resource');
    return false;
  }

  override ondblclick(_event: Event): boolean {
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.openInNewTab(this.resource.url,
                                                                          this.resource.frameId ?? undefined);
    return false;
  }

  override onattach(): void {
    super.onattach();
    this.listItemElement.draggable = true;
    this.listItemElement.addEventListener('dragstart', this.ondragstart.bind(this), false);
    this.listItemElement.addEventListener('contextmenu', this.handleContextMenuEvent.bind(this), true);
  }

  private ondragstart(event: DragEvent): boolean {
    if (!event.dataTransfer) {
      return false;
    }
    event.dataTransfer.setData('text/plain', this.resource.content || '');
    event.dataTransfer.effectAllowed = 'copy';
    return true;
  }

  private handleContextMenuEvent(event: MouseEvent): void {
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    contextMenu.appendApplicableItems(this.resource);
    void contextMenu.show();
  }

  async revealResource(lineNumber?: number, columnNumber?: number): Promise<void> {
    this.revealAndSelect(true);
    const view = await this.panel.scheduleShowView(this.preparePreview());
    if (!(view instanceof SourceFrame.ResourceSourceFrame.ResourceSourceFrame) || typeof lineNumber !== 'number') {
      return;
    }
    view.revealPosition({lineNumber, columnNumber}, true);
  }
}

class FrameWindowTreeElement extends ApplicationPanelTreeElement {
  private targetInfo: Protocol.Target.TargetInfo;
  private isWindowClosed: boolean;
  private view: OpenedWindowDetailsView|null;

  constructor(storagePanel: ResourcesPanel, targetInfo: Protocol.Target.TargetInfo) {
    super(storagePanel, targetInfo.title || i18nString(UIStrings.windowWithoutTitle), false, 'window');
    this.targetInfo = targetInfo;
    this.isWindowClosed = false;
    this.view = null;
    this.updateIcon(targetInfo.canAccessOpener);
  }

  updateIcon(canAccessOpener: boolean): void {
    const iconType = canAccessOpener ? 'popup' : 'frame';
    const icon = createIcon(iconType);
    this.setLeadingIcons([icon]);
  }

  update(targetInfo: Protocol.Target.TargetInfo): void {
    if (targetInfo.canAccessOpener !== this.targetInfo.canAccessOpener) {
      this.updateIcon(targetInfo.canAccessOpener);
    }
    this.targetInfo = targetInfo;
    if (this.view) {
      this.view.setTargetInfo(targetInfo);
    }
  }

  windowClosed(): void {
    this.listItemElement.classList.add('window-closed');
    this.isWindowClosed = true;
    if (this.view) {
      this.view.setIsWindowClosed(true);
    }
  }

  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view = new OpenedWindowDetailsView(this.targetInfo, this.isWindowClosed);
    } else {
      this.view.requestUpdate();
    }
    this.showView(this.view);
    UI.UIUserMetrics.UIUserMetrics.instance().panelShown('frame-window');
    return false;
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    return this.targetInfo.url as Platform.DevToolsPath.UrlString;
  }
}

class WorkerTreeElement extends ApplicationPanelTreeElement {
  private targetInfo: Protocol.Target.TargetInfo;
  private view: WorkerDetailsView|null;

  constructor(storagePanel: ResourcesPanel, targetInfo: Protocol.Target.TargetInfo) {
    super(storagePanel, targetInfo.title || targetInfo.url || i18nString(UIStrings.worker), false, 'worker');
    this.targetInfo = targetInfo;
    this.view = null;
    const icon = createIcon('gears', 'navigator-file-tree-item');
    this.setLeadingIcons([icon]);
  }

  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view = new WorkerDetailsView(this.targetInfo);
    } else {
      this.view.requestUpdate();
    }
    this.showView(this.view);
    UI.UIUserMetrics.UIUserMetrics.instance().panelShown('frame-worker');
    return false;
  }

  override get itemURL(): Platform.DevToolsPath.UrlString {
    return this.targetInfo.url as Platform.DevToolsPath.UrlString;
  }
}
