// Copyright 2011 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type {Chrome} from '../../../extension-api/ExtensionAPI.js';
import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as _ProtocolClient from '../../core/protocol_client/protocol_client.js';  // eslint-disable-line @typescript-eslint/no-unused-vars
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import type * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Extensions from '../../models/extensions/extensions.js';
import * as HAR from '../../models/har/har.js';
import * as Logs from '../../models/logs/logs.js';
import * as Persistence from '../../models/persistence/persistence.js';
import * as Workspace from '../../models/workspace/workspace.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as ThemeSupport from '../../ui/legacy/theme_support/theme_support.js';
import {Directives, html, render} from '../../ui/lit/lit.js';

import {ExtensionButton, ExtensionPanel, ExtensionSidebarPane} from './ExtensionPanel.js';

const {ifDefined, repeat} = Directives;

const extensionOrigins = new WeakMap<MessagePort, Platform.DevToolsPath.UrlString>();

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/naming-convention
    DevToolsAPI?: {getInspectedTabId?(): string|undefined, getOriginsForbiddenForExtensions?(): string[]};
  }
}

let extensionServerInstance: ExtensionServer|null;

function parseCanonicalURL(url: Platform.DevToolsPath.UrlString): URL|null {
  try {
    let parsedURL = new URL(url);
    while (parsedURL.protocol === 'blob:' || parsedURL.protocol === 'filesystem:') {
      parsedURL = new URL(parsedURL.href.slice(parsedURL.protocol.length));
    }
    return parsedURL;
  } catch {
    return null;
  }
}

export class HostsPolicy {
  static create(policy?: Host.InspectorFrontendHostAPI.ExtensionHostsPolicy): HostsPolicy|null {
    const runtimeAllowedHosts = [];
    const runtimeBlockedHosts = [];
    if (policy) {
      for (const pattern of policy.runtimeAllowedHosts) {
        const parsedPattern = Extensions.HostUrlPattern.HostUrlPattern.parse(pattern);
        if (!parsedPattern) {
          return null;
        }
        runtimeAllowedHosts.push(parsedPattern);
      }
      for (const pattern of policy.runtimeBlockedHosts) {
        const parsedPattern = Extensions.HostUrlPattern.HostUrlPattern.parse(pattern);
        if (!parsedPattern) {
          return null;
        }
        runtimeBlockedHosts.push(parsedPattern);
      }
    }
    return new HostsPolicy(runtimeAllowedHosts, runtimeBlockedHosts);
  }
  private constructor(
      readonly runtimeAllowedHosts: Extensions.HostUrlPattern.HostUrlPattern[],
      readonly runtimeBlockedHosts: Extensions.HostUrlPattern.HostUrlPattern[]) {
  }

  isAllowedOnURL(inspectedURL?: Platform.DevToolsPath.UrlString): boolean {
    if (!inspectedURL) {
      // If there aren't any blocked hosts retain the old behavior and don't worry about the inspectedURL
      return this.runtimeBlockedHosts.length === 0;
    }
    if (this.runtimeBlockedHosts.some(pattern => pattern.matchesUrl(inspectedURL)) &&
        !this.runtimeAllowedHosts.some(pattern => pattern.matchesUrl(inspectedURL))) {
      return false;
    }
    return true;
  }
}

class RegisteredExtension {
  constructor(readonly origin: string, readonly name: string, readonly hostsPolicy: HostsPolicy,
              readonly allowFileAccess: boolean) {
  }

  isAllowedOnTarget(inspectedURL?: Platform.DevToolsPath.UrlString): boolean {
    if (!inspectedURL) {
      inspectedURL = SDK.TargetManager.TargetManager.instance().primaryPageTarget()?.inspectedURL();
    }

    if (!inspectedURL) {
      return false;
    }

    const parsedURL = parseCanonicalURL(inspectedURL);
    if (!parsedURL) {
      return false;
    }
    inspectedURL = parsedURL.href as Platform.DevToolsPath.UrlString;

    if (parsedURL.protocol === 'chrome-extension:') {
      if (parsedURL.origin !== this.origin) {
        if (!Root.Runtime.hostConfig.extensionsOnChromeUrls?.enabled) {
          return false;
        }
      }
    }

    if (!ExtensionServer.canInspectURL(inspectedURL)) {
      return false;
    }

    if (!this.hostsPolicy.isAllowedOnURL(inspectedURL)) {
      return false;
    }

    if (!this.allowFileAccess) {
      return parsedURL.protocol !== 'file:';
    }

    return true;
  }
}

export class RevealableNetworkRequestFilter {
  constructor(readonly filter: string|undefined) {
  }
}

export interface ExtensionFrameDescriptor {
  key: number;
  startPage: string;
  name?: string;
}

export interface ViewInput {
  frames: readonly ExtensionFrameDescriptor[];
}

export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;

export const DEFAULT_VIEW: View = (input, _output, target) => {
  // clang-format off
  render(html`
    ${repeat(input.frames, frame => frame.key, frame => html`
      <iframe
        src=${frame.startPage}
        data-devtools-extension=${ifDefined(frame.name)}
        style="display: none;"></iframe>
    `)}
  `, target, {container: {attributes: {style: 'display: contents'}}});
  // clang-format on
};

export class ExtensionFramesWidget extends UI.Widget.Widget {
  readonly #view: View;
  readonly #frames: ExtensionFrameDescriptor[] = [];
  #nextKey = 0;

  constructor(element?: HTMLElement, view: View = DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }

  addFrame({startPage, name}: Host.InspectorFrontendHostAPI.ExtensionDescriptor): void {
    this.#frames.push({key: this.#nextKey++, startPage, name});
    this.requestUpdate();
  }

  clear(): void {
    this.#frames.length = 0;
    this.#nextKey = 0;
    this.requestUpdate();
  }

  override wasShown(): void {
    super.wasShown();
    if (this.#frames.length > 0) {
      this.requestUpdate();
    }
  }

  override performUpdate(): void {
    this.#view({frames: [...this.#frames]}, undefined, this.contentElement);
  }
}

export class ExtensionServer extends Common.ObjectWrapper.ObjectWrapper<EventTypes> {
  private readonly clientObjects: Map<string, unknown>;
  private readonly handlers:
      Map<string,
          (message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort) => unknown>;
  private readonly subscribers: Map<string, Set<MessagePort>>;
  private readonly subscriptionStartHandlers: Map<string, () => unknown>;
  private readonly subscriptionStopHandlers: Map<string, () => unknown>;
  private readonly extraHeaders: Map<string, Map<string, unknown>>;
  private requests: Map<number, TextUtils.ContentProvider.ContentProvider>;
  private readonly requestIds: Map<TextUtils.ContentProvider.ContentProvider, number>;
  private lastRequestId: number;
  private registeredExtensions: Map<string, RegisteredExtension>;
  private status: ExtensionStatus;
  readonly #sidebarPanes: ExtensionSidebarPane[];
  private extensionsEnabled: boolean;
  private inspectedTabId?: string;
  private readonly extensionAPITestHook?: (server: unknown, api: unknown) => unknown;
  private themeChangeHandlers = new Map<string, MessagePort>();
  private readonly recorderViewPortMap: Map<string, MessagePort>;
  readonly #pendingExtensions: Host.InspectorFrontendHostAPI.ExtensionDescriptor[] = [];
  // Origin of the extension that currently owns the extension-set user agent
  // override in MultitargetNetworkManager, if any.
  private userAgentOverrideOwner: Platform.DevToolsPath.UrlString|null = null;
  readonly #framesWidget: ExtensionFramesWidget;

