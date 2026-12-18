// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type {JSONSchema7} from 'json-schema';

import type * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as ProtocolProxyApi from '../../generated/protocol-proxy-api.js';
import type * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../bindings/bindings.js';
import type * as StackTrace from '../stack_trace/stack_trace.js';

export const enum Events {
  TOOLS_ADDED = 'ToolsAdded',
  TOOLS_REMOVED = 'ToolsRemoved',
  TOOL_INVOKED = 'ToolInvoked',
  TOOL_RESPONDED = 'ToolResponded',
}

export class Result {
  readonly status: Protocol.WebMCP.InvocationStatus;
  readonly output?: unknown;
  readonly errorText?: string;
  // TODO(crbug.com/494516094) Clean this up if the target disappears?
  readonly #exception?: SDK.RemoteObject.RemoteObject;
  #symbolizedError?: Promise<Bindings.SymbolizedError.SymbolizedError|null>;

  constructor(
      status: Protocol.WebMCP.InvocationStatus, output: unknown|undefined, errorText: string|undefined,
      exception: SDK.RemoteObject.RemoteObject|undefined) {
    this.status = status;
    this.errorText = errorText;
    this.#exception = exception;
    this.output = output;
  }

  get symbolizedError(): Promise<Bindings.SymbolizedError.SymbolizedError|null>|undefined {
    if (!this.#symbolizedError) {
      if (this.#exception) {
        const target = this.#exception.runtimeModel().target();
        const debuggerWorkspaceBinding =
            target.targetManager().context.get(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding);
        this.#symbolizedError = debuggerWorkspaceBinding.createSymbolizedError(this.#exception);
      } else {
        this.#symbolizedError = Promise.resolve(null);
      }
    }
    return this.#symbolizedError;
  }
}

export interface Call {
  invocationId: string;
  tool: Tool;
  input: string;
  result?: Result;
  cancel: () => void;
}

function parseSchema(rawSchema: unknown): JSONSchema7|undefined {
  if (typeof rawSchema === 'string') {
    try {
      rawSchema = JSON.parse(rawSchema);
    } catch {
      return undefined;
    }
  }
  return (typeof rawSchema === 'object' && rawSchema !== null) ? rawSchema as JSONSchema7 : undefined;
}

export class Tool {
  #protocolTool: Readonly<Protocol.WebMCP.Tool>;
  readonly #securityOrigin: SDK.SecurityOrigin.SecurityOrigin;
  #stackTrace?: Promise<StackTrace.StackTrace.StackTrace>;
  #target: WeakRef<SDK.Target.Target>;
  #outputSchema?: JSONSchema7;

  constructor(tool: Protocol.WebMCP.Tool, target: SDK.Target.Target) {
    this.#target = new WeakRef(target);
    this.#protocolTool = tool;
    this.#securityOrigin = this.frame?.securityOrigin() ?? SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
    // Parse once so that the getter returns a stable object reference.
    this.#outputSchema = parseSchema(tool.outputSchema);
    if (tool.stackTrace) {
      const debuggerWorkspaceBinding =
          target.targetManager().context.get(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding);
      this.#stackTrace = debuggerWorkspaceBinding.createStackTraceFromProtocolRuntime(tool.stackTrace, target);
    }
  }

  get toolId(): Protocol.WebMCP.ToolId {
    return this.#protocolTool.toolId;
  }

  get frameId(): Protocol.Page.FrameId {
    return this.#protocolTool.frameId;
  }

  /**
   * Returns the security origin snapshotted from CDP `Page.Frame.securityOrigin`
   * at construction time, or a unique opaque origin when the frame is missing or
   * detached.
   */
  securityOrigin(): SDK.SecurityOrigin.SecurityOrigin {
    return this.#securityOrigin;
  }

  get stackTrace(): Promise<StackTrace.StackTrace.StackTrace>|undefined {
    return this.#stackTrace;
  }

  get name(): string {
    return this.#protocolTool.name;
  }

  get description(): string {
    return this.#protocolTool.description;
  }

