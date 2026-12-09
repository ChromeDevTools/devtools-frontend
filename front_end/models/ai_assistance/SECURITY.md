# DevTools AI Assistance Security

`front_end/models/ai_assistance/` (excluding `*.test.ts` and `*.snapshot.txt`)
implements AI Assistance agents (`AiAgent2`, `agents/`), contexts, tools, and
LLM data formatters (`data_formatters/`). It runs in the sandboxed `devtools://`
frontend renderer (with selected formatters also bundled into local Node.js MCP
tools via `for_agents/src/third_party/devtools/devtools.ts`). It defends the
`devtools://` frontend and locked conversation origin against a compromised
inspected web renderer, and does not defend against an already-compromised
`devtools://` renderer. It inherits the
[Chrome DevTools Frontend Security Policy](../../../SECURITY.md), the
[CDP Security Framework](https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/public/devtools_protocol/SECURITY.md),
and
[Security for Agents](https://chromium.googlesource.com/chromium/src/+/main/docs/security/security-for-agents.md).

## Security Boundaries

*   **Conversation origin locking:** Each conversation locks to its initial
    context origin (`ConversationContext.getOrigin()`), blocks opaque origins,
    isolates `file://` paths and virtual `imported-trace://`, `imported-har://`,
    and `imported-lighthouse://` origins, and clears agent state
    (`AiAgent.clearCache()`) on cross-origin navigation.
*   **Cross-origin response redaction and DOM tool scoping:**
    `NetworkRequestFormatter` redacts `OPAQUE_CROSS_ORIGIN` bodies and
    non-CORS-safelisted headers via
    `SDK.NetworkRequestAccess.evaluateResponseAccessMode()`. DOM and style tools
    resolve nodes on the primary page target and check `isOriginAllowedByLock()`
    before returning data or running page scripts.
*   **No HTML sinks in formatters:** Data formatters and contexts emit plain
    text, Markdown, or JSON for LLM prompts, not HTML for direct DOM injection.

## Local Non-Bugs

*   **Markdown or JSON formatting and prompt injection:** Unescaped target
    strings breaking Markdown fences, spoofing headers, or injecting prompt text
    into `data_formatters/` or `contexts/` output are functional bugs, not
    security vulnerabilities. Origin-lock bypasses, unauthorized CDP commands,
    and HTML injection in `devtools://` remain in scope.
*   **Trusted Google LLM backend and disclosed trace metadata:** Sending
    user-selected debugging data—including recorded performance traces covered
    by the AI Assistance opt-in notice—to `Host.AidaClient` is intended
    behavior, not data exfiltration.
*   **Local MCP fetching and intentional origin containment:** Local Node.js
    source-map or resource fetching in `chrome-devtools-mcp` is intended
    developer behavior. Declining to resolve cross-origin OOPIF nodes from
    primary-target DOM tools, or redacting non-CORS cross-origin responses, is
    intended containment.
