---
name: webmcp
description: Inspect and debug WebMCP (Web Model Context Protocol) tools registered on the inspected page via document.modelContext.
allowed-tools:
  - listWebMcpTools
  - getWebMcpToolDetails
  - getWebMcpToolCalls
---

# Tools & Workflow

1. **Discover Registered Tools (`listWebMcpTools`)**:
   - Call `listWebMcpTools` when the user asks what WebMCP tools are registered, why a tool is missing, or how the page exposes WebMCP capabilities.
   - If `listWebMcpTools` returns an empty list, report that no WebMCP tools are currently registered for the page's origin and suggest verifying that the page registers tools via `document.modelContext` and that WebMCP Chrome feature flags are enabled.

2. **Inspect Tool Details (`getWebMcpToolDetails`)**:
   - After discovering tools with `listWebMcpTools`, call `getWebMcpToolDetails` when the user asks about a tool's schema, registration type, source location, or needs deeper debugging of how a tool is configured.

3. **Inspect Tool Call History (`getWebMcpToolCalls`)**:
   - Call `getWebMcpToolCalls` when troubleshooting recent tool invocations, inspecting call inputs or outputs, or diagnosing runtime errors and failures.
