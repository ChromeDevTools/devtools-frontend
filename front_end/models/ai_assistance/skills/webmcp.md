---
name: webmcp
description: Inspect and debug WebMCP (Web Model Context Protocol) tools registered on the inspected page via document.modelContext.
allowed-tools:
  - listWebMcpTools
---

# Tools & Workflow

1. **Discover Registered Tools (`listWebMcpTools`)**:
   - Call `listWebMcpTools` when the user asks what WebMCP tools are registered, why a tool is missing, or how the page exposes WebMCP capabilities.
   - If `listWebMcpTools` returns an empty list, report that no WebMCP tools are currently registered for the page's origin and suggest verifying that the page registers tools via `document.modelContext` and that WebMCP Chrome feature flags are enabled.
