# DevTools MCP Entrypoint Security

`mcp/` (`mcp/mcp.ts`, excluding `*.test.ts`) re-exports DevTools core, SDK, trace, heap snapshot, issue, and AI formatter modules for bundling into the local Node.js `chrome-devtools-mcp` server. It runs in a local developer Node.js process, not Chrome's Browser process. It defends against untrusted page data by avoiding HTML or code-execution sinks, and does not defend against compromise of its own local Node.js host. It inherits the [Chrome DevTools Frontend Security Policy](../SECURITY.md), the [CDP Security Framework](https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/public/devtools_protocol/SECURITY.md), and [Security for Agents](https://chromium.googlesource.com/chromium/src/+/main/docs/security/security-for-agents.md).

## Security Boundaries

* **Plain-text, Markdown, and JSON output only:** Exported formatters and models (`NetworkRequestFormatter`, `PerformanceTraceFormatter`, `PerformanceInsightFormatter`, `MarkdownIssueDescription`, `HeapSnapshotModel`) turn untrusted page data into text for an LLM. They are not HTML rendering sinks.
* **Host-supplied transport and resource loading:** `mcp/mcp.ts` exports `Host`, `ProtocolClient`, and `SourceMapManager` primitives. The embedding `chrome-devtools-mcp` server provides its own CDP transport and `InspectorFrontendHost` implementation, including any URL or file allowlists.

## Local Non-Bugs

* **Markdown or JSON formatting and prompt injection:** Page-controlled strings (`document.title`, console messages, accessibility properties, heap snapshot names, trace summaries, `JSON.stringify` output) breaking Markdown fences or spoofing headers are functional bugs, not security vulnerabilities. Code execution in the Node.js host or bypassing host-enforced file or origin rules remains in scope.
* **Local source-map and debug-resource fetching:** Fetching `sourceMappingURL` targets or subresources via `Host.ResourceLoader`—including `localhost`, RFC1918 addresses, or local files allowed by `chrome-devtools-mcp`—is intended local debugging behavior. `InspectorFrontendHostStub.loadNetworkResource` is only a non-production fallback stub.
* **Local developer CDP inspection:** Reading subresources, DOM or accessibility trees, heap snapshots, traces, or stack-trace symbolization within a developer-attached local session is intended behavior.