  private constructor(framesWidget: ExtensionFramesWidget = new ExtensionFramesWidget()) {
    super();
    this.#framesWidget = framesWidget;
    this.clientObjects = new Map();
    this.handlers = new Map();
    this.subscribers = new Map();
    this.recorderViewPortMap = new Map();
    this.subscriptionStartHandlers = new Map();
    this.subscriptionStopHandlers = new Map();
    this.extraHeaders = new Map();
    this.requests = new Map();
    this.requestIds = new Map();
    this.lastRequestId = 0;
    this.registeredExtensions = new Map();
    this.status = new ExtensionStatus();
    this.#sidebarPanes = [];
    // TODO(caseq): properly unload extensions when we disable them.
    this.extensionsEnabled = true;

    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.AddRequestHeaders, this.onAddRequestHeaders.bind(this));
    this.registerHandler(Extensions.ExtensionAPI.PrivateAPI.Commands.CreatePanel, this.onCreatePanel.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.CreateSidebarPane, this.onCreateSidebarPane.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.CreateToolbarButton, this.onCreateToolbarButton.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.EvaluateOnInspectedPage, this.onEvaluateOnInspectedPage.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent, this.onForwardKeyboardEvent.bind(this));
    this.registerHandler(Extensions.ExtensionAPI.PrivateAPI.Commands.GetHAR, this.onGetHAR.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.GetPageResources, this.onGetPageResources.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.GetRequestContent, this.onGetRequestContent.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.GetResourceContent, this.onGetResourceContent.bind(this));
    this.registerHandler(Extensions.ExtensionAPI.PrivateAPI.Commands.Reload, this.onReload.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.SetOpenResourceHandler, this.onSetOpenResourceHandler.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.SetThemeChangeHandler, this.onSetThemeChangeHandler.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.SetResourceContent, this.onSetResourceContent.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.AttachSourceMapToResource,
        this.onAttachSourceMapToResource.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.SetSidebarHeight, this.onSetSidebarHeight.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.SetSidebarContent, this.onSetSidebarContent.bind(this));
    this.registerHandler(Extensions.ExtensionAPI.PrivateAPI.Commands.SetSidebarPage, this.onSetSidebarPage.bind(this));
    this.registerHandler(Extensions.ExtensionAPI.PrivateAPI.Commands.ShowPanel, this.onShowPanel.bind(this));
    this.registerHandler(Extensions.ExtensionAPI.PrivateAPI.Commands.Subscribe, this.onSubscribe.bind(this));
    this.registerHandler(Extensions.ExtensionAPI.PrivateAPI.Commands.OpenResource, this.onOpenResource.bind(this));
    this.registerHandler(Extensions.ExtensionAPI.PrivateAPI.Commands.Unsubscribe, this.onUnsubscribe.bind(this));
    this.registerHandler(Extensions.ExtensionAPI.PrivateAPI.Commands.UpdateButton, this.onUpdateButton.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.RegisterLanguageExtensionPlugin,
        this.registerLanguageExtensionEndpoint.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.GetWasmLinearMemory, this.onGetWasmLinearMemory.bind(this));
    this.registerHandler(Extensions.ExtensionAPI.PrivateAPI.Commands.GetWasmGlobal, this.onGetWasmGlobal.bind(this));
    this.registerHandler(Extensions.ExtensionAPI.PrivateAPI.Commands.GetWasmLocal, this.onGetWasmLocal.bind(this));
    this.registerHandler(Extensions.ExtensionAPI.PrivateAPI.Commands.GetWasmOp, this.onGetWasmOp.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.RegisterRecorderExtensionPlugin,
        this.registerRecorderExtensionEndpoint.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.ReportResourceLoad, this.onReportResourceLoad.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.SetFunctionRangesForScript,
        this.onSetFunctionRangesForScript.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.CreateRecorderView, this.onCreateRecorderView.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.ShowRecorderView, this.onShowRecorderView.bind(this));
    this.registerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Commands.ShowNetworkPanel, this.onShowNetworkPanel.bind(this));
    window.addEventListener('message', this.onWindowMessage, false);  // Only for main window.

    const existingTabId = window.DevToolsAPI?.getInspectedTabId?.();

    if (existingTabId) {
      this.setInspectedTabId({data: existingTabId});
    }
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.addEventListener(
        Host.InspectorFrontendHostAPI.Events.SetInspectedTabId, this.setInspectedTabId, this);

    this.initExtensions();

    ThemeSupport.ThemeSupport.instance().addEventListener(ThemeSupport.ThemeChangeEvent.eventName, this.#onThemeChange);
  }

  get isEnabledForTest(): boolean {
    return this.extensionsEnabled;
  }

  framesWidget(): ExtensionFramesWidget {
    return this.#framesWidget;
  }

  dispose(): void {
    this.#framesWidget.clear();
    this.#framesWidget.detach();

    ThemeSupport.ThemeSupport.instance().removeEventListener(
        ThemeSupport.ThemeChangeEvent.eventName, this.#onThemeChange);

    // Set up by this.initExtensions in the constructor.
    SDK.TargetManager.TargetManager.instance().removeEventListener(
        SDK.TargetManager.Events.INSPECTED_URL_CHANGED, this.inspectedURLChanged, this);
    SDK.NetworkManager.MultitargetNetworkManager.instance().removeEventListener(
        SDK.NetworkManager.MultitargetNetworkManager.Events.USER_AGENT_CHANGED, this.#onUserAgentChanged, this);

    Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.removeEventListener(
        Host.InspectorFrontendHostAPI.Events.SetInspectedTabId, this.setInspectedTabId, this);

    window.removeEventListener('message', this.onWindowMessage, false);
  }

  #onUserAgentChanged = (): void => {
    this.userAgentOverrideOwner = null;
  };

  #onThemeChange = (): void => {
    const themeName = ThemeSupport.ThemeSupport.instance().themeName();
    for (const port of this.themeChangeHandlers.values()) {
      port.postMessage({command: Extensions.ExtensionAPI.PrivateAPI.Events.ThemeChange, themeName});
    }
  };

  static instance(opts: {
    forceNew: boolean|null,
    framesWidget?: ExtensionFramesWidget,
  } = {forceNew: null}): ExtensionServer {
    const {forceNew, framesWidget} = opts;
    if (!extensionServerInstance || forceNew) {
      extensionServerInstance?.dispose();
      extensionServerInstance = new ExtensionServer(framesWidget);
    }

    return extensionServerInstance;
  }

  static removeInstance(): void {
    extensionServerInstance?.dispose();
    extensionServerInstance = null;
  }

  initializeExtensions(): void {
    // Defer initialization until DevTools is fully loaded.
    if (this.inspectedTabId !== null) {
      Host.InspectorFrontendHost.InspectorFrontendHostInstance.setAddExtensionCallback(this.addExtension.bind(this));
    }
  }

  hasExtensions(): boolean {
    return Boolean(this.registeredExtensions.size);
  }

  notifySearchAction(panelId: string, action: string, searchString?: string): void {
    this.postNotification(Extensions.ExtensionAPI.PrivateAPI.Events.PanelSearch + panelId, [action, searchString]);
  }

  notifyViewShown(identifier: string, frameIndex?: number): void {
    this.postNotification(Extensions.ExtensionAPI.PrivateAPI.Events.ViewShown + identifier, [frameIndex]);
  }

  notifyViewHidden(identifier: string): void {
    this.postNotification(Extensions.ExtensionAPI.PrivateAPI.Events.ViewHidden + identifier, []);
  }

  notifyButtonClicked(identifier: string): void {
    this.postNotification(Extensions.ExtensionAPI.PrivateAPI.Events.ButtonClicked + identifier, []);
  }

  profilingStarted(): void {
    this.postNotification(Extensions.ExtensionAPI.PrivateAPI.Events.ProfilingStarted, []);
  }

  profilingStopped(): void {
    this.postNotification(Extensions.ExtensionAPI.PrivateAPI.Events.ProfilingStopped, []);
  }

  private registerLanguageExtensionEndpoint(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage,
                                            sharedPort: MessagePort): Record {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.RegisterLanguageExtensionPlugin) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.RegisterLanguageExtensionPlugin}`);
    }
    const {pluginManager} = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
    // eslint-disable-next-line @typescript-eslint/naming-convention
    const {pluginName, port, supportedScriptTypes: {language, symbol_types}} = message;
    const symbolTypesArray =
        (Array.isArray(symbol_types) && symbol_types.every(e => typeof e === 'string') ? symbol_types : []);
    const extensionOrigin = this.getExtensionOrigin(sharedPort);
    const registration = this.registeredExtensions.get(extensionOrigin);
    if (!registration) {
      throw new Error('Received a message from an unregistered extension');
    }
    const endpoint = new Extensions.LanguageExtensionEndpoint.LanguageExtensionEndpoint(
        extensionOrigin, pluginName, {language, symbol_types: symbolTypesArray}, port, pluginManager, {
          allowFileAccess: registration.allowFileAccess,
          canInspectScript: script =>
              this.extensionEnabled(sharedPort) && this.extensionAllowedOnScript(script, registration),
        });
    pluginManager.addPlugin(endpoint);
    return this.status.OK();
  }

  private async loadWasmValue<T>(expectValue: boolean, convert: (result: Protocol.Runtime.RemoteObject) => Record | T,
                                 expression: string, stopId: unknown, port: MessagePort): Promise<Record|T> {
    const {pluginManager} = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
    const callFrame = pluginManager.callFrameForStopId(stopId as Bindings.DebuggerLanguagePlugins.StopId);
    if (!callFrame) {
      return this.status.E_BADARG('stopId', 'Unknown stop id');
    }
    if (!this.extensionAllowedOnScript(callFrame.script, port)) {
      return this.status.E_FAILED('Permission denied');
    }
    const result = await callFrame.debuggerModel.agent.invoke_evaluateOnCallFrame({
      callFrameId: callFrame.id,
      expression,
      silent: true,
      returnByValue: !expectValue,
      generatePreview: expectValue,
      throwOnSideEffect: true,
    });

    if (!result.exceptionDetails && !result.getError()) {
      return convert(result.result);
    }

    return this.status.E_FAILED('Failed');
  }

  private async onGetWasmLinearMemory(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage,
                                      port: MessagePort): Promise<Record|number[]> {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.GetWasmLinearMemory) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.GetWasmLinearMemory}`);
    }
    return await this.loadWasmValue<number[]>(
        false, result => result.value,
        `[].slice.call(new Uint8Array(memories[0].buffer, ${Number(message.offset)}, ${Number(message.length)}))`,
        message.stopId, port);
  }

  private convertWasmValue(valueClass: 'local'|'global'|'operand', index: number):
      (obj: Protocol.Runtime.RemoteObject) => Chrome.DevTools.WasmValue | undefined | Record {
    return obj => {
      if (obj.type === 'undefined') {
        return;
      }
      if (obj.type !== 'object' || obj.subtype !== 'wasmvalue') {
        return this.status.E_FAILED('Bad object type');
      }
      const type = obj?.description;
      const value: string = obj.preview?.properties?.find(o => o.name === 'value')?.value ?? '';
      switch (type) {
        case 'i32':
        case 'f32':
        case 'f64':
          return {type, value: Number(value)};
        case 'i64':
          return {type, value: BigInt(value.replace(/n$/, ''))};
        case 'v128':
          return {type, value};
        default:
          return {type: 'reftype', valueClass, index};
      }
    };
  }

  private async onGetWasmGlobal(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage,
                                port: MessagePort): Promise<Record|Chrome.DevTools.WasmValue> {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.GetWasmGlobal) {
      return this.status.E_BADARG('command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.GetWasmGlobal}`);
    }
    const global = Number(message.global);
    const result = await this.loadWasmValue<Chrome.DevTools.WasmValue|undefined>(
        true, this.convertWasmValue('global', global), `globals[${global}]`, message.stopId, port);
    return result ?? this.status.E_BADARG('global', `No global with index ${global}`);
  }

  private async onGetWasmLocal(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage,
                               port: MessagePort): Promise<Record|Chrome.DevTools.WasmValue> {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.GetWasmLocal) {
      return this.status.E_BADARG('command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.GetWasmLocal}`);
    }
    const local = Number(message.local);
    const result = await this.loadWasmValue<Chrome.DevTools.WasmValue|undefined>(
        true, this.convertWasmValue('local', local), `locals[${local}]`, message.stopId, port);
    return result ?? this.status.E_BADARG('local', `No local with index ${local}`);
  }

  private async onGetWasmOp(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage,
                            port: MessagePort): Promise<Record|Chrome.DevTools.WasmValue> {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.GetWasmOp) {
      return this.status.E_BADARG('command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.GetWasmOp}`);
    }
    const op = Number(message.op);
    const result = await this.loadWasmValue<Chrome.DevTools.WasmValue|undefined>(
        true, this.convertWasmValue('operand', op), `stack[${op}]`, message.stopId, port);
    return result ?? this.status.E_BADARG('op', `No operand with index ${op}`);
  }

  private registerRecorderExtensionEndpoint(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage,
                                            sharedPort: MessagePort): Record {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.RegisterRecorderExtensionPlugin) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.RegisterRecorderExtensionPlugin}`);
    }
    if (!this.checkBlockedHosts(sharedPort)) {
      return this.status.E_FAILED('Permission denied');
    }
    const extensionOrigin = this.getExtensionOrigin(sharedPort);
    const {pluginName, mediaType, port, capabilities} = message;
    const recorderPluginManager = Extensions.RecorderPluginManager.RecorderPluginManager.instance();
    recorderPluginManager.addPlugin(new Extensions.RecorderExtensionEndpoint.RecorderExtensionEndpoint(
        pluginName, port, capabilities, extensionOrigin, recorderPluginManager, mediaType));
    return this.status.OK();
  }

  private onReportResourceLoad(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage): Record {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.ReportResourceLoad) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.ReportResourceLoad}`);
    }
    const {resourceUrl, extensionId, status} = message;
    const url = resourceUrl as Platform.DevToolsPath.UrlString;
    const initiator: SDK.PageResourceLoader.ExtensionInitiator =
        {target: null, frameId: null, initiatorUrl: extensionId as Platform.DevToolsPath.UrlString, extensionId};

    const pageResource: SDK.PageResourceLoader.PageResource = {
      url,
      initiator,
      errorMessage: status.errorMessage,
      success: status.success ?? null,
      size: status.size ?? null,
      duration: null,
    };
    SDK.PageResourceLoader.PageResourceLoader.instance().resourceLoadedThroughExtension(pageResource);
    return this.status.OK();
  }

  private onSetFunctionRangesForScript(
      message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort): Record {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.SetFunctionRangesForScript) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.SetFunctionRangesForScript}`);
    }
    const {scriptUrl, ranges} = message;
    if (!scriptUrl || !ranges?.length) {
      return this.status.E_BADARG('command', 'expected valid scriptUrl and non-empty NamedFunctionRanges');
    }
    const resource = this.lookupAllowedUISourceCode(scriptUrl as Platform.DevToolsPath.UrlString, port);
    if ('error' in resource) {
      return resource.error;
    }
    const {uiSourceCode} = resource;
    if (!uiSourceCode.contentType().isScript() || !uiSourceCode.contentType().isFromSourceMap()) {
      return this.status.E_BADARG('command', `expected a source map script resource for url: ${scriptUrl}`);
    }
    try {
      Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().setFunctionRanges(uiSourceCode, ranges);
    } catch (e) {
      return this.status.E_FAILED(e);
    }
    return this.status.OK();
  }

  private onShowRecorderView(
      message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort): Record|undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.ShowRecorderView) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.ShowRecorderView}`);
    }
    if (this.recorderViewPortMap.get(message.id) !== port) {
      return this.status.E_FAILED('Permission denied');
    }
    Extensions.RecorderPluginManager.RecorderPluginManager.instance().showView(message.id);
    return undefined;
  }

  private onShowNetworkPanel(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage): Record
      |undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.ShowNetworkPanel) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.ShowNetworkPanel}`);
    }
    void Common.Revealer.reveal(new RevealableNetworkRequestFilter(message.filter));
    return this.status.OK();
  }

  private onCreateRecorderView(
      message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort): Record {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.CreateRecorderView) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.CreateRecorderView}`);
    }
    const id = message.id;
    // The ids are generated on the client API side and must be unique, so the check below
    // shouldn't be hit unless someone is bypassing the API.
    if (this.clientObjects.has(id)) {
      return this.status.E_EXISTS(id);
    }

    if (!this.checkBlockedHosts(port)) {
      return this.status.E_FAILED('Permission denied');
    }
    const extensionOrigin = this.getExtensionOrigin(port);
    const pagePath = ExtensionServer.expandResourcePath(extensionOrigin, message.pagePath);
    if (pagePath === undefined) {
      return this.status.E_BADARG('pagePath', 'Resources paths cannot point to non-extension resources');
    }
    const onShown = (): void => this.notifyViewShown(id);
    const onHidden = (): void => this.notifyViewHidden(id);
    Extensions.RecorderPluginManager.RecorderPluginManager.instance().registerView({
      id,
      pagePath,
      title: message.title,
      onShown,
      onHidden,
      extensionOrigin,
    });
    this.recorderViewPortMap.set(id, port);
    return this.status.OK();
  }

  private inspectedURLChanged(event: Common.EventTarget.EventTargetEvent<SDK.Target.Target>): void {
    if (!ExtensionServer.canInspectURL(event.data.inspectedURL())) {
      this.disableExtensions();
      return;
    }
    if (event.data !== SDK.TargetManager.TargetManager.instance().primaryPageTarget()) {
      return;
    }
    this.requests = new Map();
    this.clearExtensionHeaders(event.data.inspectedURL());
    this.clearExtensionUserAgentOverride(event.data.inspectedURL());
    this.enableExtensions();
    const url = event.data.inspectedURL();
    this.postNotification(Extensions.ExtensionAPI.PrivateAPI.Events.InspectedURLChanged, [url]);
    const extensions = this.#pendingExtensions.splice(0);
    extensions.forEach(e => this.addExtension(e));
  }

  hasSubscribers(type: string): boolean {
    return this.subscribers.has(type);
  }

  private postNotification(type: string, args: unknown[], filter?: (extension: RegisteredExtension) => boolean,
                           argsForExtension?: (extension: RegisteredExtension) => unknown[]): void {
    if (!this.extensionsEnabled) {
      return;
    }
    const subscribers = this.subscribers.get(type);
    if (!subscribers) {
      return;
    }
    for (const subscriber of subscribers) {
      if (!this.extensionEnabled(subscriber)) {
        continue;
      }
      let extension: RegisteredExtension|undefined;
      if (filter || argsForExtension) {
        const origin = extensionOrigins.get(subscriber);
        extension = origin && this.registeredExtensions.get(origin);
        if (!extension || (filter && !filter(extension))) {
          continue;
        }
      }
      const message = {
        command: 'notify-' + type,
        arguments: extension && argsForExtension ? argsForExtension(extension) : args,
      };
      subscriber.postMessage(message);
    }
  }

  private onSubscribe(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort):
      Record|undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.Subscribe) {
      return this.status.E_BADARG('command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.Subscribe}`);
    }
    const subscribers = this.subscribers.get(message.type);
    if (subscribers) {
      subscribers.add(port);
    } else {
      this.subscribers.set(message.type, new Set([port]));
      const handler = this.subscriptionStartHandlers.get(message.type);
      if (handler) {
        handler();
      }
    }
    return undefined;
  }

  private onUnsubscribe(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort):
      Record|undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.Unsubscribe) {
      return this.status.E_BADARG('command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.Unsubscribe}`);
    }
    const subscribers = this.subscribers.get(message.type);
    if (!subscribers) {
      return;
    }
    subscribers.delete(port);
    if (!subscribers.size) {
      this.subscribers.delete(message.type);
      const handler = this.subscriptionStopHandlers.get(message.type);
      if (handler) {
        handler();
      }
    }
    return undefined;
  }

  private onAddRequestHeaders(
      message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort): Record|undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.AddRequestHeaders) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.AddRequestHeaders}`);
    }
    // Refuse the request if the extension has any runtime_blocked_hosts policy entries.
    // MultitargetNetworkManager fans out setExtraHTTPHeaders to every attached network
    // agent (including OOPIF/subframe targets), so there is no safe per-target URL check
    // here. Blocking the call when blocked hosts exist is the minimal safe mitigation.
    if (!this.checkBlockedHosts(port)) {
      return this.status.E_FAILED('Permission denied');
    }
    // Use the authenticated port origin instead of the caller-supplied extensionId to
    // prevent one extension from manipulating another extension's header set.
    const id = this.getExtensionOrigin(port);
    let extensionHeaders = this.extraHeaders.get(id);
    if (!extensionHeaders) {
      extensionHeaders = new Map();
      this.extraHeaders.set(id, extensionHeaders);
    }
    for (const name in message.headers) {
      extensionHeaders.set(name, message.headers[name]);
    }
    this.syncExtraHeaders();
    return undefined;
  }

  private getExtensionOrigin(port: MessagePort): Platform.DevToolsPath.UrlString {
    const origin = extensionOrigins.get(port);
    if (!origin) {
      throw new Error('Received a message from an unregistered extension');
    }
    return origin;
  }

  static extensionIdFromOrigin(extensionOrigin: Platform.DevToolsPath.UrlString): string {
    const url = Common.ParsedURL.ParsedURL.fromString(extensionOrigin);
    if (url?.scheme === 'chrome-extension' && url.host) {
      return url.host;
    }
    // Fallback for tests and extensions with malformed or sandboxed origins
    const sanitized = Platform.StringUtilities.sanitizeIdentifier(extensionOrigin);
    return sanitized || 'unknown';
  }

  private getExtensionId(port: MessagePort): string {
    return ExtensionServer.extensionIdFromOrigin(this.getExtensionOrigin(port));
  }

  private onCreatePanel(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort):
      Record {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.CreatePanel) {
      return this.status.E_BADARG('command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.CreatePanel}`);
    }
    const id = message.id;
    // The ids are generated on the client API side and must be unique, so the check below
    // shouldn't be hit unless someone is bypassing the API.
    if (this.clientObjects.has(id) || UI.InspectorView.InspectorView.instance().hasPanel(id)) {
      return this.status.E_EXISTS(id);
    }

    const page = ExtensionServer.expandResourcePath(this.getExtensionOrigin(port), message.page);
    if (page === undefined) {
      return this.status.E_BADARG('page', 'Resources paths cannot point to non-extension resources');
    }
    let persistentId = this.getExtensionOrigin(port) + message.title;
    persistentId = persistentId.replace(/\s|:\d+/g, '');
    const panelView = new ExtensionServerPanelView(
        persistentId, i18n.i18n.lockedString(message.title), new ExtensionPanel(this, persistentId, id, page));
    this.clientObjects.set(id, panelView);
    UI.InspectorView.InspectorView.instance().addPanel(panelView);
    return this.status.OK();
  }

  private onShowPanel(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage): Record|undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.ShowPanel) {
      return this.status.E_BADARG('command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.ShowPanel}`);
    }

    let panelViewId = message.id;
    const panelView = this.clientObjects.get(message.id);
    if (panelView && panelView instanceof ExtensionServerPanelView) {
      panelViewId = panelView.viewId();
    }
    void UI.InspectorView.InspectorView.instance().showPanel(panelViewId);
    return undefined;
  }

  private onCreateToolbarButton(
      message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort): Record {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.CreateToolbarButton) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.CreateToolbarButton}`);
    }
    const panelView = this.clientObjects.get(message.panel);
    if (!panelView || !(panelView instanceof ExtensionServerPanelView)) {
      return this.status.E_NOTFOUND(message.panel);
    }
    const resourcePath = ExtensionServer.expandResourcePath(this.getExtensionOrigin(port), message.icon);
    if (resourcePath === undefined) {
      return this.status.E_BADARG('icon', 'Resources paths cannot point to non-extension resources');
    }
    const button = new ExtensionButton(this, message.id, resourcePath, message.tooltip, message.disabled);
    this.clientObjects.set(message.id, button);

    void panelView.widget().then(appendButton);

    function appendButton(panel: UI.Widget.Widget): void {
      (panel as ExtensionPanel).addToolbarItem(button.toolbarButton());
    }

    return this.status.OK();
  }

  private onUpdateButton(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort):
      Record {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.UpdateButton) {
      return this.status.E_BADARG('command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.UpdateButton}`);
    }
    const button = this.clientObjects.get(message.id);
    if (!button || !(button instanceof ExtensionButton)) {
      return this.status.E_NOTFOUND(message.id);
    }
    const resourcePath =
        message.icon && ExtensionServer.expandResourcePath(this.getExtensionOrigin(port), message.icon);
    if (message.icon && resourcePath === undefined) {
      return this.status.E_BADARG('icon', 'Resources paths cannot point to non-extension resources');
    }
    button.update(resourcePath, message.tooltip, message.disabled);
    return this.status.OK();
  }

  private onCreateSidebarPane(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage,
                              port: MessagePort): Record {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.CreateSidebarPane) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.CreateSidebarPane}`);
    }
    const id = message.id;
    const sidebar = new ExtensionSidebarPane(this, message.panel, i18n.i18n.lockedString(message.title), id,
                                             this.getExtensionId(port));
    this.#sidebarPanes.push(sidebar);
    this.clientObjects.set(id, sidebar);
    this.dispatchEventToListeners(Events.SidebarPaneAdded, sidebar);

    return this.status.OK();
  }

  sidebarPanes(): ExtensionSidebarPane[] {
    return this.#sidebarPanes;
  }

  private onSetSidebarHeight(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage): Record {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.SetSidebarHeight) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.SetSidebarHeight}`);
    }
    const sidebar = this.clientObjects.get(message.id);
    if (!sidebar || !(sidebar instanceof ExtensionSidebarPane)) {
      return this.status.E_NOTFOUND(message.id);
    }
    sidebar.setHeight(message.height);
    return this.status.OK();
  }

  private onSetSidebarContent(
      message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort): Record|undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.SetSidebarContent) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.SetSidebarContent}`);
    }
    const {requestId, id, rootTitle, expression, evaluateOptions, evaluateOnPage} = message;
    const sidebar = this.clientObjects.get(id);
    if (!sidebar || !(sidebar instanceof ExtensionSidebarPane)) {
      return this.status.E_NOTFOUND(message.id);
    }

    function callback(this: ExtensionServer, error: unknown): void {
      const result = error ? this.status.E_FAILED(error) : this.status.OK();
      this.dispatchCallback(requestId, port, result);
    }
    if (evaluateOnPage) {
      sidebar.setExpression(expression, rootTitle, evaluateOptions, this.getExtensionOrigin(port), callback.bind(this));
      return undefined;
    }
    sidebar.setObject(message.expression, message.rootTitle, callback.bind(this));
    return undefined;
  }

  private onSetSidebarPage(
      message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort): Record|undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.SetSidebarPage) {
      return this.status.E_BADARG('command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.SetSidebarPage}`);
    }
    const sidebar = this.clientObjects.get(message.id);
    if (!sidebar || !(sidebar instanceof ExtensionSidebarPane)) {
      return this.status.E_NOTFOUND(message.id);
    }
    const resourcePath = ExtensionServer.expandResourcePath(this.getExtensionOrigin(port), message.page);
    if (resourcePath === undefined) {
      return this.status.E_BADARG('page', 'Resources paths cannot point to non-extension resources');
    }
    sidebar.setPage(resourcePath);
    return undefined;
  }

  private onOpenResource(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage,
                         port: MessagePort): Record {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.OpenResource) {
      return this.status.E_BADARG('command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.OpenResource}`);
    }
    const uiSourceCode = Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodeForURL(message.url);
    if (uiSourceCode) {
      if (!this.extensionAllowedOnContentProvider(uiSourceCode, port)) {
        return this.status.E_FAILED('Permission denied');
      }
      void Common.Revealer.reveal(uiSourceCode.uiLocation(message.lineNumber, message.columnNumber));
      return this.status.OK();
    }

    if (!this.extensionAllowedOnURL(message.url, port)) {
      return this.status.E_FAILED('Permission denied');
    }

    const resource = Bindings.ResourceUtils.resourceForURL(message.url);
    if (resource) {
      void Common.Revealer.reveal(resource);
      return this.status.OK();
    }

    const request = Logs.NetworkLog.NetworkLog.instance().requestForURL(message.url);
    if (request) {
      void Common.Revealer.reveal(request);
      return this.status.OK();
    }

    return this.status.E_NOTFOUND(message.url);
  }

  private onSetOpenResourceHandler(
      message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort): Record|undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.SetOpenResourceHandler) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.SetOpenResourceHandler}`);
    }
    const extension = this.registeredExtensions.get(this.getExtensionOrigin(port));
    if (!extension) {
      throw new Error('Received a message from an unregistered extension');
    }
    let validScheme = message.urlScheme;
    if (validScheme) {
      let urlToParse: string;
      try {
        urlToParse = validScheme.replace(/:?(\/\/)?$/, '') + '://test';
        validScheme = new URL(urlToParse).protocol;
      } catch {
        return this.status.E_BADARG('urlScheme', 'Invalid scheme');
      }
      if (Common.ParsedURL.isPrivilegedScheme(urlToParse)) {
        return this.status.E_BADARG('urlScheme', 'Scheme is forbidden');
      }
    }
    const extensionOrigin = this.getExtensionOrigin(port);
    const {name} = extension;
    const registration = {
      title: name,
      origin: extensionOrigin,
      scheme: validScheme,
      handler: this.handleOpenURL.bind(this, port),
      shouldHandleOpenResource: (url: Platform.DevToolsPath.UrlString, schemes: Set<string>) =>
          Components.Linkifier.Linkifier.shouldHandleOpenResource(validScheme || null, url, schemes),
    };
    if (message.handlerPresent) {
      Components.Linkifier.Linkifier.registerLinkHandler(registration);
    } else {
      Components.Linkifier.Linkifier.unregisterLinkHandler(registration);
    }
    return undefined;
  }

  private onSetThemeChangeHandler(
      message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort): Record|undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.SetThemeChangeHandler) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.SetThemeChangeHandler}`);
    }
    const extensionOrigin = this.getExtensionOrigin(port);
    const extension = this.registeredExtensions.get(extensionOrigin);
    if (!extension) {
      throw new Error('Received a message from an unregistered extension');
    }

    if (message.handlerPresent) {
      this.themeChangeHandlers.set(extensionOrigin, port);
    } else {
      this.themeChangeHandlers.delete(extensionOrigin);
    }
    return undefined;
  }

  private handleOpenURL(
      port: MessagePort, contentProviderOrUrl: TextUtils.ContentProvider.ContentProvider|string, lineNumber?: number,
      columnNumber?: number): void {
    let resource: {url: string, type: string};
    let isAllowed: boolean;
    if (typeof contentProviderOrUrl !== 'string') {
      resource = this.makeResource(contentProviderOrUrl);
      isAllowed = this.extensionAllowedOnContentProvider(contentProviderOrUrl, port);
    } else {
      const url = contentProviderOrUrl as Platform.DevToolsPath.UrlString;
      resource = {url, type: Common.ResourceType.resourceTypes.Other.name()};
      isAllowed = this.extensionAllowedOnURL(url, port);
    }

    if (isAllowed) {
      port.postMessage({
        command: 'open-resource',
        resource,
        lineNumber: lineNumber ? lineNumber + 1 : undefined,
        columnNumber: columnNumber ? columnNumber + 1 : undefined,
      });
    }
  }

  private getRegisteredExtension(portOrExtension: MessagePort|RegisteredExtension): RegisteredExtension|undefined {
    if (portOrExtension instanceof RegisteredExtension) {
      return portOrExtension;
    }
    const origin = extensionOrigins.get(portOrExtension);
    return origin ? this.registeredExtensions.get(origin) : undefined;
  }

  private extensionAllowedOnURL(url: Platform.DevToolsPath.UrlString,
                                portOrExtension: MessagePort|RegisteredExtension): boolean {
    const extension = this.getRegisteredExtension(portOrExtension);
    return Boolean(extension?.isAllowedOnTarget(url));
  }

  private extensionAllowedOnScript(script: SDK.Script.Script,
                                   portOrExtension: MessagePort|RegisteredExtension): boolean {
    if (!this.extensionAllowedOnTarget(script.target(), portOrExtension)) {
      return false;
    }

    const isSyntheticWasmURL = (url: Platform.DevToolsPath.UrlString): boolean =>
        script.isWasm() && Common.ParsedURL.schemeIs(url, 'wasm:');

    // TODO(542925220): embedderName is a terrible proxy, but currently V8 stores the original URL only in there.
    // We'll add a proper field in the future and will replace it then.
    const embedderName = script.embedderName();
    if (embedderName && URL.canParse(embedderName) && !isSyntheticWasmURL(embedderName) &&
        !this.extensionAllowedOnURL(embedderName, portOrExtension)) {
      return false;
    }

    // Scripts with a sourceURL comment carry a page-chosen URL, anonymous scripts (e.g. eval
    // without sourceURL) carry none, and buffer-instantiated Wasm modules carry a synthetic
    // wasm:// URL. An empty URL must not reach extensionAllowedOnURL, because isAllowedOnTarget()
    // would silently fall back to the primary page's URL. For these cases we can only check the
    // embedderName (above) and the target the script runs in.
    const contentURL = script.contentURL();
    if (script.hasSourceURL || !contentURL || isSyntheticWasmURL(contentURL)) {
      return true;
    }
    return this.extensionAllowedOnURL(contentURL, portOrExtension);
  }

  /**
   * Local Overrides files live in `<overrides>/<host>/...`. Their PersistenceBinding to the network
   * UISourceCode can be missing (not bound yet, already unbound, or a `.headers` file), so also check
   * the host from the path. The scheme isn't stored in the path, so both http and https must be allowed.
   */
  private extensionAllowedOnOverrideFile(uiSourceCode: Workspace.UISourceCode.UISourceCode,
                                         portOrExtension: MessagePort|RegisteredExtension): boolean {
    if (!Root.DevToolsContext.globalInstance().has(Persistence.NetworkPersistenceManager.NetworkPersistenceManager)) {
      return true;
    }
    const host =
        Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance().hostForOverrideFile(uiSourceCode);
    // Overrides of file:// URLs are covered by the file:// check on the override file itself.
    if (host === null || host === 'file:') {
      return true;
    }
    // An override file whose host can't be determined can't be checked. Fail closed.
    if (!host) {
      return false;
    }
    return ['http', 'https'].every(scheme => this.extensionAllowedOnURL(
                                       `${scheme}://${host}/` as Platform.DevToolsPath.UrlString, portOrExtension));
  }

  /**
   * Slightly more permissive as {@link extensionAllowedOnURL}: This method also permits
   * UISourceCodes that originate from a {@link SDK.Script.Script} with a sourceURL magic comment as
   * long as the corresponding target and the embedder name (if it is a URL) are permitted.
   */
  private extensionAllowedOnContentProvider(contentProvider: TextUtils.ContentProvider.ContentProvider,
                                            portOrExtension: MessagePort|RegisteredExtension,
                                            checkPersistence = true): boolean {
    if (contentProvider instanceof Workspace.UISourceCode.UISourceCode) {
      // Detached UISourceCodes (removed from their project, or replaced by another one with the same URL)
      // are no longer tracked by the bindings below, so they can't be checked. Fail closed.
      if (!this.isAttachedUISourceCode(contentProvider)) {
        return false;
      }

      if (checkPersistence && Root.DevToolsContext.globalInstance().has(Persistence.Persistence.PersistenceImpl)) {
        const binding = Persistence.Persistence.PersistenceImpl.instance().binding(contentProvider);
        if (binding && binding.fileSystem === contentProvider && binding.network !== contentProvider &&
            !this.extensionAllowedOnContentProvider(binding.network, portOrExtension, false)) {
          return false;
        }
      }

      if (!this.extensionAllowedOnOverrideFile(contentProvider, portOrExtension)) {
        return false;
      }

      const debuggerSourceMapURLs =
          Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().sourceMapURLsForUISourceCode(
              contentProvider);
      const cssSourceMapURLs =
          Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance().sourceMapURLsForUISourceCode(contentProvider);
      const cssCompiledURLs = Bindings.SASSSourceMapping.SASSSourceMapping.uiSourceOrigin(contentProvider);
      const sourceMapURLs = [...debuggerSourceMapURLs, ...cssSourceMapURLs, ...cssCompiledURLs];
      if (sourceMapURLs.some(url => !this.extensionAllowedOnURL(url, portOrExtension))) {
        return false;
      }

      const scripts =
          Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().scriptsForUISourceCode(contentProvider);
      if (scripts.length > 0) {
        if (!scripts.every(script => this.extensionAllowedOnScript(script, portOrExtension))) {
          return false;
        }
        // 1. Exception for Scripts with sourceURL
        if (contentProvider.contentType() === Common.ResourceType.resourceTypes.Script) {
          const uiSourceCodeTarget =
              Bindings.NetworkProject.NetworkProject.targetForUISourceCode(contentProvider) ?? undefined;
          return !uiSourceCodeTarget || this.extensionAllowedOnTarget(uiSourceCodeTarget, portOrExtension);
        }
      } else if (contentProvider.project().isServiceProject() ||
                 (contentProvider.contentType() === Common.ResourceType.resourceTypes.Script &&
                  Bindings.NetworkProject.NetworkProject.isSourceURLSynthesized(contentProvider))) {
        // Service projects (debugger:///VM scripts, source map stubs) and //# sourceURL=-synthesized
        // Script UISourceCodes use synthetic/page-chosen URLs that can't be checked against the host
        // policy. Without a backing script to check instead, fail closed.
        return false;
      }
    }

    // 2. Standard Policy: Both URL and Target must be allowed

    // 2a. Check URL
    if (!this.extensionAllowedOnURL(contentProvider.contentURL(), portOrExtension)) {
      return false;
    }

    // 2b. Check Target (if one can be identified)
    let target: SDK.Target.Target|undefined;
    if (contentProvider instanceof SDK.NetworkRequest.NetworkRequest) {
      target = SDK.NetworkManager.NetworkManager.forRequest(contentProvider)?.target();
    } else if (contentProvider instanceof SDK.Resource.Resource) {
      target = contentProvider.frame()?.resourceTreeModel().target();
    } else if (contentProvider instanceof Workspace.UISourceCode.UISourceCode) {
      target = Bindings.NetworkProject.NetworkProject.targetForUISourceCode(contentProvider) ?? undefined;
    }

    return !target || this.extensionAllowedOnTarget(target, portOrExtension);
  }

  /**
   * This method prefers returning 'Permission denied' errors if restricted resources are not found,
   * rather then NOTFOUND. This prevents extensions from being able to fish for restricted resources.
   */
  private lookupAllowedUISourceCode(url: Platform.DevToolsPath.UrlString, port: MessagePort):
      {uiSourceCode: Workspace.UISourceCode.UISourceCode}|{
    error: Record,
  }
  {
    const uiSourceCode = Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodeForURL(url);
    if (!uiSourceCode && !this.extensionAllowedOnURL(url, port)) {
      return {error: this.status.E_FAILED('Permission denied')};
    }
    if (!uiSourceCode) {
      return {error: this.status.E_NOTFOUND(url)};
    }
    if (!this.extensionAllowedOnContentProvider(uiSourceCode, port)) {
      return {error: this.status.E_FAILED('Permission denied')};
    }
    return {uiSourceCode};
  }

  private extensionAllowedOnTarget(target: SDK.Target.Target|undefined,
                                   portOrExtension: MessagePort|RegisteredExtension): boolean {
    if (!target) {
      return false;
    }
    // Worker targets have no inspected URL; fall back to the target's own URL and
    // fail closed rather than letting isAllowedOnTarget() substitute the primary page URL.
    const url = target.inspectedURL() || (target.targetInfo()?.url as Platform.DevToolsPath.UrlString | undefined);
    if (!url) {
      return false;
    }
    return this.extensionAllowedOnURL(url, portOrExtension);
  }

  /**
   * Checks whether the extension associated with the port is registered and has
   * no enterprise runtime_blocked_hosts restrictions. Returns true if permitted,
   * false if blocked or if the extension is not registered.
   */
  private checkBlockedHosts(port: MessagePort): boolean {
    const origin = extensionOrigins.get(port);
    const extension = origin && this.registeredExtensions.get(origin);
    return Boolean(extension && extension.hostsPolicy.runtimeBlockedHosts.length === 0);
  }

  private onReload(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort):
      Record {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.Reload) {
      return this.status.E_BADARG('command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.Reload}`);
    }
    const options = (message.options || {});

    let injectedScript;
    if (options.injectedScript) {
      injectedScript = '(function(){' + options.injectedScript + '})()';
    }
    const target = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
    if (!target) {
      return this.status.OK();
    }
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    if (!this.extensionAllowedOnTarget(target, port)) {
      return this.status.E_FAILED('Permission denied');
    }
    const userAgent = typeof options.userAgent === 'string' ? options.userAgent : '';
    const extensionOrigin = this.getExtensionOrigin(port);
    if (userAgent) {
      // Mirror onAddRequestHeaders: the UA override is stored in the process-wide
      // MultitargetNetworkManager singleton, fans out to every attached network
      // agent (including OOPIF/subframe targets) and is re-sent to every future
      // target, so no per-target URL check can make it safe for extensions
      // restricted by runtime_blocked_hosts. Refuse outright in that case.
      if (!this.checkBlockedHosts(port)) {
        return this.status.E_FAILED('Permission denied');
      }
      SDK.NetworkManager.MultitargetNetworkManager.instance().setUserAgentOverride(userAgent, null);
      // Set the owner after setUserAgentOverride, which synchronously dispatches
      // USER_AGENT_CHANGED and resets userAgentOverrideOwner via #onUserAgentChanged.
      this.userAgentOverrideOwner = extensionOrigin;
    } else if (this.userAgentOverrideOwner === extensionOrigin) {
      this.userAgentOverrideOwner = null;
      SDK.NetworkManager.MultitargetNetworkManager.instance().setUserAgentOverride('', null);
    }
    resourceTreeModel?.reloadPage(Boolean(options.ignoreCache), injectedScript);
    return this.status.OK();
  }

  private onEvaluateOnInspectedPage(
      message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort): Record|undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.EvaluateOnInspectedPage) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.EvaluateOnInspectedPage}`);
    }

    const {requestId, expression, evaluateOptions} = message;
    function callback(
        this: ExtensionServer, error: string|null, object: SDK.RemoteObject.RemoteObject|null,
        wasThrown: boolean): void {
      let result;
      if (error || !object) {
        result = this.status.E_PROTOCOLERROR(error?.toString());
      } else if (wasThrown) {
        result = {isException: true, value: object.description};
      } else {
        result = {value: object.value};
      }

      this.dispatchCallback(requestId, port, result);
    }
    return this.evaluate(expression, true, true, evaluateOptions, this.getExtensionOrigin(port), callback.bind(this));
  }

  private sanitizeHarEntry(entry: HAR.Log.EntryDTO, extension: RegisteredExtension): HAR.Log.EntryDTO {
    const baseURL = entry.request.url;

    const isBlocked = (url: string|undefined): boolean => {
      if (!url) {
        return false;
      }
      try {
        const absoluteURL = new URL(url, baseURL).toString() as Platform.DevToolsPath.UrlString;
        return !extension.isAllowedOnTarget(absoluteURL);
      } catch {
        return true;
      }
    };

    let initiator = entry._initiator;
    if (entry._initiator) {
      if (isBlocked(entry._initiator.url)) {
        initiator = null;
      } else {
        let stack = entry._initiator.stack;
        while (stack) {
          if (stack.callFrames.some(f => isBlocked(f.url))) {
            initiator = null;
            break;
          }
          stack = stack.parent;
        }
      }
    }

    const headerReferencesBlockedURL = (header: {name: string, value: string}): boolean => {
      const name = header.name.toLowerCase();
      if (name === 'location' || name === 'content-location') {
        return isBlocked(header.value);
      }
      if (name === 'refresh') {
        const match = header.value.match(/;\s*url\s*=\s*(.+)$/i);
        return isBlocked(match?.[1]?.trim());
      }
      if (name === 'link') {
        const urls = [...header.value.matchAll(/<([^>]+)>/g)].map(m => m[1]);
        return urls.some(url => isBlocked(url));
      }
      return false;
    };

    const headers = entry.response.headers.filter(header => !headerReferencesBlockedURL(header));
    const redirectURL = isBlocked(entry.response.redirectURL) ? '' : entry.response.redirectURL;
    if (initiator === entry._initiator && headers.length === entry.response.headers.length &&
        redirectURL === entry.response.redirectURL) {
      return entry;
    }
    return {...entry, _initiator: initiator, response: {...entry.response, headers, redirectURL}};
  }

  private async onGetHAR(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort):
      Promise<Record|HAR.Log.LogDTO> {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.GetHAR) {
      return this.status.E_BADARG('command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.GetHAR}`);
    }
    const requests =
        Logs.NetworkLog.NetworkLog.instance().requests().filter(r => this.extensionAllowedOnContentProvider(r, port));
    const harLog = await HAR.Log.Log.build(requests, {sanitize: false});
    const extension = this.registeredExtensions.get(this.getExtensionOrigin(port));
    if (!extension) {
      return this.status.E_FAILED('Extension disconnected');
    }

    for (let i = 0; i < harLog.entries.length; ++i) {
      // @ts-expect-error
      harLog.entries[i]._requestId = this.requestId(requests[i]);
    }
    harLog.entries = harLog.entries.map(entry => this.sanitizeHarEntry(entry, extension));
    return harLog;
  }

  private makeResource(contentProvider: TextUtils.ContentProvider.ContentProvider):
      {url: string, type: string, buildId?: string} {
    let buildId: string|undefined = undefined;
    if (contentProvider instanceof Workspace.UISourceCode.UISourceCode) {
      // We use the first buildId we find searching in all Script objects that correspond to this UISourceCode.
      buildId = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance()
                    .scriptsForUISourceCode(contentProvider)
                    .find(script => Boolean(script.buildId))
                    ?.buildId ??
          undefined;
    }
    return {url: contentProvider.contentURL(), type: contentProvider.contentType().name(), buildId};
  }

  private onGetPageResources(_message: unknown, port: MessagePort): Array<{url: string, type: string}> {
    const resources = new Map<unknown, {
      url: string,
      type: string,
    }>();
    function pushResourceData(
        this: ExtensionServer, contentProvider: TextUtils.ContentProvider.ContentProvider): boolean {
      if (!resources.has(contentProvider.contentURL()) &&
          this.extensionAllowedOnContentProvider(contentProvider, port)) {
        resources.set(contentProvider.contentURL(), this.makeResource(contentProvider));
      }
      return false;
    }
    let uiSourceCodes = Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodesForProjectType(
        Workspace.Workspace.projectTypes.Network);
    uiSourceCodes = uiSourceCodes.concat(Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodesForProjectType(
        Workspace.Workspace.projectTypes.ContentScripts));
    uiSourceCodes.forEach(pushResourceData.bind(this));
    for (const resourceTreeModel of SDK.TargetManager.TargetManager.instance().models(
             SDK.ResourceTreeModel.ResourceTreeModel)) {
      if (this.extensionAllowedOnTarget(resourceTreeModel.target(), port)) {
        resourceTreeModel.forAllResources(pushResourceData.bind(this));
      }
    }

    return [...resources.values()];
  }

  private async getResourceContent(
      contentProvider: TextUtils.ContentProvider.ContentProvider,
      message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort): Promise<void> {
    if (!this.extensionAllowedOnContentProvider(contentProvider, port)) {
      this.dispatchCallback(message.requestId, port, this.status.E_FAILED('Permission denied'));
      return undefined;
    }
    const contentData = await contentProvider.requestContentData();
    if (TextUtils.ContentData.ContentData.isError(contentData)) {
      this.dispatchCallback(message.requestId, port, {encoding: '', content: null});
      return;
    }
    const encoding = !contentData.isTextContent ? 'base64' : '';
    const content = contentData.isTextContent ? contentData.text : contentData.base64;
    this.dispatchCallback(message.requestId, port, {encoding, content});
  }

  private onGetRequestContent(
      message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort): Record|undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.GetRequestContent) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.GetRequestContent}`);
    }
    const request = this.requestById(message.id);
    if (!request) {
      return this.status.E_NOTFOUND(message.id);
    }
    void this.getResourceContent(request, message, port);
    return undefined;
  }

  private onGetResourceContent(
      message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort): Record|undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.GetResourceContent) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.GetResourceContent}`);
    }
    const url = message.url as Platform.DevToolsPath.UrlString;
    const contentProvider = Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodeForURL(url) ||
        Bindings.ResourceUtils.resourceForURL(url);
    if (!contentProvider) {
      return this.status.E_NOTFOUND(url);
    }
    void this.getResourceContent(contentProvider, message, port);
    return undefined;
  }

  private onAttachSourceMapToResource(
      message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort): Record|undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.AttachSourceMapToResource) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.GetResourceContent}`);
    }

    if (!message.sourceMapURL) {
      return this.status.E_FAILED('Expected a source map URL but got null');
    }

    const resource = this.lookupAllowedUISourceCode(message.contentUrl as Platform.DevToolsPath.UrlString, port);
    if ('error' in resource) {
      return resource.error;
    }

    const debuggerBindingsInstance = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
    const scriptFiles = debuggerBindingsInstance.scriptsForUISourceCode(resource.uiSourceCode);
    if (scriptFiles.length > 0) {
      for (const script of scriptFiles) {
        const resourceFile = debuggerBindingsInstance.scriptFile(resource.uiSourceCode, script.debuggerModel);
        resourceFile?.addSourceMapURL(message.sourceMapURL as Platform.DevToolsPath.UrlString,
                                      SDK.SourceMap.SourceMapProvenance.EXTENSION);
      }
    }

    return this.status.OK();
  }

  private onSetResourceContent(
      message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort): Record|undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.SetResourceContent) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.SetResourceContent}`);
    }

    const {url, requestId, content, commit} = message;
    function callbackWrapper(this: ExtensionServer, error: string|null): void {
      const response = error ? this.status.E_FAILED(error) : this.status.OK();
      this.dispatchCallback(requestId, port, response);
    }

    const resource = this.lookupAllowedUISourceCode(url as Platform.DevToolsPath.UrlString, port);
    if ('error' in resource) {
      return resource.error;
    }
    const {uiSourceCode} = resource;
    if (!uiSourceCode.contentType().isDocumentOrScriptOrStyleSheet()) {
      const resource = SDK.ResourceTreeModel.ResourceTreeModel.resourceForURL(
          SDK.TargetManager.TargetManager.instance(), url as Platform.DevToolsPath.UrlString);
      if (!resource) {
        return this.status.E_NOTFOUND(url);
      }
      return this.status.E_NOTSUPPORTED('Resource is not editable');
    }
    uiSourceCode.setWorkingCopy(content);
    if (commit) {
      uiSourceCode.commitWorkingCopy();
    }
    callbackWrapper.call(this, null);
    return undefined;
  }

  private requestId(request: TextUtils.ContentProvider.ContentProvider): number {
    const requestId = this.requestIds.get(request);
    if (requestId === undefined) {
      const newId = ++this.lastRequestId;
      this.requestIds.set(request, newId);
      this.requests.set(newId, request);
      return newId;
    }
    return requestId;
  }

  private requestById(id: number): TextUtils.ContentProvider.ContentProvider|undefined {
    return this.requests.get(id);
  }

  private onForwardKeyboardEvent(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage): Record
      |undefined {
    if (message.command !== Extensions.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent) {
      return this.status.E_BADARG(
          'command', `expected ${Extensions.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent}`);
    }
    if (!Array.isArray(message.entries)) {
      return this.status.E_BADARG('entries', 'expected array');
    }

    const globalShortcutKeys = new Set(UI.ShortcutRegistry.ShortcutRegistry.instance().globalShortcutKeys());
    const validEvents: Array<{event: KeyboardEvent, keyCode: number}> = [];

    for (const entry of message.entries) {
      if (!entry || typeof entry !== 'object') {
        return this.status.E_BADARG('entries', 'expected object');
      }
      if (entry.eventType !== 'keydown') {
        return this.status.E_BADARG('eventType', 'expected "keydown"');
      }
      if (typeof entry.key !== 'string') {
        return this.status.E_BADARGTYPE('key', typeof entry.key, 'string');
      }
      if (typeof entry.code !== 'string') {
        return this.status.E_BADARGTYPE('code', typeof entry.code, 'string');
      }
      if (typeof entry.keyCode !== 'number' || !Number.isFinite(entry.keyCode)) {
        return this.status.E_BADARGTYPE('keyCode', typeof entry.keyCode, 'number');
      }
      if (typeof entry.location !== 'number' || !Number.isFinite(entry.location)) {
        return this.status.E_BADARGTYPE('location', typeof entry.location, 'number');
      }
      if (typeof entry.ctrlKey !== 'boolean') {
        return this.status.E_BADARGTYPE('ctrlKey', typeof entry.ctrlKey, 'boolean');
      }
      if (typeof entry.altKey !== 'boolean') {
        return this.status.E_BADARGTYPE('altKey', typeof entry.altKey, 'boolean');
      }
      if (typeof entry.shiftKey !== 'boolean') {
        return this.status.E_BADARGTYPE('shiftKey', typeof entry.shiftKey, 'boolean');
      }
      if (typeof entry.metaKey !== 'boolean') {
        return this.status.E_BADARGTYPE('metaKey', typeof entry.metaKey, 'boolean');
      }

      let keyCode = entry.keyCode;
      if (!keyCode && entry.key === Platform.KeyboardUtilities.ESCAPE_KEY) {
        keyCode = 27;
      }
      if (!Number.isInteger(keyCode) || keyCode < 0 || keyCode > 255) {
        return this.status.E_BADARG('keyCode', 'invalid keyCode');
      }

      let modifiers = 0;
      if (entry.shiftKey) {
        modifiers |= UI.KeyboardShortcut.Modifiers.Shift.value;
      }
      if (entry.ctrlKey) {
        modifiers |= UI.KeyboardShortcut.Modifiers.Ctrl.value;
      }
      if (entry.altKey) {
        modifiers |= UI.KeyboardShortcut.Modifiers.Alt.value;
      }
      if (entry.metaKey) {
        modifiers |= UI.KeyboardShortcut.Modifiers.Meta.value;
      }

      const keyCombination = (keyCode & 255) | (modifiers << 8);
      if (!globalShortcutKeys.has(keyCombination)) {
        return this.status.E_BADARG('entries', 'unexpected shortcut key');
      }

      const event = new window.KeyboardEvent(entry.eventType, {
        key: entry.key,
        code: entry.code,
        keyCode,
        location: entry.location,
        ctrlKey: entry.ctrlKey,
        altKey: entry.altKey,
        shiftKey: entry.shiftKey,
        metaKey: entry.metaKey,
      });

      validEvents.push({event, keyCode});
    }

    for (const {event, keyCode} of validEvents) {
      // @ts-expect-error
      event.__keyCode = keyCode;
      document.dispatchEvent(event);
    }

    return undefined;
  }

  onForwardKeyboardEventForTest(message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage): Record
      |undefined {
    return this.onForwardKeyboardEvent(message);
  }

  private dispatchCallback(requestId: unknown, port: MessagePort, result: unknown): void {
    if (requestId) {
      port.postMessage({command: 'callback', requestId, result});
    }
  }

  private initExtensions(): void {
    this.registerAutosubscriptionHandler(
        Extensions.ExtensionAPI.PrivateAPI.Events.ResourceAdded, Workspace.Workspace.WorkspaceImpl.instance(),
        Workspace.Workspace.Events.UISourceCodeAdded, this.notifyResourceAdded);
    this.registerAutosubscriptionTargetManagerHandler(
        Extensions.ExtensionAPI.PrivateAPI.Events.NetworkRequestFinished, SDK.NetworkManager.NetworkManager,
        SDK.NetworkManager.Events.RequestFinished, this.notifyRequestFinished);

    function onElementsSubscriptionStarted(this: ExtensionServer): void {
      UI.Context.Context.instance().addFlavorChangeListener(
          SDK.DOMModel.DOMNode, this.notifyElementsSelectionChanged, this);
    }

    function onElementsSubscriptionStopped(this: ExtensionServer): void {
      UI.Context.Context.instance().removeFlavorChangeListener(
          SDK.DOMModel.DOMNode, this.notifyElementsSelectionChanged, this);
    }

    this.registerSubscriptionHandler(
        Extensions.ExtensionAPI.PrivateAPI.Events.PanelObjectSelected + 'elements',
        onElementsSubscriptionStarted.bind(this), onElementsSubscriptionStopped.bind(this));
    this.registerResourceContentCommittedHandler(this.notifyUISourceCodeContentCommitted);

    SDK.TargetManager.TargetManager.instance().addEventListener(
        SDK.TargetManager.Events.INSPECTED_URL_CHANGED, this.inspectedURLChanged, this);
    SDK.NetworkManager.MultitargetNetworkManager.instance().addEventListener(
        SDK.NetworkManager.MultitargetNetworkManager.Events.USER_AGENT_CHANGED, this.#onUserAgentChanged, this);
  }

  private isAttachedUISourceCode(uiSourceCode: Workspace.UISourceCode.UISourceCode): boolean {
    return uiSourceCode.project().uiSourceCodeForURL(uiSourceCode.url()) === uiSourceCode;
  }

  private notifyResourceAdded(event: Common.EventTarget.EventTargetEvent<Workspace.UISourceCode.UISourceCode>): void {
    const uiSourceCode = event.data;
    this.postNotification(Extensions.ExtensionAPI.PrivateAPI.Events.ResourceAdded, [this.makeResource(uiSourceCode)],
                          extension => this.extensionAllowedOnContentProvider(uiSourceCode, extension));
  }

  private notifyUISourceCodeContentCommitted(
      event: Common.EventTarget.EventTargetEvent<Workspace.Workspace.WorkingCopyCommittedEvent>): void {
    const {uiSourceCode, content} = event.data;
    this.postNotification(Extensions.ExtensionAPI.PrivateAPI.Events.ResourceContentCommitted,
                          [this.makeResource(uiSourceCode), content],
                          extension => this.extensionAllowedOnContentProvider(uiSourceCode, extension));
  }

  private async notifyRequestFinished(event: Common.EventTarget.EventTargetEvent<SDK.NetworkRequest.NetworkRequest>):
      Promise<void> {
    if (!this.extensionsEnabled) {
      return;
    }
    if (!this.subscribers.has(Extensions.ExtensionAPI.PrivateAPI.Events.NetworkRequestFinished)) {
      return;
    }

    const request = event.data;
    const entry = await HAR.Log.Entry.build(request, {sanitize: false});
    const networkManager = SDK.NetworkManager.NetworkManager.forRequest(request);
    this.postNotification(
        Extensions.ExtensionAPI.PrivateAPI.Events.NetworkRequestFinished, [this.requestId(request), entry],
        extension => extension.isAllowedOnTarget(entry.request.url as Platform.DevToolsPath.UrlString) &&
            this.extensionAllowedOnTarget(networkManager?.target(), extension),
        extension => [this.requestId(request), this.sanitizeHarEntry(entry, extension)]);
  }

  private notifyElementsSelectionChanged(): void {
    this.postNotification(Extensions.ExtensionAPI.PrivateAPI.Events.PanelObjectSelected + 'elements', []);
  }

  sourceSelectionChanged(uiSourceCode: Workspace.UISourceCode.UISourceCode, range: TextUtils.TextRange.TextRange,
                         displayedUISourceCode?: Workspace.UISourceCode.UISourceCode): void {
    this.postNotification(
        Extensions.ExtensionAPI.PrivateAPI.Events.PanelObjectSelected + 'sources', [{
          startLine: range.startLine,
          startColumn: range.startColumn,
          endLine: range.endLine,
          endColumn: range.endColumn,
          url: uiSourceCode.url(),
        }],
        extension => this.extensionAllowedOnContentProvider(uiSourceCode, extension) &&
            (!displayedUISourceCode || this.extensionAllowedOnContentProvider(displayedUISourceCode, extension)));
  }

  private setInspectedTabId(event: Common.EventTarget.EventTargetEvent<string>): void {
    const oldId = this.inspectedTabId;
    this.inspectedTabId = event.data;
    if (oldId === null) {
      // Run deferred init
      this.initializeExtensions();
    }
  }

  addExtensionFrame(extensionInfo: Host.InspectorFrontendHostAPI.ExtensionDescriptor): void {
    if (this.#framesWidget.isHidden()) {
      this.#framesWidget.markAsRoot();
      this.#framesWidget.show(document.body);  // Only for main window.
    }
    this.#framesWidget.addFrame(extensionInfo);
  }

  addExtension(extensionInfo: Host.InspectorFrontendHostAPI.ExtensionDescriptor): boolean|undefined {
    const startPage = extensionInfo.startPage;

    const inspectedURL = SDK.TargetManager.TargetManager.instance().primaryPageTarget()?.inspectedURL() ?? '';
    if (inspectedURL === '') {
      this.#pendingExtensions.push(extensionInfo);
      return;
    }
    if (!ExtensionServer.canInspectURL(inspectedURL)) {
      this.disableExtensions();
    }
    if (!this.extensionsEnabled) {
      this.#pendingExtensions.push(extensionInfo);
      return;
    }
    const hostsPolicy = HostsPolicy.create(extensionInfo.hostsPolicy);
    if (!hostsPolicy) {
      return;
    }
    try {
      const startPageURL = new URL((startPage));
      const extensionOrigin = startPageURL.origin;
      const name = extensionInfo.name || `Extension ${extensionOrigin}`;
      const extensionRegistration =
          new RegisteredExtension(extensionOrigin, name, hostsPolicy, Boolean(extensionInfo.allowFileAccess));
      if (!extensionRegistration.isAllowedOnTarget(inspectedURL)) {
        this.#pendingExtensions.push(extensionInfo);
        return;
      }
      if (!this.registeredExtensions.get(extensionOrigin)) {
        // See ExtensionAPI.js for details.
        const injectedAPI = self.buildExtensionAPIInjectedScript(
            extensionInfo, this.inspectedTabId as string, ThemeSupport.ThemeSupport.instance().themeName(),
            UI.ShortcutRegistry.ShortcutRegistry.instance().globalShortcutKeys(),
            ExtensionServer.instance().extensionAPITestHook);
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.setInjectedScriptForOrigin(
            extensionOrigin, injectedAPI);
        this.registeredExtensions.set(extensionOrigin, extensionRegistration);
      }
      this.addExtensionFrame(extensionInfo);
    } catch (e) {
      console.error('Failed to initialize extension ' + startPage + ':' + e);
      return false;
    }
    return true;
  }

  private registerExtension(origin: Platform.DevToolsPath.UrlString, port: MessagePort): void {
    if (!this.registeredExtensions.has(origin)) {
      if (origin !== window.location.origin) {  // Just ignore inspector frames.
        console.error('Ignoring unauthorized client request from ' + origin);
      }
      return;
    }
    extensionOrigins.set(port, origin);
    port.addEventListener('message', this.onmessage.bind(this), false);
    port.start();
  }

  private onWindowMessage = (event: MessageEvent): void => {
    if (event.data === 'registerExtension') {
      this.registerExtension(event.origin as Platform.DevToolsPath.UrlString, event.ports[0]);
    }
  };

  private extensionEnabled(port: MessagePort): boolean {
    if (!this.extensionsEnabled) {
      return false;
    }
    const origin = extensionOrigins.get(port);
    if (!origin) {
      return false;
    }
    const extension = this.registeredExtensions.get(origin);
    if (!extension) {
      return false;
    }
    return extension.isAllowedOnTarget();
  }

  private async onmessage(event: MessageEvent): Promise<void> {
    const message = event.data;
    let result;

    const port = event.currentTarget as MessagePort;
    const handler = this.handlers.get(message.command);

    if (!handler) {
      result = this.status.E_NOTSUPPORTED(message.command);
    } else if (!this.extensionEnabled(port)) {
      result = this.status.E_FAILED('Permission denied');
    } else {
      try {
        result = await handler(message, event.target as MessagePort);
      } catch (e) {
        result = this.status.E_FAILED(e.message);
      }
    }

    if (result && message.requestId) {
      this.dispatchCallback(message.requestId, event.target as MessagePort, result);
    }
  }

  private registerHandler(
      command: string,
      callback:
          (message: Extensions.ExtensionAPI.PrivateAPI.ExtensionServerRequestMessage, port: MessagePort) => unknown):
      void {
    console.assert(Boolean(command));
    this.handlers.set(command, callback);
  }

  private registerSubscriptionHandler(
      eventTopic: string, onSubscribeFirst: () => unknown, onUnsubscribeLast: () => unknown): void {
    this.subscriptionStartHandlers.set(eventTopic, onSubscribeFirst);
    this.subscriptionStopHandlers.set(eventTopic, onUnsubscribeLast);
  }

  private registerAutosubscriptionHandler<Events, T extends keyof Events>(
      eventTopic: string, eventTarget: Common.EventTarget.EventTarget<Events>, frontendEventType: T,
      handler: Common.EventTarget.EventListener<Events, T>): void {
    this.registerSubscriptionHandler(
        eventTopic, () => eventTarget.addEventListener(frontendEventType, handler, this),
        () => eventTarget.removeEventListener(frontendEventType, handler, this));
  }

  private registerAutosubscriptionTargetManagerHandler<Events, T extends keyof Events>(
      eventTopic: string, modelClass: new(arg1: SDK.Target.Target) => SDK.SDKModel.SDKModel<Events>,
      frontendEventType: T, handler: Common.EventTarget.EventListener<Events, T>): void {
    this.registerSubscriptionHandler(eventTopic,
                                     () => SDK.TargetManager.TargetManager.instance().addModelListener(
                                         modelClass, frontendEventType, handler, this, {scoped: true}),
                                     () => SDK.TargetManager.TargetManager.instance().removeModelListener(
                                         modelClass, frontendEventType, handler, this));
  }

  private registerResourceContentCommittedHandler(
      handler: (arg0: Common.EventTarget.EventTargetEvent<Workspace.Workspace.WorkingCopyCommittedEvent>) => unknown):
      void {
    function addFirstEventListener(this: ExtensionServer): void {
      Workspace.Workspace.WorkspaceImpl.instance().addEventListener(
          Workspace.Workspace.Events.WorkingCopyCommittedByUser, handler, this);
      Workspace.Workspace.WorkspaceImpl.instance().setHasResourceContentTrackingExtensions(true);
    }

    function removeLastEventListener(this: ExtensionServer): void {
      Workspace.Workspace.WorkspaceImpl.instance().setHasResourceContentTrackingExtensions(false);
      Workspace.Workspace.WorkspaceImpl.instance().removeEventListener(
          Workspace.Workspace.Events.WorkingCopyCommittedByUser, handler, this);
    }

    this.registerSubscriptionHandler(
        Extensions.ExtensionAPI.PrivateAPI.Events.ResourceContentCommitted, addFirstEventListener.bind(this),
        removeLastEventListener.bind(this));
  }

  static expandResourcePath(extensionOrigin: Platform.DevToolsPath.UrlString, resourcePath: string):
      Platform.DevToolsPath.UrlString|undefined {
    const strippedOrigin = new URL(extensionOrigin).origin;
    const resourceURL = new URL(Common.ParsedURL.normalizePath(resourcePath), strippedOrigin);
    if (resourceURL.origin !== strippedOrigin) {
      return undefined;
    }
    return resourceURL.href as Platform.DevToolsPath.UrlString;
  }

  evaluate(
      expression: string, exposeCommandLineAPI: boolean, returnByValue: boolean,
      options: Extensions.ExtensionAPI.PrivateAPI.EvaluateOptions|undefined, securityOrigin: string,
      callback: (arg0: string|null, arg1: SDK.RemoteObject.RemoteObject|null, arg2: boolean) => unknown): Record
      |undefined {
    let context;

    function resolveURLToFrame(url: Platform.DevToolsPath.UrlString): SDK.ResourceTreeModel.ResourceTreeFrame|null {
      let found = null;
      function hasMatchingURL(frame: SDK.ResourceTreeModel.ResourceTreeFrame): SDK.ResourceTreeModel.ResourceTreeFrame|
          null {
        found = (frame.url === url) ? frame : null;
        return found;
      }
      SDK.ResourceTreeModel.ResourceTreeModel.frames(SDK.TargetManager.TargetManager.instance()).some(hasMatchingURL);
      return found;
    }

    options = options || {};
    let frame;
    if (options.frameURL) {
      frame = resolveURLToFrame(options.frameURL as Platform.DevToolsPath.UrlString);
    } else {
      const target = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
      const resourceTreeModel = target?.model(SDK.ResourceTreeModel.ResourceTreeModel);
      frame = resourceTreeModel?.mainFrame;
    }
    if (!frame) {
      if (options.frameURL) {
        console.warn('evaluate: there is no frame with URL ' + options.frameURL);
      } else {
        console.warn('evaluate: the main frame is not yet available');
      }
      return this.status.E_NOTFOUND(options.frameURL || '<top>');
    }
    // We shouldn't get here if the outermost frame can't be inspected by an extension, but
    // let's double check for subframes.
    const extension = this.registeredExtensions.get(securityOrigin);
    if (!extension?.isAllowedOnTarget(frame.url)) {
      return this.status.E_FAILED('Permission denied');
    }

    let contextSecurityOrigin;
    if (options.useContentScriptContext) {
      contextSecurityOrigin = securityOrigin;
    } else if (options.scriptExecutionContext) {
      contextSecurityOrigin = options.scriptExecutionContext;
    }

    const runtimeModel = frame.resourceTreeModel().target().model(SDK.RuntimeModel.RuntimeModel);
    const executionContexts = runtimeModel ? runtimeModel.executionContexts() : [];
    if (contextSecurityOrigin) {
      for (let i = 0; i < executionContexts.length; ++i) {
        const executionContext = executionContexts[i];
        if (executionContext.frameId === frame.id && executionContext.origin === contextSecurityOrigin &&
            !executionContext.isDefault) {
          context = executionContext;
        }
      }
      if (!context) {
        console.warn('The JavaScript context ' + contextSecurityOrigin + ' was not found in the frame ' + frame.url);
        return this.status.E_NOTFOUND(contextSecurityOrigin);
      }
    } else {
      for (let i = 0; i < executionContexts.length; ++i) {
        const executionContext = executionContexts[i];
        if (executionContext.frameId === frame.id && executionContext.isDefault) {
          context = executionContext;
        }
      }
      if (!context) {
        return this.status.E_FAILED(frame.url + ' has no execution context');
      }
    }
    if (!extension?.isAllowedOnTarget(context.origin)) {
      return this.status.E_FAILED('Permission denied');
    }

    void context
        .evaluate({
          expression,
          objectGroup: 'extension',
          includeCommandLineAPI: exposeCommandLineAPI,
          silent: true,
          returnByValue,
          generatePreview: false,
        },
                  /* userGesture */ false, /* awaitPromise */ false)
        .then(onEvaluate);

    function onEvaluate(result: SDK.RuntimeModel.EvaluationResult): void {
      if ('error' in result) {
        callback(result.error, null, false);
        return;
      }
      callback(null, result.object || null, Boolean(result.exceptionDetails));
    }
    return undefined;
  }

  static canInspectURL(url: Platform.DevToolsPath.UrlString): boolean {
    // This is only to work around invalid URLs we're occasionally getting from some tests.
    // TODO(caseq): make sure tests supply valid URLs or we specifically handle invalid ones.
    const parsedURL = parseCanonicalURL(url);
    if (!parsedURL) {
      return false;
    }

    // Extensions are allowed to inspect `chrome-extension:` (when permitted by policy/flag)
    // and `file:` pages, but must be blocked from inspecting other privileged schemes.
    if (!Common.ParsedURL.schemeIs(parsedURL, 'chrome-extension:') && !Common.ParsedURL.schemeIs(parsedURL, 'file:') &&
        Common.ParsedURL.isPrivilegedScheme(parsedURL)) {
      return false;
    }

    if ((window.DevToolsAPI?.getOriginsForbiddenForExtensions?.() || []).includes(parsedURL.origin)) {
      return false;
    }

    if (this.#isUrlFromChromeWebStore(parsedURL)) {
      return false;
    }

    return true;
  }

  /**
   * Tests whether a given URL is from the Chrome web store to prevent the extension server from
   * being injected. This is treated as separate from the `getOriginsForbiddenForExtensions` API because
   * DevTools might not be being run from a native origin and we still want to lock down this specific
   * origin from DevTools extensions.
   *
   * @param parsedURL The URL to check
   * @returns `true` if the URL corresponds to the Chrome web store; otherwise `false`
   */
  static #isUrlFromChromeWebStore(parsedURL: URL): boolean {
    if (parsedURL.protocol.startsWith('http') && parsedURL.hostname.match(/^chrome\.google\.com\.?$/) &&
        parsedURL.pathname.startsWith('/webstore')) {
      return true;
    }
    if (parsedURL.protocol.startsWith('http') && parsedURL.hostname.match(/^chromewebstore\.google\.com\.?$/)) {
      return true;
    }

    return false;
  }

  private disableExtensions(): void {
    this.extensionsEnabled = false;
    this.clearExtensionHeaders();
    this.clearExtensionUserAgentOverride();
  }

  private enableExtensions(): void {
    this.extensionsEnabled = true;
  }

  /**
   * Clear extension-injected HTTP headers that should not persist after
   * navigation to a disallowed URL. Optionally pass the new inspected URL
   * to selectively clear only headers from extensions not allowed on that URL;
   * when omitted, all extension headers are cleared unconditionally.
   */
  private clearExtensionHeaders(inspectedURL?: Platform.DevToolsPath.UrlString): void {
    if (this.extraHeaders.size === 0) {
      return;
    }
    let cleared = false;
    if (inspectedURL) {
      for (const id of this.extraHeaders.keys()) {
        const extension = this.registeredExtensions.get(id);
        if (!extension || !extension.isAllowedOnTarget(inspectedURL)) {
          this.extraHeaders.delete(id);
          cleared = true;
        }
      }
    } else {
      this.extraHeaders.clear();
      cleared = true;
    }
    if (cleared) {
      this.syncExtraHeaders();
    }
  }

  /**
   * Reset the extension-set user agent override when the extension that
   * installed it is no longer allowed on the inspected URL (or
   * unconditionally, when no URL is given). The override lives in the
   * MultitargetNetworkManager singleton and would otherwise fan out to every
   * future target even after the owning extension's authority ended.
   */
  private clearExtensionUserAgentOverride(inspectedURL?: Platform.DevToolsPath.UrlString): void {
    if (!this.userAgentOverrideOwner) {
      return;
    }
    const extension = this.registeredExtensions.get(this.userAgentOverrideOwner);
    if (!this.extensionsEnabled || !inspectedURL || !extension || !extension.isAllowedOnTarget(inspectedURL)) {
      this.userAgentOverrideOwner = null;
      SDK.NetworkManager.MultitargetNetworkManager.instance().setUserAgentOverride('', null);
    }
  }

  /**
   * Collect all extension-injected headers into a single object and push
   * them to the network layer.
   */
  private syncExtraHeaders(): void {
    const allHeaders: Protocol.Network.Headers = Object.create(null);
    for (const headers of this.extraHeaders.values()) {
      for (const [name, value] of headers) {
        if (typeof value === 'string') {
          allHeaders[name] = value;
        }
      }
    }
    SDK.NetworkManager.MultitargetNetworkManager.instance().setExtraHTTPHeaders(allHeaders);
  }
}

