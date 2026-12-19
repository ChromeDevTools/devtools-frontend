// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as SDK from '../../core/sdk/sdk.js';
import * as Bindings from '../bindings/bindings.js';
export var Events;
(function (Events) {
    Events["TOOLS_ADDED"] = "ToolsAdded";
    Events["TOOLS_REMOVED"] = "ToolsRemoved";
    Events["TOOL_INVOKED"] = "ToolInvoked";
    Events["TOOL_RESPONDED"] = "ToolResponded";
})(Events || (Events = {}));
export class Result {
    status;
    output;
    errorText;
    // TODO(crbug.com/494516094) Clean this up if the target disappears?
    #exception;
    #symbolizedError;
    constructor(status, output, errorText, exception) {
        this.status = status;
        this.errorText = errorText;
        this.#exception = exception;
        this.output = output;
    }
    get symbolizedError() {
        if (!this.#symbolizedError) {
            if (this.#exception) {
                const target = this.#exception.runtimeModel().target();
                const debuggerWorkspaceBinding = target.targetManager().context.get(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding);
                this.#symbolizedError = debuggerWorkspaceBinding.createSymbolizedError(this.#exception);
            }
            else {
                this.#symbolizedError = Promise.resolve(null);
            }
        }
        return this.#symbolizedError;
    }
}
function parseSchema(rawSchema) {
    if (typeof rawSchema === 'string') {
        try {
            rawSchema = JSON.parse(rawSchema);
        }
        catch {
            return undefined;
        }
    }
    return (typeof rawSchema === 'object' && rawSchema !== null) ? rawSchema : undefined;
}
export class Tool {
    #protocolTool;
    #securityOrigin;
    #stackTrace;
    #target;
    #outputSchema;
    constructor(tool, target) {
        this.#target = new WeakRef(target);
        this.#protocolTool = tool;
        this.#securityOrigin = this.frame?.securityOrigin() ?? SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
        // Parse once so that the getter returns a stable object reference.
        this.#outputSchema = parseSchema(tool.outputSchema);
        if (tool.stackTrace) {
            const debuggerWorkspaceBinding = target.targetManager().context.get(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding);
            this.#stackTrace = debuggerWorkspaceBinding.createStackTraceFromProtocolRuntime(tool.stackTrace, target);
        }
    }
    get toolId() {
        return this.#protocolTool.toolId;
    }
    get frameId() {
        return this.#protocolTool.frameId;
    }
    /**
     * Returns the security origin snapshotted from CDP `Page.Frame.securityOrigin`
     * at construction time, or a unique opaque origin when the frame is missing or
     * detached.
     */
    securityOrigin() {
        return this.#securityOrigin;
    }
    get stackTrace() {
        return this.#stackTrace;
    }
    get name() {
        return this.#protocolTool.name;
    }
    get description() {
        return this.#protocolTool.description;
    }
    get inputSchema() {
        return parseSchema(this.#protocolTool.inputSchema) ?? {};
    }
    get outputSchema() {
        return this.#outputSchema;
    }
    get flags() {
        const annotations = this.#protocolTool.annotations;
        if (!annotations) {
            return [];
        }
        return Object.keys(annotations)
            .filter(key => annotations[key] === true)
            .sort();
    }
    get frame() {
        return this.#target.deref()
            ?.model(SDK.ResourceTreeModel.ResourceTreeModel)
            ?.frameForId(this.#protocolTool.frameId) ??
            undefined;
    }
    get isDeclarative() {
        return Boolean(this.#protocolTool.backendNodeId);
    }
    get node() {
        const target = this.#target.deref();
        return this.#protocolTool.backendNodeId && target &&
            new SDK.DOMModel.DeferredDOMNode(target, this.#protocolTool.backendNodeId);
    }
    async invoke(input) {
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
export class WebMCPModel extends SDK.SDKModel.SDKModel {
    #tools = new Map();
    #calls = new Map();
    agent;
    #enabled = false;
    constructor(target) {
        super(target);
        this.agent = target.webMCPAgent();
        target.registerWebMCPDispatcher(this);
        const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
        if (runtimeModel) {
            runtimeModel.addEventListener(SDK.RuntimeModel.Events.ExecutionContextDestroyed, this.#executionContextDestroyed, this);
        }
        void this.enable();
    }
    dispose() {
        const runtimeModel = this.target().model(SDK.RuntimeModel.RuntimeModel);
        if (runtimeModel) {
            runtimeModel.removeEventListener(SDK.RuntimeModel.Events.ExecutionContextDestroyed, this.#executionContextDestroyed, this);
        }
        if (this.#tools.size > 0) {
            const removedTools = [...this.#tools.values()];
            this.#tools.clear();
            this.dispatchEventToListeners("ToolsRemoved" /* Events.TOOLS_REMOVED */, removedTools);
        }
        this.#calls.clear();
        super.dispose();
    }
    get tools() {
        return this.#tools.values();
    }
    toolForId(toolId) {
        return this.#tools.get(toolId);
    }
    get toolCalls() {
        return [...this.#calls.values()];
    }
    toolCallForId(invocationId) {
        return this.#calls.get(invocationId);
    }
    clearCalls() {
        this.#calls.clear();
    }
    async enable() {
        if (this.#enabled) {
            return;
        }
        await this.agent.invoke_enable();
        this.#enabled = true;
    }
    #executionContextDestroyed(event) {
        const executionContext = event.data;
        if (!executionContext.isDefault || !executionContext.frameId) {
            return;
        }
        const toolsToRemove = [];
        for (const [toolId, tool] of this.#tools) {
            if (tool.frameId === executionContext.frameId) {
                this.#tools.delete(toolId);
                toolsToRemove.push(tool);
            }
        }
        if (toolsToRemove.length > 0) {
            this.dispatchEventToListeners("ToolsRemoved" /* Events.TOOLS_REMOVED */, toolsToRemove);
        }
    }
    toolsRemoved(params) {
        const deletedTools = [];
        for (const protocolTool of params.tools) {
            const tool = this.#tools.get(protocolTool.toolId);
            if (tool) {
                this.#tools.delete(protocolTool.toolId);
                deletedTools.push(tool);
            }
        }
        this.dispatchEventToListeners("ToolsRemoved" /* Events.TOOLS_REMOVED */, deletedTools);
    }
    toolsAdded(params) {
        const addedTools = [];
        for (const protocolTool of params.tools) {
            const tool = new Tool(protocolTool, this.target());
            this.#tools.set(tool.toolId, tool);
            addedTools.push(tool);
        }
        this.dispatchEventToListeners("ToolsAdded" /* Events.TOOLS_ADDED */, addedTools);
    }
    toolInvoked(params) {
        const tool = params.toolId ? this.#tools.get(params.toolId) : undefined;
        if (!tool) {
            return;
        }
        const call = {
            tool,
            input: params.input,
            invocationId: params.invocationId,
            cancel: () => {
                if (call.result === undefined) {
                    void this.agent.invoke_cancelInvocation({ invocationId: params.invocationId });
                }
            },
        };
        this.#calls.set(params.invocationId, call);
        this.dispatchEventToListeners("ToolInvoked" /* Events.TOOL_INVOKED */, call);
    }
    toolResponded(params) {
        const call = this.#calls.get(params.invocationId);
        if (!call) {
            return;
        }
        const exception = params.exception && this.target().model(SDK.RuntimeModel.RuntimeModel)?.createRemoteObject(params.exception);
        call.result = new Result(params.status, params.output, params.errorText, exception);
        this.dispatchEventToListeners("ToolResponded" /* Events.TOOL_RESPONDED */, call);
    }
}
SDK.SDKModel.SDKModel.register(WebMCPModel, { capabilities: 2097152 /* SDK.Target.Capability.WEB_MCP */, autostart: true });
//# sourceMappingURL=WebMCPModel.js.map