  get inputSchema(): JSONSchema7 {
    return parseSchema(this.#protocolTool.inputSchema) ?? {};
  }

  get outputSchema(): JSONSchema7|undefined {
    return this.#outputSchema;
  }

  get flags(): Array<keyof Protocol.WebMCP.Annotation> {
    const annotations = this.#protocolTool.annotations;
    if (!annotations) {
      return [];
    }

    return (Object.keys(annotations) as Array<keyof Protocol.WebMCP.Annotation>)
        .filter(key => annotations[key] === true)
        .sort();
  }

  get frame(): SDK.ResourceTreeModel.ResourceTreeFrame|undefined {
    return this.#target.deref()
               ?.model(SDK.ResourceTreeModel.ResourceTreeModel)
               ?.frameForId(this.#protocolTool.frameId) ??
        undefined;
  }

  get isDeclarative(): boolean {
    return Boolean(this.#protocolTool.backendNodeId);
  }

  get node(): SDK.DOMModel.DeferredDOMNode|undefined {
    const target = this.#target.deref();
    return this.#protocolTool.backendNodeId && target &&
        new SDK.DOMModel.DeferredDOMNode(target, this.#protocolTool.backendNodeId);
  }

  async invoke(input: unknown): Promise<string|undefined> {
    const target = this.#target.deref();
    const response = await target?.webMCPAgent().invoke_invokeTool({
      toolId: this.toolId,
      frameId: this.#protocolTool.frameId,
      input,
    });
    if (!response || response.getError()) {
      return undefined;
    }
    return response.invocationId;
  }
}
export interface EventTypes {
  [Events.TOOLS_ADDED]: readonly Tool[];
  [Events.TOOLS_REMOVED]: readonly Tool[];
  [Events.TOOL_INVOKED]: Call;
  [Events.TOOL_RESPONDED]: Call;
}

export class WebMCPModel extends SDK.SDKModel.SDKModel<EventTypes> implements ProtocolProxyApi.WebMCPDispatcher {
  readonly #tools = new Map<Protocol.WebMCP.ToolId, Tool>();
  readonly #calls = new Map<string, Call>();
  readonly agent: ProtocolProxyApi.WebMCPApi;
  #enabled = false;

  constructor(target: SDK.Target.Target) {
    super(target);
    this.agent = target.webMCPAgent();
    target.registerWebMCPDispatcher(this);

    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    if (runtimeModel) {
      runtimeModel.addEventListener(
          SDK.RuntimeModel.Events.ExecutionContextDestroyed, this.#executionContextDestroyed, this);
    }

    void this.enable();
  }

  override dispose(): void {
    const runtimeModel = this.target().model(SDK.RuntimeModel.RuntimeModel);
    if (runtimeModel) {
      runtimeModel.removeEventListener(SDK.RuntimeModel.Events.ExecutionContextDestroyed,
                                       this.#executionContextDestroyed, this);
    }
    if (this.#tools.size > 0) {
      const removedTools = [...this.#tools.values()];
      this.#tools.clear();
      this.dispatchEventToListeners(Events.TOOLS_REMOVED, removedTools);
    }
    this.#calls.clear();
    super.dispose();
  }

  get tools(): IteratorObject<Tool> {
    return this.#tools.values();
  }

  toolForId(toolId: Protocol.WebMCP.ToolId): Tool|undefined {
    return this.#tools.get(toolId);
  }

  get toolCalls(): Call[] {
    return [...this.#calls.values()];
  }

  toolCallForId(invocationId: string): Call|undefined {
    return this.#calls.get(invocationId);
  }

  clearCalls(): void {
    this.#calls.clear();
  }

  async enable(): Promise<void> {
    if (this.#enabled) {
      return;
    }
    await this.agent.invoke_enable();
    this.#enabled = true;
  }

  #executionContextDestroyed(event: Common.EventTarget.EventTargetEvent<SDK.RuntimeModel.ExecutionContext>): void {
    const executionContext = event.data;
    if (!executionContext.isDefault || !executionContext.frameId) {
      return;
    }
    const toolsToRemove: Tool[] = [];
    for (const [toolId, tool] of this.#tools) {
      if (tool.frameId === executionContext.frameId) {
        this.#tools.delete(toolId);
        toolsToRemove.push(tool);
      }
    }
    if (toolsToRemove.length > 0) {
      this.dispatchEventToListeners(Events.TOOLS_REMOVED, toolsToRemove);
    }
  }

  toolsRemoved(params: Protocol.WebMCP.ToolsRemovedEvent): void {
    const deletedTools: Tool[] = [];
    for (const protocolTool of params.tools) {
      const tool = this.#tools.get(protocolTool.toolId);
      if (tool) {
        this.#tools.delete(protocolTool.toolId);
        deletedTools.push(tool);
      }
    }
    this.dispatchEventToListeners(Events.TOOLS_REMOVED, deletedTools);
  }

  toolsAdded(params: Protocol.WebMCP.ToolsAddedEvent): void {
    const addedTools: Tool[] = [];
    for (const protocolTool of params.tools) {
      const tool = new Tool(protocolTool, this.target());
      this.#tools.set(tool.toolId, tool);
      addedTools.push(tool);
    }
    this.dispatchEventToListeners(Events.TOOLS_ADDED, addedTools);
  }

  toolInvoked(params: Protocol.WebMCP.ToolInvokedEvent): void {
    const tool = params.toolId ? this.#tools.get(params.toolId) : undefined;
    if (!tool) {
      return;
    }
    const call: Call = {
      tool,
      input: params.input,
      invocationId: params.invocationId,
      cancel: () => {
        if (call.result === undefined) {
          void this.agent.invoke_cancelInvocation({invocationId: params.invocationId});
        }
      },
    };
    this.#calls.set(params.invocationId, call);
    this.dispatchEventToListeners(Events.TOOL_INVOKED, call);
  }

  toolResponded(params: Protocol.WebMCP.ToolRespondedEvent): void {
    const call = this.#calls.get(params.invocationId);
    if (!call) {
      return;
    }
    const exception =
        params.exception && this.target().model(SDK.RuntimeModel.RuntimeModel)?.createRemoteObject(params.exception);
    call.result = new Result(params.status, params.output, params.errorText, exception);
    this.dispatchEventToListeners(Events.TOOL_RESPONDED, call);
  }
}

SDK.SDKModel.SDKModel.register(WebMCPModel, {capabilities: SDK.Target.Capability.WEB_MCP, autostart: true});