export const enum Events {
  // eslint-disable-next-line @typescript-eslint/naming-convention
  SidebarPaneAdded = 'SidebarPaneAdded',
}

export interface EventTypes {
  [Events.SidebarPaneAdded]: ExtensionSidebarPane;
}

class ExtensionServerPanelView extends UI.View.SimpleView {
  private readonly name: string;
  private readonly panel: UI.Panel.Panel;

  constructor(name: string, title: Platform.UIString.LocalizedString, panel: UI.Panel.Panel) {
    // The `viewId` here is to satisfy the `SimpleView` constructor needs, but isn't actually
    // used anywhere, since we override the `viewId()` method below.  Ideally we'd pass the
    // `name` as `viewId` to the constructor, but that doesn't work, since the `name` is not
    // necessarily in Kebab case.
    //
    // For non-ASCII titles (e.g., Chinese, Japanese, Arabic), the kebab-cased result may not
    // pass isExtendedKebabCase validation, so we fall back to 'extension-panel'.
    const kebabTitle = Platform.StringUtilities.toKebabCase(title);
    const viewId =
        Platform.StringUtilities.isExtendedKebabCase(kebabTitle) ? kebabTitle : 'extension-panel' as Lowercase<string>;
    super({title, viewId});
    this.name = name;
    this.panel = panel;
  }

