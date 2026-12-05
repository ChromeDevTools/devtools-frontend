export declare const DEVTOOLS_AI_DEBUG_STORAGE_KEY = "devToolsAiDebug";
/**
 * Configuration options for enabling DevTools AI debug logging in the console.
 * Passed to `window.setDevToolsAIDebug(config)` and persisted in `localStorage`.
 */
export interface DevToolsAIDebugConfig {
    /**
     * Enables console debug logging and structured log persistence for DevTools AI
     * Assistance.
     */
    assistance?: boolean;
    /**
     * Enables console debug logging for the AIDA and GCA host client and
     * request/response translation layer.
     */
    gca?: boolean;
    /**
     * Enables console debug logging for AI Code Completion and AI Code Generation.
     */
    codeGenComplete?: boolean;
}
/**
 * Reads the persisted DevTools AI debug configuration from `localStorage`.
 */
export declare function getDevToolsAIDebugConfig(): Required<DevToolsAIDebugConfig>;
/**
 * Merges `config` into the persisted `devToolsAiDebug` object in `localStorage`
 * and logs the resulting state to the console.
 */
export declare function setDevToolsAIDebug(config?: DevToolsAIDebugConfig): Required<DevToolsAIDebugConfig>;
export declare function isDebugMode(): boolean;
export declare function debugLog(...log: unknown[]): void;
export declare function isCodeGenCompleteDebugMode(): boolean;
export declare function debugCodeGenCompleteLog(...log: unknown[]): void;
declare global {
    var setDevToolsAIDebug: (config?: DevToolsAIDebugConfig) => Required<DevToolsAIDebugConfig>;
}