  override viewId(): string {
    return this.name;
  }

  override widget(): Promise<UI.Widget.Widget> {
    return Promise.resolve(this.panel) as Promise<UI.Widget.Widget>;
  }
}

export class ExtensionStatus {
  /* eslint-disable @typescript-eslint/naming-convention */
  OK: (...args: unknown[]) => Record;
  E_EXISTS: (...args: unknown[]) => Record;
  E_BADARG: (...args: unknown[]) => Record;
  E_BADARGTYPE: (...args: unknown[]) => Record;
  E_NOTFOUND: (...args: unknown[]) => Record;
  E_NOTSUPPORTED: (...args: unknown[]) => Record;
  E_PROTOCOLERROR: (...args: unknown[]) => Record;
  E_FAILED: (...args: unknown[]) => Record;
  /* eslint-enable @typescript-eslint/naming-convention */

  constructor() {
    function makeStatus(code: string, description: string, ...details: unknown[]): Record {
      const status: Record = {code, description, details};
      if (code !== 'OK') {
        status.isError = true;
        console.error('Extension server error: ' + Platform.StringUtilities.sprintf(description, ...details));
      }
      return status;
    }

    this.OK = makeStatus.bind(null, 'OK', 'OK');
    this.E_EXISTS = makeStatus.bind(null, 'E_EXISTS', 'Object already exists: %s');
    this.E_BADARG = makeStatus.bind(null, 'E_BADARG', 'Invalid argument %s: %s');
    this.E_BADARGTYPE = makeStatus.bind(null, 'E_BADARGTYPE', 'Invalid type for argument %s: got %s, expected %s');
    this.E_NOTFOUND = makeStatus.bind(null, 'E_NOTFOUND', 'Object not found: %s');
    this.E_NOTSUPPORTED = makeStatus.bind(null, 'E_NOTSUPPORTED', 'Object does not support requested operation: %s');
    this.E_PROTOCOLERROR = makeStatus.bind(null, 'E_PROTOCOLERROR', 'Inspector protocol error: %s');
    this.E_FAILED = makeStatus.bind(null, 'E_FAILED', 'Operation failed: %s');
  }
}
export interface Record {
  code: string;
  description: string;
  details: unknown[];
  isError?: boolean;
}
